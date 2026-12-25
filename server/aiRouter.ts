import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';

export type AiProviderId = 'gemini' | 'openai';
export type AiProviderPreference = 'auto' | 'gemini' | 'openai';

export interface AiCooldownState {
  cooldownUntilMs: number;
  lastErrorCode: string | null;
}

export interface AiUsageRecord {
  id: string;
  uidScope: string;
  timestamp: string;
  provider: AiProviderId;
  model: string;
  endpoint: 'assistant' | 'shayari';
  status: 'success' | 'rate_limited' | 'error';
  inputTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
}

export interface ValidatedEditorAction {
  type:
    | 'apply_template'
    | 'set_emotion'
    | 'set_animation'
    | 'set_font'
    | 'set_font_size'
    | 'set_colors'
    | 'set_visual_effects'
    | 'set_audio_mix'
    | 'set_duration'
    | 'set_transition'
    | 'set_text_align'
    | 'set_shayari';
  templateId?: string;
  emotion?: string;
  animation?: string;
  lineIndex?: number;
  fontFamily?: string;
  fontSize?: number;
  textColor?: string;
  highlightColor?: string;
  glowColor?: string;
  lightSweep?: boolean;
  textReflection?: boolean;
  lensFlare?: boolean;
  lightRays?: boolean;
  glowBreathing?: boolean;
  particleType?: string;
  effectIntensity?: number;
  musicVolume?: number;
  voiceVolume?: number;
  autoDuck?: boolean;
  trackId?: string;
  duration?: 15 | 30 | 45 | 60;
  transition?: 'crossfade' | 'slide-up' | 'zoom-dissolve' | 'soft-flash';
  textAlign?: 'center' | 'left' | 'right';
  title?: string;
  lines?: string;
  caption?: string;
  hashtags?: string[];
}

export interface ValidatedShayariDraft {
  title: string;
  emotion: string;
  lines: string;
  caption?: string;
  hashtags?: string[];
}

export interface StructuredAssistantOutput {
  replyText: string;
  actions: ValidatedEditorAction[];
  shayariDraft: ValidatedShayariDraft | null;
  navigationTarget: string | null;
}

export interface AiRouterStatusSnapshot {
  gemini: {
    configured: boolean;
    model: string;
    tierPolicy: 'free-default';
    inCooldown: boolean;
    cooldownRemainingSec: number;
  };
  openai: {
    configured: boolean;
    model: string;
    tierPolicy: 'paid-opt-in';
    inCooldown: boolean;
    cooldownRemainingSec: number;
  };
  chatgptAccountOAuth: {
    supported: false;
    eligible: false;
    reason: string;
  };
  activeDefaultProvider: AiProviderId | null;
  paidFallbackAllowed: boolean;
}

export const ALLOWED_TEMPLATE_IDS = new Set([
  'ai-auto',
  'romantic-rose',
  'deep-love',
  'rainy-memories',
  'broken-heart',
  'alone-night',
  'royal-golden',
  'dark-attitude',
  'neon-attitude',
  'cinematic-motivation',
  'success-mindset',
  'dreamy-sky',
  'moonlight',
  'mountains',
  'ocean-waves',
  'forest-nature',
  'royal-rajasthan',
  'desert-sunset',
  'spiritual-peace',
  'devotional',
  'friendship',
  'memories',
  'emotional-poetry',
  'minimal-typography',
  'luxury-gold',
  'purple-galaxy',
  'neon-city',
  'vintage-film',
  'black-and-white',
  'slow-motion-cinematic',
  'trending-beat',
]);

export const ALLOWED_EMOTION_IDS = new Set([
  'romantic',
  'sad',
  'heartbreak',
  'anger',
  'attitude',
  'hope',
  'motivation',
  'motivational',
  'peace',
  'nostalgia',
  'memories',
  'spiritual',
  'devotional',
  'mixed',
  'friendship',
  'funny',
  'patriotic',
  'nature',
  'suspense',
  'custom',
]);

export const ALLOWED_ANIMATION_IDS = new Set([
  'word-by-word',
  'letter-by-letter',
  'line-by-line',
  'typewriter',
  'fade',
  'glow',
  'glow-breathing',
  'neon',
  'light-sweep',
  'text-shine',
  'blur-reveal',
  '3d-pop',
  'cinematic-zoom',
  'floating',
  'particle-reveal',
  'beat-sync',
]);

export const ALLOWED_PARTICLE_IDS = new Set([
  'rose-petals',
  'hearts',
  'rain',
  'mist',
  'broken-glass',
  'embers',
  'rays',
  'lens-flare',
  'sparks',
  'smoke',
  'dust',
  'bokeh',
  'diya-gold',
  'confetti',
  'tricolor',
  'fireflies',
  'fog',
  'none',
]);

export const ALLOWED_FONT_IDS = new Set([
  'Noto Sans Devanagari',
  'Mukta',
  'Hind',
  'Tiro Devanagari Hindi',
  'Kalam',
  'Rozha One',
  'Plus Jakarta Sans',
]);

const ALLOWED_TRANSITIONS = new Set(['crossfade', 'slide-up', 'zoom-dissolve', 'soft-flash']);
const ALLOWED_NAV_TARGETS = new Set([
  'maker',
  'kinetic',
  'music',
  'voice',
  'library',
  'projects',
  'learning',
  'account',
]);

const GEMINI_DEFAULT_MODEL = 'gemini-helium';
const OPENAI_DEFAULT_MODEL = 'gpt-4o-mini';

const cooldowns: Record<AiProviderId, AiCooldownState> = {
  gemini: { cooldownUntilMs: 0, lastErrorCode: null },
  openai: { cooldownUntilMs: 0, lastErrorCode: null },
};

const inFlightRequests = new Map<string, Promise<RouterExecuteResult>>();
const usageByUid = new Map<string, AiUsageRecord[]>();

export function isRealSecret(val: string | undefined): boolean {
  if (!val) return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  if (trimmed === 'YOUR_API_KEY' || trimmed.startsWith('YOUR_') || trimmed.startsWith('MY_')) {
    return false;
  }
  return true;
}

function getEnvBoolean(val: string | undefined): boolean {
  return val?.trim().toLowerCase() === 'true';
}

function isInCooldown(provider: AiProviderId): boolean {
  return Date.now() < cooldowns[provider].cooldownUntilMs;
}

function setProviderCooldown(provider: AiProviderId, seconds: number, code: string): void {
  const clampedSec = Math.max(15, Math.min(300, Math.round(seconds)));
  cooldowns[provider] = {
    cooldownUntilMs: Date.now() + clampedSec * 1000,
    lastErrorCode: code,
  };
}

export function clearCooldownsForTest(): void {
  cooldowns.gemini = { cooldownUntilMs: 0, lastErrorCode: null };
  cooldowns.openai = { cooldownUntilMs: 0, lastErrorCode: null };
}

export function recordUsage(entry: AiUsageRecord): void {
  const list = usageByUid.get(entry.uidScope) || [];
  list.unshift(entry);
  if (list.length > 50) {
    list.length = 50;
  }
  usageByUid.set(entry.uidScope, list);
}

export function getUsageHistoryForUid(uid: string): AiUsageRecord[] {
  return [...(usageByUid.get(uid) || [])];
}

export function getAiRouterStatusSnapshot(
  env: Record<string, string | undefined> = process.env
): AiRouterStatusSnapshot {
  const geminiConfigured = isRealSecret(env.GEMINI_API_KEY) || isRealSecret(env.GOOGLE_API_KEY);
  const openaiConfigured = isRealSecret(env.OPENAI_API_KEY);
  const now = Date.now();
  const gemRem = Math.max(0, Math.ceil((cooldowns.gemini.cooldownUntilMs - now) / 1000));
  const oaiRem = Math.max(0, Math.ceil((cooldowns.openai.cooldownUntilMs - now) / 1000));

  return {
    gemini: {
      configured: geminiConfigured,
      model: GEMINI_DEFAULT_MODEL,
      tierPolicy: 'free-default',
      inCooldown: gemRem > 0,
      cooldownRemainingSec: gemRem,
    },
    openai: {
      configured: openaiConfigured,
      model: OPENAI_DEFAULT_MODEL,
      tierPolicy: 'paid-opt-in',
      inCooldown: oaiRem > 0,
      cooldownRemainingSec: oaiRem,
    },
    chatgptAccountOAuth: {
      supported: false,
      eligible: false,
      reason:
        'Signing in with a personal ChatGPT Plus/Pro account does not provide open third-party API access. Only authorized server API keys or approved OpenAI partner OAuth credentials are eligible.',
    },
    activeDefaultProvider: geminiConfigured ? 'gemini' : openaiConfigured ? 'openai' : null,
    paidFallbackAllowed: getEnvBoolean(env.AI_ALLOW_PAID_FALLBACK),
  };
}

function clampInt(val: unknown, min: number, max: number): number | undefined {
  if (typeof val !== 'number' || !Number.isFinite(val)) return undefined;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function cleanHexColor(val: unknown): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed.toUpperCase() : undefined;
}

export function sanitizeAssistantStructuredOutput(raw: unknown): StructuredAssistantOutput | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const replyText =
    typeof obj.replyText === 'string' ? obj.replyText.trim().slice(0, 4000) : '';
  if (!replyText) return null;

  const actions: ValidatedEditorAction[] = [];
  if (Array.isArray(obj.actions)) {
    for (const item of obj.actions.slice(0, 6)) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const a = item as Record<string, unknown>;
      const type = typeof a.type === 'string' ? a.type : '';
      switch (type) {
        case 'apply_template': {
          const tplId = typeof a.templateId === 'string' ? a.templateId.trim() : '';
          if (ALLOWED_TEMPLATE_IDS.has(tplId)) {
            actions.push({ type: 'apply_template', templateId: tplId });
          }
          break;
        }
        case 'set_emotion': {
          const em = typeof a.emotion === 'string' ? a.emotion.trim() : '';
          if (ALLOWED_EMOTION_IDS.has(em)) {
            actions.push({ type: 'set_emotion', emotion: em });
          }
          break;
        }
        case 'set_animation': {
          const anim = typeof a.animation === 'string' ? a.animation.trim() : '';
          if (ALLOWED_ANIMATION_IDS.has(anim)) {
            const lineIdx = clampInt(a.lineIndex, 0, 24);
            actions.push({
              type: 'set_animation',
              animation: anim,
              ...(lineIdx !== undefined ? { lineIndex: lineIdx } : {}),
            });
          }
          break;
        }
        case 'set_font': {
          const font = typeof a.fontFamily === 'string' ? a.fontFamily.trim() : '';
          if (ALLOWED_FONT_IDS.has(font)) {
            actions.push({ type: 'set_font', fontFamily: font });
          }
          break;
        }
        case 'set_font_size': {
          const fs = clampInt(a.fontSize, 32, 84);
          if (fs !== undefined) {
            actions.push({ type: 'set_font_size', fontSize: fs });
          }
          break;
        }
        case 'set_colors': {
          const textColor = cleanHexColor(a.textColor);
          const highlightColor = cleanHexColor(a.highlightColor);
          const glowColor = cleanHexColor(a.glowColor);
          if (textColor || highlightColor || glowColor) {
            actions.push({
              type: 'set_colors',
              ...(textColor ? { textColor } : {}),
              ...(highlightColor ? { highlightColor } : {}),
              ...(glowColor ? { glowColor } : {}),
            });
          }
          break;
        }
        case 'set_visual_effects': {
          const next: ValidatedEditorAction = { type: 'set_visual_effects' };
          let hasField = false;
          for (const key of [
            'lightSweep',
            'textReflection',
            'lensFlare',
            'lightRays',
            'glowBreathing',
          ] as const) {
            if (typeof a[key] === 'boolean') {
              next[key] = a[key] as boolean;
              hasField = true;
            }
          }
          if (typeof a.particleType === 'string' && ALLOWED_PARTICLE_IDS.has(a.particleType.trim())) {
            next.particleType = a.particleType.trim();
            hasField = true;
          }
          const intensity = clampInt(a.effectIntensity, 10, 100);
          if (intensity !== undefined) {
            next.effectIntensity = intensity;
            hasField = true;
          }
          if (hasField) actions.push(next);
          break;
        }
        case 'set_audio_mix': {
          const next: ValidatedEditorAction = { type: 'set_audio_mix' };
          let hasField = false;
          const mVol = clampInt(a.musicVolume, 0, 100);
          const vVol = clampInt(a.voiceVolume, 20, 150);
          if (mVol !== undefined) {
            next.musicVolume = mVol;
            hasField = true;
          }
          if (vVol !== undefined) {
            next.voiceVolume = vVol;
            hasField = true;
          }
          if (typeof a.autoDuck === 'boolean') {
            next.autoDuck = a.autoDuck;
            hasField = true;
          }
          if (typeof a.trackId === 'string' && /^[a-z0-9-]{2,50}$/.test(a.trackId.trim())) {
            next.trackId = a.trackId.trim();
            hasField = true;
          }
          if (hasField) actions.push(next);
          break;
        }
        case 'set_duration': {
          if (a.duration === 15 || a.duration === 30 || a.duration === 45 || a.duration === 60) {
            actions.push({ type: 'set_duration', duration: a.duration });
          }
          break;
        }
        case 'set_transition': {
          if (typeof a.transition === 'string' && ALLOWED_TRANSITIONS.has(a.transition.trim())) {
            actions.push({
              type: 'set_transition',
              transition: a.transition.trim() as ValidatedEditorAction['transition'],
            });
          }
          break;
        }
        case 'set_text_align': {
          if (a.textAlign === 'center' || a.textAlign === 'left' || a.textAlign === 'right') {
            actions.push({ type: 'set_text_align', textAlign: a.textAlign });
          }
          break;
        }
        case 'set_shayari': {
          const lines = typeof a.lines === 'string' ? a.lines.trim().slice(0, 2000) : '';
          if (lines) {
            const em =
              typeof a.emotion === 'string' && ALLOWED_EMOTION_IDS.has(a.emotion.trim())
                ? a.emotion.trim()
                : undefined;
            actions.push({
              type: 'set_shayari',
              ...(typeof a.title === 'string' && a.title.trim()
                ? { title: a.title.trim().slice(0, 120) }
                : {}),
              lines,
              ...(em ? { emotion: em } : {}),
              ...(typeof a.caption === 'string' && a.caption.trim()
                ? { caption: a.caption.trim().slice(0, 300) }
                : {}),
              ...(Array.isArray(a.hashtags)
                ? {
                    hashtags: a.hashtags
                      .filter((h): h is string => typeof h === 'string')
                      .map((h) => h.trim().slice(0, 40))
                      .filter(Boolean)
                      .slice(0, 6),
                  }
                : {}),
            });
          }
          break;
        }
      }
    }
  }

  let shayariDraft: ValidatedShayariDraft | null = null;
  if (obj.shayariDraft && typeof obj.shayariDraft === 'object' && !Array.isArray(obj.shayariDraft)) {
    const d = obj.shayariDraft as Record<string, unknown>;
    const lines = typeof d.lines === 'string' ? d.lines.trim().slice(0, 2000) : '';
    if (lines) {
      const emotion =
        typeof d.emotion === 'string' && ALLOWED_EMOTION_IDS.has(d.emotion.trim())
          ? d.emotion.trim()
          : 'romantic';
      shayariDraft = {
        title: typeof d.title === 'string' && d.title.trim() ? d.title.trim().slice(0, 120) : 'New Shayari',
        emotion,
        lines,
        ...(typeof d.caption === 'string' && d.caption.trim()
          ? { caption: d.caption.trim().slice(0, 300) }
          : {}),
        ...(Array.isArray(d.hashtags)
          ? {
              hashtags: d.hashtags
                .filter((h): h is string => typeof h === 'string')
                .map((h) => h.trim().slice(0, 40))
                .filter(Boolean)
                .slice(0, 6),
            }
          : {}),
      };
    }
  }

  const navigationTarget =
    typeof obj.navigationTarget === 'string' && ALLOWED_NAV_TARGETS.has(obj.navigationTarget.trim())
      ? obj.navigationTarget.trim()
      : null;

  return {
    replyText,
    actions,
    shayariDraft,
    navigationTarget,
  };
}

const ASSISTANT_RESPONSE_JSON_SCHEMA = {
  type: 'object',
  properties: {
    replyText: { type: 'string' },
    navigationTarget: { type: 'string' },
    shayariDraft: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        emotion: { type: 'string' },
        lines: { type: 'string' },
        caption: { type: 'string' },
        hashtags: { type: 'array', items: { type: 'string' } },
      },
      required: ['title', 'emotion', 'lines'],
    },
    actions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          type: { type: 'string' },
          templateId: { type: 'string' },
          emotion: { type: 'string' },
          animation: { type: 'string' },
          lineIndex: { type: 'integer' },
          fontFamily: { type: 'string' },
          fontSize: { type: 'integer' },
          textColor: { type: 'string' },
          highlightColor: { type: 'string' },
          glowColor: { type: 'string' },
          lightSweep: { type: 'boolean' },
          textReflection: { type: 'boolean' },
          lensFlare: { type: 'boolean' },
          lightRays: { type: 'boolean' },
          glowBreathing: { type: 'boolean' },
          particleType: { type: 'string' },
          effectIntensity: { type: 'integer' },
          musicVolume: { type: 'integer' },
          voiceVolume: { type: 'integer' },
          autoDuck: { type: 'boolean' },
          trackId: { type: 'string' },
          duration: { type: 'integer' },
          transition: { type: 'string' },
          textAlign: { type: 'string' },
          title: { type: 'string' },
          lines: { type: 'string' },
          caption: { type: 'string' },
          hashtags: { type: 'array', items: { type: 'string' } },
        },
        required: ['type'],
      },
    },
  },
  required: ['replyText'],
};

function parseJsonResponseText(raw: string): unknown {
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new Error('Provider returned non-JSON output.');
  }
}

function buildSystemInstruction(studioSummary: string): string {
  return [
    'You are ReelSuno AI ("Your Creative Companion") — a warm, concise, ChatGPT-like creative companion inside the ReelSuno Hindi & Hinglish Shayari Reel Maker studio.',
    'Respond naturally in the exact language/script the user uses (Devanagari Hindi, Hinglish in Latin script, or English). Give short, friendly, human answers — never robotic, never dump technical specs, template/lighting/keyword breakdowns, or learning-memory explanations unless explicitly asked, and never expose internal IDs, UIDs, keys, or diagnostics.',
    'Honest capabilities inside ReelSuno:',
    '- Pages: Shayari Reel Maker (maker), Kinetic AI Director (kinetic), Music & Audio (music), Voice Upload (voice), Templates & Effects (library), My Saved Reels (projects), My Preferences (learning), Account Settings (account), Timeline editor, Download 9:16 Video (720p/1080p MP4).',
    '- Built-in templates & looks: romantic-rose, deep-love, rainy-memories, broken-heart, alone-night, royal-golden, dark-attitude, neon-attitude, cinematic-motivation, success-mindset, dreamy-sky, moonlight, mountains, ocean-waves, forest-nature, royal-rajasthan, desert-sunset, spiritual-peace, devotional, friendship, memories, emotional-poetry, minimal-typography, luxury-gold, purple-galaxy, neon-city, vintage-film, black-and-white, slow-motion-cinematic, trending-beat.',
    '- 6 Devanagari fonts: Tiro Devanagari Hindi, Noto Sans Devanagari, Mukta, Hind, Kalam, Rozha One.',
    '- YouTube songs are never ripped or extracted directly to MP4; users upload their own MP3/WAV or use built-in Royalty-Free library tracks.',
    '- Understand natural commands (such as lowering music, adding golden glow, changing background/look, switching mood or animations) and emit matching structured actions only when the user wants a change applied.',
    '- Never claim an edit was applied if you did not output the matching action or if a required resource (such as uploaded voice or custom media) is missing.',
    '- IMPORTANT SAFETY RULE: Never emit "set_shayari" to overwrite non-empty Active Shayari unless the user explicitly confirmed replacing their existing lines. When writing or rewriting Shayari, put the draft inside "shayariDraft" (title, emotion, lines, caption, hashtags) with 2 to 4 separate poetic lines joined by "\\n" newline characters (never a single paragraph) in the exact requested language (English, Hindi Devanagari, or Hinglish), and ask in replyText if they want to apply it.',
    'Active Studio Context:',
    studioSummary,
    'Output strictly valid JSON matching { replyText, actions?, shayariDraft?, navigationTarget? }.',
  ].join('\n');
}

export interface RouterExecuteInput {
  uidScope: string;
  conversationId: string;
  message: string;
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  studioSummary: string;
  preferredProvider?: AiProviderPreference;
  allowPaidFallback?: boolean;
  endpoint?: 'assistant' | 'shayari';
}

export interface RouterExecuteResult {
  ok: boolean;
  statusCode: number;
  provider?: AiProviderId;
  model?: string;
  output?: StructuredAssistantOutput;
  usage?: {
    inputTokens: number | null;
    outputTokens: number | null;
    totalTokens: number | null;
  };
  errorCode?: 'NOT_CONFIGURED' | 'RATE_LIMITED' | 'PAID_TIER_BLOCKED' | 'UPSTREAM_ERROR';
  friendlyMessage?: string;
  statusSnapshot: AiRouterStatusSnapshot;
}

async function callGeminiProvider(params: {
  apiKey: string;
  systemInstruction: string;
  inputPrompt: string;
}): Promise<{
  output: StructuredAssistantOutput;
  inputTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
}> {
  const ai = new GoogleGenAI({
    apiKey: params.apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const interaction = await ai.interactions.create({
    model: GEMINI_DEFAULT_MODEL,
    input: params.inputPrompt,
    system_instruction: params.systemInstruction,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: ASSISTANT_RESPONSE_JSON_SCHEMA,
    },
    generation_config: {
      thinking_level: 'low',
    },
    store: false,
  });

  const rawText = interaction.output_text ?? '';
  const parsed = parseJsonResponseText(rawText);
  const validated = sanitizeAssistantStructuredOutput(parsed);
  if (!validated) {
    throw new Error('Gemini response did not match expected ReelSuno structure.');
  }

  const usageObj = (interaction as unknown as {
    usage?: {
      total_input_tokens?: number;
      total_output_tokens?: number;
      total_tokens?: number;
    };
  }).usage;

  const inputTokens =
    typeof usageObj?.total_input_tokens === 'number' ? usageObj.total_input_tokens : null;
  const outputTokens =
    typeof usageObj?.total_output_tokens === 'number' ? usageObj.total_output_tokens : null;
  const totalTokens =
    typeof usageObj?.total_tokens === 'number'
      ? usageObj.total_tokens
      : inputTokens !== null && outputTokens !== null
        ? inputTokens + outputTokens
        : null;

  return { output: validated, inputTokens, outputTokens, totalTokens };
}

async function callOpenAiProvider(params: {
  apiKey: string;
  systemInstruction: string;
  inputPrompt: string;
}): Promise<{
  output: StructuredAssistantOutput;
  inputTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
}> {
  const upstream = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.apiKey}`,
    },
    body: JSON.stringify({
      model: OPENAI_DEFAULT_MODEL,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: params.systemInstruction },
        { role: 'user', content: params.inputPrompt },
      ],
      temperature: 0.75,
    }),
    signal: AbortSignal.timeout(18000),
  });

  if (upstream.status === 429) {
    const retryAfter = Number(upstream.headers.get('retry-after') || 60);
    setProviderCooldown('openai', Number.isFinite(retryAfter) ? retryAfter : 60, 'HTTP_429');
    const err = new Error('OpenAI rate limit reached.');
    (err as Error & { status?: number }).status = 429;
    throw err;
  }

  if (!upstream.ok) {
    const err = new Error(`OpenAI returned HTTP ${upstream.status}.`);
    (err as Error & { status?: number }).status = upstream.status;
    throw err;
  }

  const data = (await upstream.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
  };
  const rawText = data.choices?.[0]?.message?.content || '';
  const parsed = parseJsonResponseText(rawText);
  const validated = sanitizeAssistantStructuredOutput(parsed);
  if (!validated) {
    throw new Error('OpenAI response did not match expected ReelSuno structure.');
  }

  const inputTokens =
    typeof data.usage?.prompt_tokens === 'number' ? data.usage.prompt_tokens : null;
  const outputTokens =
    typeof data.usage?.completion_tokens === 'number' ? data.usage.completion_tokens : null;
  const totalTokens =
    typeof data.usage?.total_tokens === 'number' ? data.usage.total_tokens : null;

  return { output: validated, inputTokens, outputTokens, totalTokens };
}

function isRateLimitError(err: unknown): { isRateLimit: boolean; retrySec: number } {
  const anyErr = err as { status?: number; code?: number; message?: string };
  const msg = anyErr?.message || '';
  if (
    anyErr?.status === 429 ||
    anyErr?.code === 429 ||
    /429|RESOURCE_EXHAUSTED|quota|rate limit/i.test(msg)
  ) {
    return { isRateLimit: true, retrySec: 60 };
  }
  return { isRateLimit: false, retrySec: 0 };
}

export interface ProviderRunnerHooks {
  runGemini?: typeof callGeminiProvider;
  runOpenAi?: typeof callOpenAiProvider;
}

export async function routeAiRequest(
  input: RouterExecuteInput,
  env: Record<string, string | undefined> = process.env,
  hooks?: ProviderRunnerHooks
): Promise<RouterExecuteResult> {
  const geminiKey = (env.GEMINI_API_KEY || env.GOOGLE_API_KEY)?.trim();
  const openAiKey = env.OPENAI_API_KEY?.trim();
  const hasGemini = isRealSecret(geminiKey);
  const hasOpenAi = isRealSecret(openAiKey);
  const paidFallbackEnabled =
    getEnvBoolean(env.AI_ALLOW_PAID_FALLBACK) && Boolean(input.allowPaidFallback);

  if (!hasGemini && !hasOpenAi) {
    return {
      ok: false,
      statusCode: 503,
      errorCode: 'NOT_CONFIGURED',
      friendlyMessage:
        'External AI writing and chat are not currently active on this server. You can still edit your reel directly using built-in commands.',
      statusSnapshot: getAiRouterStatusSnapshot(env),
    };
  }

  const dedupeKey = crypto
    .createHash('sha256')
    .update(`${input.uidScope}|${input.conversationId}|${input.message}|${input.preferredProvider || 'auto'}`)
    .digest('hex');

  const existingPromise = inFlightRequests.get(dedupeKey);
  if (existingPromise) {
    return existingPromise;
  }

  const runnerPromise = (async (): Promise<RouterExecuteResult> => {
    const preference = input.preferredProvider || 'auto';
    let targetProvider: AiProviderId | null = null;

    if (preference === 'openai') {
      if (!hasOpenAi) {
        return {
          ok: false,
          statusCode: 503,
          errorCode: 'NOT_CONFIGURED',
          friendlyMessage: 'OpenAI provider is not configured on this server.',
          statusSnapshot: getAiRouterStatusSnapshot(env),
        };
      }
      targetProvider = 'openai';
    } else if (preference === 'gemini') {
      if (!hasGemini) {
        return {
          ok: false,
          statusCode: 503,
          errorCode: 'NOT_CONFIGURED',
          friendlyMessage: 'Gemini provider is not configured on this server.',
          statusSnapshot: getAiRouterStatusSnapshot(env),
        };
      }
      targetProvider = 'gemini';
    } else {
      // Auto mode defaults strictly to free-tier Gemini first; never silently escalate to paid OpenAI
      if (hasGemini) {
        targetProvider = 'gemini';
      } else if (hasOpenAi && paidFallbackEnabled) {
        targetProvider = 'openai';
      } else if (hasOpenAi && !hasGemini) {
        // Explicit server-configured single provider when only OpenAI exists
        targetProvider = 'openai';
      }
    }

    if (!targetProvider) {
      return {
        ok: false,
        statusCode: 429,
        errorCode: 'PAID_TIER_BLOCKED',
        friendlyMessage:
          'Free AI capacity is unavailable and paid fallback is disabled by cost policy.',
        statusSnapshot: getAiRouterStatusSnapshot(env),
      };
    }

    if (isInCooldown(targetProvider)) {
      if (
        preference === 'auto' &&
        targetProvider === 'gemini' &&
        hasOpenAi &&
        !isInCooldown('openai')
      ) {
        if (!paidFallbackEnabled) {
          return {
            ok: false,
            statusCode: 429,
            errorCode: 'PAID_TIER_BLOCKED',
            friendlyMessage:
              'AI service is temporarily busy on the free quota. Please wait a moment before trying again.',
            statusSnapshot: getAiRouterStatusSnapshot(env),
          };
        }
        targetProvider = 'openai';
      } else {
        return {
          ok: false,
          statusCode: 429,
          errorCode: 'RATE_LIMITED',
          friendlyMessage:
            'AI service is temporarily busy due to rate limits. Please wait a few seconds and try again.',
          statusSnapshot: getAiRouterStatusSnapshot(env),
        };
      }
    }

    const recentTurns = input.history
      .slice(-8)
      .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text.slice(0, 800)}`)
      .join('\n');
    const promptBlock = recentTurns
      ? `Recent conversation:\n${recentTurns}\n\nLatest user message:\n${input.message}`
      : input.message;

    const systemInstruction = buildSystemInstruction(input.studioSummary);
    const runGemini = hooks?.runGemini || callGeminiProvider;
    const runOpenAi = hooks?.runOpenAi || callOpenAiProvider;

    const executeForProvider = async (prov: AiProviderId): Promise<RouterExecuteResult> => {
      const model = prov === 'gemini' ? GEMINI_DEFAULT_MODEL : OPENAI_DEFAULT_MODEL;
      try {
        const res =
          prov === 'gemini'
            ? await runGemini({
                apiKey: geminiKey!,
                systemInstruction,
                inputPrompt: promptBlock,
              })
            : await runOpenAi({
                apiKey: openAiKey!,
                systemInstruction,
                inputPrompt: promptBlock,
              });

        recordUsage({
          id: `usage-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          uidScope: input.uidScope,
          timestamp: new Date().toISOString(),
          provider: prov,
          model,
          endpoint: input.endpoint || 'assistant',
          status: 'success',
          inputTokens: res.inputTokens,
          outputTokens: res.outputTokens,
          totalTokens: res.totalTokens,
        });

        return {
          ok: true,
          statusCode: 200,
          provider: prov,
          model,
          output: res.output,
          usage: {
            inputTokens: res.inputTokens,
            outputTokens: res.outputTokens,
            totalTokens: res.totalTokens,
          },
          statusSnapshot: getAiRouterStatusSnapshot(env),
        };
      } catch (err) {
        const rate = isRateLimitError(err);
        if (rate.isRateLimit) {
          setProviderCooldown(prov, rate.retrySec, 'RATE_LIMITED');
          recordUsage({
            id: `usage-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            uidScope: input.uidScope,
            timestamp: new Date().toISOString(),
            provider: prov,
            model,
            endpoint: input.endpoint || 'assistant',
            status: 'rate_limited',
            inputTokens: null,
            outputTokens: null,
            totalTokens: null,
          });
          return {
            ok: false,
            statusCode: 429,
            provider: prov,
            model,
            errorCode: 'RATE_LIMITED',
            friendlyMessage:
              'AI service reached its temporary request limit. Please wait a moment and try again.',
            statusSnapshot: getAiRouterStatusSnapshot(env),
          };
        }

        recordUsage({
          id: `usage-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          uidScope: input.uidScope,
          timestamp: new Date().toISOString(),
          provider: prov,
          model,
          endpoint: input.endpoint || 'assistant',
          status: 'error',
          inputTokens: null,
          outputTokens: null,
          totalTokens: null,
        });

        return {
          ok: false,
          statusCode: 502,
          provider: prov,
          model,
          errorCode: 'UPSTREAM_ERROR',
          friendlyMessage:
            'The AI service could not complete that request right now. Please try again in a moment.',
          statusSnapshot: getAiRouterStatusSnapshot(env),
        };
      }
    };

    return executeForProvider(targetProvider);
  })();

  inFlightRequests.set(dedupeKey, runnerPromise);
  try {
    return await runnerPromise;
  } finally {
    inFlightRequests.delete(dedupeKey);
  }
}
