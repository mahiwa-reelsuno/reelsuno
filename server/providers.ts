import type { GoogleGenAI } from '@google/genai';

export type ServerAiProviderId = 'gemini' | 'openai' | 'local';
export type ServerProviderMode = 'auto' | 'gemini' | 'openai' | 'local';

export const ALLOWED_DIRECTOR_ACTION_TYPES = new Set([
  'set_voice_gender',
  'select_voice',
  'set_emotion',
  'adjust_voice_trait',
  'set_speed',
  'set_pitch',
  'toggle_remove_original_audio',
  'set_music_below_voice',
  'save_favorite_voice',
  'reuse_last_voice',
  'apply_reel_template',
  'set_reel_duration',
  'set_music_category',
  'update_shayari_text',
  'trigger_video_analysis',
  'trigger_scene_narration',
  'read_local_tts',
  'navigate_section',
]);

export const VALID_VOICE_PRESET_IDS = new Set([
  'male-deep',
  'male-romantic',
  'male-emotional',
  'male-sad',
  'male-powerful',
  'male-storytelling',
  'male-natural',
  'female-sweet',
  'female-romantic',
  'female-emotional',
  'female-sad',
  'female-soft',
  'female-storytelling',
  'female-natural',
]);

export const VALID_EMOTION_IDS = new Set([
  'deep-sadness',
  'heartbreak',
  'romantic',
  'soft-romantic',
  'emotional-storytelling',
  'happiness',
  'nostalgia',
  'attitude',
  'confidence',
  'motivation',
  'suspense',
  'horror',
  'devotional',
  'calm-meditation',
  'sweet-female-narration',
  'warm-male-narration',
  'cinematic-trailer',
  'natural-conversational',
  'whispering',
  'dramatic-dialogue',
]);

export const VALID_REGIONAL_ACCENTS = new Set([
  'standard-hindi',
  'lucknow-urdu',
  'hinglish-urban',
  'soft-north-indian',
  'english-indian',
]);

export interface ValidatedDirectorAction {
  type: string;
  label: string;
  params: Record<string, string | number | boolean>;
}

export interface ProviderExecutionMeta {
  providerUsed: ServerAiProviderId;
  modelUsed: string;
  fallbackReason?: string;
}

export function isRealEnvSecret(val: string | undefined): boolean {
  if (!val) return false;
  const trimmed = val.trim();
  if (!trimmed || trimmed.length < 8) return false;
  if (/^(YOUR_|MY_|TODO|PLACEHOLDER|REPLACE)/i.test(trimmed)) return false;
  return true;
}

export function getOpenAiConfig(): { configured: boolean; apiKey: string; model: string } {
  const apiKey = (process.env.OPENAI_API_KEY || '').trim();
  const configured = isRealEnvSecret(apiKey);
  const model = (process.env.OPENAI_MODEL || 'gpt-6.2-sol').trim() || 'gpt-6.2-sol';
  return { configured, apiKey, model };
}

/**
 * Extracts JSON safely from model output (tolerating optional markdown fences).
 */
export function parseLooseJsonObject<T>(raw: string): T | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const fenced = trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  try {
    return JSON.parse(fenced) as T;
  } catch {
    const start = fenced.indexOf('{');
    const end = fenced.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(fenced.slice(start, end + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

/**
 * Validates model-returned actions strictly against the ReelSuno allowlist
 * so no untrusted command or arbitrary property can ever mutate app state.
 */
export function sanitizeDirectorActions(raw: unknown): ValidatedDirectorAction[] {
  if (!Array.isArray(raw)) return [];
  const safe: ValidatedDirectorAction[] = [];

  for (const item of raw.slice(0, 8)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const type = typeof obj.type === 'string' ? obj.type.trim() : '';
    if (!ALLOWED_DIRECTOR_ACTION_TYPES.has(type)) continue;

    const label =
      typeof obj.label === 'string' && obj.label.trim()
        ? obj.label.trim().slice(0, 120)
        : type.replace(/_/g, ' ');

    const rawParams =
      obj.params && typeof obj.params === 'object' ? (obj.params as Record<string, unknown>) : {};
    const params: Record<string, string | number | boolean> = {};

    for (const [k, v] of Object.entries(rawParams).slice(0, 8)) {
      if (typeof v === 'string') params[k] = v.slice(0, 500);
      else if (typeof v === 'number' && Number.isFinite(v)) params[k] = v;
      else if (typeof v === 'boolean') params[k] = v;
    }

    // Extra domain validation
    if (type === 'select_voice' && !VALID_VOICE_PRESET_IDS.has(String(params.voiceId || ''))) {
      continue;
    }
    if (type === 'set_emotion' && !VALID_EMOTION_IDS.has(String(params.emotionId || ''))) {
      continue;
    }
    if (type === 'set_speed') {
      const s = Number(params.speed ?? 1);
      params.speed = Math.max(0.75, Math.min(1.35, Number.isFinite(s) ? s : 1));
    }
    if (type === 'set_pitch') {
      const p = Number(params.pitch ?? 0);
      params.pitch = Math.max(-4, Math.min(4, Number.isFinite(p) ? p : 0));
    }
    if (type === 'set_reel_duration') {
      const d = Number(params.duration ?? 30);
      params.duration = d === 45 || d === 60 ? d : 30;
    }

    safe.push({ type, label, params });
  }

  return safe;
}

/**
 * Calls OpenAI Responses API cleanly (server-side only; zero deprecated models).
 */
export async function callOpenAiJson(
  systemPrompt: string,
  userPrompt: string
): Promise<{ text: string; model: string }> {
  const cfg = getOpenAiConfig();
  if (!cfg.configured) {
    throw new Error('OPENAI_API_KEY is not configured on the server.');
  }

  const res = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: cfg.model,
      instructions: systemPrompt,
      input: userPrompt,
      temperature: 0.4,
      max_output_tokens: 1200,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    const statusLabel = res.status === 429 ? 'OpenAI quota/rate limit reached (HTTP 429).' : `OpenAI API error (HTTP ${res.status}).`;
    throw new Error(`${statusLabel} ${errText.slice(0, 220)}`.trim());
  }

  const data = (await res.json()) as {
    model?: string;
    output_text?: string;
    output?: Array<{ content?: Array<{ type?: string; text?: string }> }>;
  };

  let text = typeof data.output_text === 'string' ? data.output_text : '';
  if (!text && Array.isArray(data.output)) {
    for (const part of data.output) {
      if (!Array.isArray(part.content)) continue;
      for (const c of part.content) {
        if (typeof c.text === 'string') text += c.text;
      }
    }
  }

  if (!text.trim()) {
    throw new Error('OpenAI returned an empty response.');
  }

  return { text: text.trim(), model: data.model || cfg.model };
}

/**
 * Calls Gemini Interactions API (server-side) using gemini-helium for structured reasoning.
 */
export async function callGeminiJson(
  ai: GoogleGenAI,
  systemPrompt: string,
  userPrompt: string
): Promise<{ text: string; model: string }> {
  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: `${systemPrompt}\n\nUSER REQUEST:\n${userPrompt}`,
    store: false,
  });

  const text = (interaction.output_text || '').trim();
  if (!text) {
    throw new Error('Gemini returned an empty response.');
  }
  return { text, model: 'gemini-helium' };
}

export function clampScore(val: unknown, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, Math.round(n)));
}

export function sanitizeCharacteristics(raw: unknown) {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rawAccent = typeof obj.regionalPronunciation === 'string' ? obj.regionalPronunciation : 'standard-hindi';
  return {
    sweetness: clampScore(obj.sweetness, 68),
    warmth: clampScore(obj.warmth, 78),
    depth: clampScore(obj.depth, 62),
    naturalness: clampScore(obj.naturalness, 88),
    clarity: clampScore(obj.clarity, 90),
    softness: clampScore(obj.softness, 66),
    expressiveness: clampScore(obj.expressiveness, 76),
    regionalPronunciation: VALID_REGIONAL_ACCENTS.has(rawAccent) ? rawAccent : 'standard-hindi',
    emotionalActing: clampScore(obj.emotionalActing, 74),
  };
}

/**
 * Zero-cloud fallback deterministic parser when no cloud AI provider is available or requested.
 */
export function buildServerLocalCommandFallback(message: string): {
  reply: string;
  actions: ValidatedDirectorAction[];
} {
  const lower = message.toLowerCase();
  const actions: ValidatedDirectorAction[] = [];
  const notes: string[] = [];

  if (/(remove|mute|hata|band).*(original|video).*(audio|sound|awaaz)/.test(lower)) {
    actions.push({ type: 'toggle_remove_original_audio', label: 'Remove original video audio', params: { remove: true } });
    notes.push('original video audio remove mode ON');
  }
  if (/(music|bgm|sangeet).*(low|kam|neeche|halka|duck)/.test(lower)) {
    actions.push({ type: 'set_music_below_voice', label: 'Lower music below voice', params: { volume: 18, autoDuck: true } });
    notes.push('background music lowered to 18% with auto-duck');
  }
  if (/\b(female|ladki|mahila|girl|woman)\b|महिला|लड़की/.test(lower)) {
    const vid = /sweet|madhur|मधुर/.test(lower)
      ? 'female-sweet'
      : /sad|dard|दर्द/.test(lower)
        ? 'female-sad'
        : /romantic|रोमांटिक/.test(lower)
          ? 'female-romantic'
          : /soft|komal|कोमल/.test(lower)
            ? 'female-soft'
            : 'female-emotional';
    actions.push({ type: 'set_voice_gender', label: 'Set Female voice', params: { gender: 'Female' } });
    actions.push({ type: 'select_voice', label: `Select ${vid}`, params: { voiceId: vid } });
    notes.push(`Female preset (${vid})`);
  } else if (/\b(male|ladka|purush|boy|man)\b|पुरुष|लड़का/.test(lower)) {
    const vid = /deep|bhaari|गहरी/.test(lower)
      ? 'male-deep'
      : /sad|dard|दर्द/.test(lower)
        ? 'male-sad'
        : /power|attitude|दमदार/.test(lower)
          ? 'male-powerful'
          : /romantic|रोमांटिक/.test(lower)
            ? 'male-romantic'
            : 'male-emotional';
    actions.push({ type: 'set_voice_gender', label: 'Set Male voice', params: { gender: 'Male' } });
    actions.push({ type: 'select_voice', label: `Select ${vid}`, params: { voiceId: vid } });
    notes.push(`Male preset (${vid})`);
  }
  if (/soft|komal|कोमल/.test(lower)) {
    actions.push({ type: 'adjust_voice_trait', label: 'Increase softness', params: { trait: 'softness', delta: 15 } });
    notes.push('softer feel');
  }
  if (/sweet|madhur|मधुर/.test(lower)) {
    actions.push({ type: 'adjust_voice_trait', label: 'Increase sweetness', params: { trait: 'sweetness', delta: 18 } });
    notes.push('sweeter tone');
  }
  if (/deep|bhaari|गहरी|भारी/.test(lower)) {
    actions.push({ type: 'adjust_voice_trait', label: 'Increase depth', params: { trait: 'depth', delta: 18 } });
    actions.push({ type: 'set_pitch', label: 'Lower pitch slightly', params: { pitch: -2 } });
    notes.push('deeper tone');
  }
  if (/sad|heartbreak|dard|दर्द|उदास/.test(lower)) {
    actions.push({ type: 'set_emotion', label: 'Set emotion: deep-sadness', params: { emotionId: 'deep-sadness' } });
    notes.push('emotion Deep Sadness');
  } else if (/romantic|love|pyaar|रोमांटिक|प्यार/.test(lower)) {
    actions.push({ type: 'set_emotion', label: 'Set emotion: romantic', params: { emotionId: 'romantic' } });
    notes.push('emotion Romantic');
  } else if (/motivat|hausla|प्रेरणा/.test(lower)) {
    actions.push({ type: 'set_emotion', label: 'Set emotion: motivation', params: { emotionId: 'motivation' } });
    notes.push('emotion Motivation');
  }

  if (actions.length === 0) {
    return {
      reply:
        'Local fallback could not map this command automatically. Try: "Female emotional voice, soft and sweet", "Remove original audio and lower music under voice", or switch to Automatic/Gemini.',
      actions: [],
    };
  }
  return {
    reply: `Local fallback prepared actions: ${notes.join(', ')}.`,
    actions,
  };
}
