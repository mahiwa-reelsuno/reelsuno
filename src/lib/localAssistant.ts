import type {
  DirectorAction,
  EmotionProfileId,
  LearningMemoryState,
  PronunciationEntry,
  VoiceFeedbackTag,
  VoicePresetId,
} from '../types/reel';
import { EMOTION_PROFILES, suggestEmotionFromText } from './emotionDirector';

export function createDefaultLearningMemory(): LearningMemoryState {
  const now = new Date().toISOString();
  return {
    id: 'default',
    learningEnabled: true,
    preferredSpeedOffset: 0,
    preferredStyleHints: [],
    favoriteVoiceIds: [],
    pronunciationDictionary: [
      {
        id: 'pron-reelsuno',
        term: 'ReelSuno',
        spokenAs: 'रील सुनो',
        note: 'Brand name pronunciation',
        enabled: true,
        createdAt: now,
      },
      {
        id: 'pron-zindagi',
        term: 'zindagi',
        spokenAs: 'ज़िंदगी',
        note: 'Natural Hindi/Urdu nuqta',
        enabled: true,
        createdAt: now,
      },
    ],
    vocabulary: [
      {
        id: 'vocab-sukoon',
        word: 'सुकून (Sukoon)',
        meaningOrHint: 'Deep calm peace — pronounce gently with a soft pause.',
        category: 'shayari',
        createdAt: now,
      },
      {
        id: 'vocab-ehsaas',
        word: 'एहसास (Ehsaas)',
        meaningOrHint: 'Heartfelt feeling — stretch slightly on emotional lines.',
        category: 'shayari',
        createdAt: now,
      },
    ],
    sceneEmotionRules: [
      {
        id: 'rule-rain',
        sceneKeyword: 'rain',
        emotionId: 'deep-sadness',
        createdAt: now,
      },
      {
        id: 'rule-sunset',
        sceneKeyword: 'sunset',
        emotionId: 'soft-romantic',
        createdAt: now,
      },
    ],
    approvedTranscripts: [],
    feedbackLog: [],
    providerStats: {
      gemini: { provider: 'gemini', successCount: 0, failureCount: 0, quotaHitCount: 0 },
      openai: { provider: 'openai', successCount: 0, failureCount: 0, quotaHitCount: 0 },
      local: { provider: 'local', successCount: 0, failureCount: 0, quotaHitCount: 0 },
    },
    updatedAt: now,
  };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Applies enabled Pronunciation Dictionary rules cleanly without mangling substrings.
 */
export function applyPronunciationDictionary(
  text: string,
  entries: PronunciationEntry[]
): { preparedText: string; replacements: Array<{ from: string; to: string }> } {
  let prepared = text;
  const replacements: Array<{ from: string; to: string }> = [];

  for (const entry of entries) {
    if (!entry.enabled || !entry.term.trim() || !entry.spokenAs.trim()) continue;
    const isAsciiWord = /^[A-Za-z0-9_]+$/.test(entry.term.trim());
    const pattern = isAsciiWord
      ? new RegExp(`\\b${escapeRegExp(entry.term.trim())}\\b`, 'gi')
      : new RegExp(escapeRegExp(entry.term.trim()), 'g');
    if (pattern.test(prepared)) {
      prepared = prepared.replace(pattern, entry.spokenAs.trim());
      replacements.push({ from: entry.term.trim(), to: entry.spokenAs.trim() });
    }
  }

  return { preparedText: prepared, replacements };
}

/**
 * Local zero-cloud Hindi/Hinglish/English command parser that maps user intent
 * strictly to allowlisted ReelSuno app actions.
 */
export function parseLocalDirectorCommand(
  rawMessage: string,
  memory: LearningMemoryState
): { reply: string; actions: DirectorAction[]; matchedIntent: boolean } {
  const text = rawMessage.trim();
  const lower = text.toLowerCase();
  const actions: DirectorAction[] = [];
  const summaryParts: string[] = [];

  // Reuse last project's voice
  if (/(last|pichli|purani|previous).*(voice|awaaz|aawaz)|wahi awaaz/i.test(lower)) {
    actions.push({
      type: 'reuse_last_voice',
      label: 'Reuse last used voice',
      params: { voiceId: memory.lastUsedVoiceId || memory.preferredVoiceId || 'male-romantic' },
    });
    summaryParts.push('pichli saved voice dobara apply kar rahi hoon');
  }

  // Save favourite voice
  if (/(save|favourite|favorite|pasand).*(voice|awaaz|aawaz)|is awaaz ko save/i.test(lower)) {
    actions.push({
      type: 'save_favorite_voice',
      label: 'Save current voice to favourites',
      params: {},
    });
    summaryParts.push('current voice ko Favourites me save kar diya');
  }

  // Remove original audio
  if (/(remove|mute|hata|band).*(original|video).*(audio|sound|awaaz|aawaz)|original audio hata/i.test(lower)) {
    actions.push({
      type: 'toggle_remove_original_audio',
      label: 'Remove original video audio',
      params: { remove: true },
    });
    summaryParts.push('original video audio remove/mute mode on kar diya');
  } else if (/(keep|rakho|on).*(original).*(audio|sound)/i.test(lower)) {
    actions.push({
      type: 'toggle_remove_original_audio',
      label: 'Keep original video audio',
      params: { remove: false },
    });
    summaryParts.push('original video audio rakha hai');
  }

  // Lower music under voice
  if (/(music|bgm|sangeet).*(low|kam|neeche|halka|quiet|duck)|voice ke neeche music/i.test(lower)) {
    actions.push({
      type: 'set_music_below_voice',
      label: 'Lower background music below voice',
      params: { volume: 18, autoDuck: true },
    });
    summaryParts.push('background music volume 18% par lower aur auto-duck ON kar diya');
  }

  // Gender & voice selection
  if (/\b(female|ladki|mahila|girl|woman|aurat)\b|महिला|लड़की/.test(lower)) {
    actions.push({ type: 'set_voice_gender', label: 'Switch to Female voice', params: { gender: 'Female' } });
    let voiceId: VoicePresetId = 'female-emotional';
    if (/sweet|madhur|pyari|cute|मीठी|मधुर/.test(lower)) voiceId = 'female-sweet';
    else if (/sad|dard|emotional sad|रोने|उदास|दर्द/.test(lower)) voiceId = 'female-sad';
    else if (/romantic|pyaar|ishq|रोमांटिक/.test(lower)) voiceId = 'female-romantic';
    else if (/soft|komal|calm|shaant|कोमल|शांत/.test(lower)) voiceId = 'female-soft';
    else if (/story|kahani|narrat|कहानी/.test(lower)) voiceId = 'female-storytelling';
    else if (/natural|normal|vlog|स्वाभाविक/.test(lower)) voiceId = 'female-natural';
    actions.push({ type: 'select_voice', label: `Select ${voiceId}`, params: { voiceId } });
    summaryParts.push(`Female voice (${voiceId}) select ki`);
  } else if (/\b(male|ladka|purush|boy|man|aadmi)\b|पुरुष|लड़का/.test(lower)) {
    actions.push({ type: 'set_voice_gender', label: 'Switch to Male voice', params: { gender: 'Male' } });
    let voiceId: VoicePresetId = 'male-emotional';
    if (/deep|bhaari|heavy|gambhir|गहरी|भारी/.test(lower)) voiceId = 'male-deep';
    else if (/sad|dard|udaas|उदास|दर्द/.test(lower)) voiceId = 'male-sad';
    else if (/romantic|pyaar|ishq|रोमांटिक/.test(lower)) voiceId = 'male-romantic';
    else if (/power|strong|attitude|damdar|दमदार|एटीट्यूड/.test(lower)) voiceId = 'male-powerful';
    else if (/story|kahani|narrat|किस्सागो/.test(lower)) voiceId = 'male-storytelling';
    else if (/natural|normal|vlog|स्वाभाविक/.test(lower)) voiceId = 'male-natural';
    actions.push({ type: 'select_voice', label: `Select ${voiceId}`, params: { voiceId } });
    summaryParts.push(`Male voice (${voiceId}) select ki`);
  }

  // Soft / sweet / deep / natural / slower / faster / pauses traits
  if (/soft|komal|halki|gentle|कोमल/.test(lower)) {
    actions.push({ type: 'adjust_voice_trait', label: 'Make voice softer', params: { trait: 'softness', delta: 15 } });
    summaryParts.push('softness badha di');
  }
  if (/sweet|madhur|meethi|pyari|मधुर|मीठी/.test(lower)) {
    actions.push({ type: 'adjust_voice_trait', label: 'Make voice sweeter', params: { trait: 'sweetness', delta: 18 } });
    summaryParts.push('sweetness badha di');
  }
  if (/deep|bhaari|gambhir|भारी|गहरी/.test(lower)) {
    actions.push({ type: 'adjust_voice_trait', label: 'Make voice deeper', params: { trait: 'depth', delta: 18 } });
    actions.push({ type: 'set_pitch', label: 'Lower pitch slightly', params: { pitch: -2 } });
    summaryParts.push('voice ko aur deep/gambhir banaya');
  }
  if (/natural|real|human|insani|स्वाभाविक|असली/.test(lower)) {
    actions.push({ type: 'adjust_voice_trait', label: 'Make voice more natural', params: { trait: 'naturalness', delta: 14 } });
    summaryParts.push('naturalness badha di');
  }
  if (/pause|thoda ruk|theher|thehrav|रुकावट|ठहराव/.test(lower)) {
    actions.push({ type: 'adjust_voice_trait', label: 'Add natural poetic pauses', params: { trait: 'pauseTiming', delta: 18 } });
    summaryParts.push('poetic pauses badha diye');
  }
  if (/slow|dheere|aahista|धीरे|आहिस्ता/.test(lower)) {
    actions.push({ type: 'set_speed', label: 'Slow voice pace', params: { speed: 0.88 } });
    summaryParts.push('speed 0.88x par dheeri ki');
  } else if (/fast|tez|jaldi|तेज़/.test(lower)) {
    actions.push({ type: 'set_speed', label: 'Speed up voice slightly', params: { speed: 1.08 } });
    summaryParts.push('speed 1.08x ki');
  }

  // Emotion profile matching
  const matchedEmotion = EMOTION_PROFILES.find(
    (p) =>
      lower.includes(p.name.toLowerCase()) ||
      lower.includes(p.id.replace(/-/g, ' ')) ||
      (p.nameHindi && text.includes(p.nameHindi.split('/')[0].trim()))
  );
  const guessedEmotion: EmotionProfileId | undefined = matchedEmotion
    ? (matchedEmotion.id as EmotionProfileId)
    : /sad|romantic|heartbreak|emotional|motivation|attitude|suspense|horror|bhakti|devotional|meditat|whisper|nostalg|happy|dard|pyaar|रोमांटिक|दर्द|भावुक|प्रेरणा|एटीट्यूड/.test(lower)
      ? suggestEmotionFromText(text)
      : undefined;

  if (guessedEmotion) {
    actions.push({
      type: 'set_emotion',
      label: `Set emotion: ${guessedEmotion}`,
      params: { emotionId: guessedEmotion },
    });
    summaryParts.push(`emotion "${guessedEmotion}" set kiya`);
  }

  // Reel duration & template
  if (/\b60\s*(sec|s|second)?\b/.test(lower)) {
    actions.push({ type: 'set_reel_duration', label: 'Set Reel duration 60s', params: { duration: 60 } });
    summaryParts.push('reel duration 60s ki');
  } else if (/\b45\s*(sec|s|second)?\b/.test(lower)) {
    actions.push({ type: 'set_reel_duration', label: 'Set Reel duration 45s', params: { duration: 45 } });
    summaryParts.push('reel duration 45s ki');
  } else if (/\b30\s*(sec|s|second)?\b/.test(lower)) {
    actions.push({ type: 'set_reel_duration', label: 'Set Reel duration 30s', params: { duration: 30 } });
    summaryParts.push('reel duration 30s ki');
  }

  if (/royal|golden|रॉयल/.test(lower)) {
    actions.push({ type: 'apply_reel_template', label: 'Apply Royal template', params: { templateId: 'Royal' } });
    summaryParts.push('Royal template lagaya');
  } else if (/cinematic|movie|film|सिनेमैटिक/.test(lower)) {
    actions.push({ type: 'apply_reel_template', label: 'Apply Cinematic template', params: { templateId: 'Cinematic' } });
    summaryParts.push('Cinematic template lagaya');
  }

  // Video analysis & narration triggers
  if (/(analyze|analyse|samjho|inspect|check).*(video|scene)|video analyze/.test(lower)) {
    actions.push({ type: 'trigger_video_analysis', label: 'Open Video Director & analyze', params: {} });
    summaryParts.push('Video Scene Director khol kar analysis ready kar raha hoon');
  }
  if (/(scene|video).*(narration|script|likho)|narration banao/.test(lower)) {
    actions.push({ type: 'trigger_scene_narration', label: 'Prepare scene narration', params: {} });
    summaryParts.push('scene-by-scene narration workflow open kar raha hoon');
  }

  // Navigation intents
  if (/(open|kholo|go to|le chalo).*(reel creator|create reel|editor)/.test(lower)) {
    actions.push({ type: 'navigate_section', label: 'Open Reel Creator', params: { section: 'create' } });
    summaryParts.push('Reel Creator open kiya');
  } else if (/(open|kholo|go to).*(voice studio|ai voice)/.test(lower)) {
    actions.push({ type: 'navigate_section', label: 'Open AI Voice Studio', params: { section: 'ai-voice' } });
    summaryParts.push('AI Voice Studio open kiya');
  }

  // Read aloud via browser local Hindi speech
  if (/(read|padho|suno|sunao).*(local|browser|offline)/.test(lower)) {
    actions.push({ type: 'read_local_tts', label: 'Read current text with browser voice', params: {} });
    summaryParts.push('local browser Hindi voice se read kar raha hoon');
  }

  if (actions.length === 0) {
    return {
      matchedIntent: false,
      actions: [],
      reply:
        'Local Assistant ko exact command samajh nahi aayi. Example: "Emotional female voice banao, thodi soft aur sweet", "Original video audio hata do aur music voice ke neeche kam karo", "Sad emotion lagao aur speed dheeri karo", ya "Reel 60 sec Royal template karo". Complex scripts ke liye Automatic / Gemini mode use karein.',
    };
  }

  return {
    matchedIntent: true,
    actions,
    reply: `Local Assistant ne ye changes prepare kiye: ${summaryParts.join(', ')}. (Zero-cloud local parser — no neural API used.)`,
  };
}

/**
 * Updates local Learning Memory from user voice feedback transparently
 * (explicitly does NOT retrain underlying provider models).
 */
export function applyFeedbackToLearningMemory(
  memory: LearningMemoryState,
  tag: VoiceFeedbackTag,
  context: {
    note?: string;
    providerUsed?: 'gemini' | 'openai' | 'local';
    voiceId?: string;
    emotionId?: string;
    contextLabel?: string;
  }
): LearningMemoryState {
  if (!memory.learningEnabled) return memory;

  const entry = {
    id: `fb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    tag,
    note: context.note?.trim() || undefined,
    providerUsed: context.providerUsed,
    voiceId: context.voiceId,
    emotionId: context.emotionId,
    contextLabel: context.contextLabel,
    createdAt: new Date().toISOString(),
  };

  let preferredSpeedOffset = memory.preferredSpeedOffset;
  const hints = new Set(memory.preferredStyleHints);

  switch (tag) {
    case 'too-fast':
      preferredSpeedOffset = Math.max(-0.18, Number((preferredSpeedOffset - 0.04).toFixed(2)));
      hints.add('Slightly slower, unhurried Hindi pacing');
      break;
    case 'too-slow':
      preferredSpeedOffset = Math.min(0.18, Number((preferredSpeedOffset + 0.04).toFixed(2)));
      hints.add('Slightly brisker natural flow without rushing');
      break;
    case 'too-robotic':
      hints.add('More natural breathing pauses and warm conversational inflection');
      break;
    case 'not-emotional-enough':
      hints.add('Deeper heartfelt emotional emphasis on poetic words');
      break;
    case 'too-dramatic':
      hints.add('Subtle restrained emotion instead of theatrical over-acting');
      break;
    case 'voice-not-sweet-enough':
      hints.add('Gentle melodic sweetness with soft rounded vowel endings');
      break;
    case 'voice-too-harsh':
      hints.add('Softer, warmer, close-mic smooth delivery with zero harshness');
      break;
    case 'pronunciation-incorrect':
      hints.add('Verify Hindi/Hinglish word endings against Pronunciation Dictionary');
      break;
    case 'excellent':
    case 'better-than-previous':
      hints.add('Maintain balanced clarity and human warmth from liked generation');
      break;
  }

  return {
    ...memory,
    preferredSpeedOffset,
    preferredStyleHints: Array.from(hints).slice(-10),
    preferredVoiceId:
      tag === 'excellent' && context.voiceId && !context.voiceId.startsWith('custom')
        ? (context.voiceId as VoicePresetId)
        : memory.preferredVoiceId,
    preferredEmotionId:
      tag === 'excellent' && context.emotionId
        ? (context.emotionId as EmotionProfileId)
        : memory.preferredEmotionId,
    feedbackLog: [entry, ...memory.feedbackLog].slice(0, 80),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Browser-installed zero-cloud SpeechSynthesis reader (prefers Hindi voices when available).
 */
export function speakTextWithLocalBrowserVoice(
  text: string,
  options: { rate?: number; pitch?: number; preferredLang?: string; onEnd?: () => void } = {}
): { started: boolean; voiceName?: string; reason?: string } {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return { started: false, reason: 'Browser SpeechSynthesis is not supported in this browser.' };
  }
  const clean = text.trim();
  if (!clean) {
    return { started: false, reason: 'No text available to read aloud.' };
  }

  window.speechSynthesis.cancel();
  const voices = window.speechSynthesis.getVoices();
  const hindiVoice =
    voices.find((v) => v.lang.toLowerCase().startsWith('hi')) ||
    voices.find((v) => v.lang.toLowerCase().includes('en-in')) ||
    voices.find((v) => /india|hindi/i.test(v.name)) ||
    voices[0];

  const utterance = new SpeechSynthesisUtterance(clean);
  if (hindiVoice) {
    utterance.voice = hindiVoice;
    utterance.lang = hindiVoice.lang;
  } else {
    utterance.lang = options.preferredLang || 'hi-IN';
  }
  utterance.rate = Math.max(0.7, Math.min(1.3, options.rate ?? 0.95));
  utterance.pitch = Math.max(0.6, Math.min(1.4, options.pitch ?? 1));
  if (options.onEnd) {
    utterance.onend = options.onEnd;
    utterance.onerror = options.onEnd;
  }
  window.speechSynthesis.speak(utterance);

  return {
    started: true,
    voiceName: hindiVoice ? `${hindiVoice.name} (${hindiVoice.lang})` : 'System default',
  };
}
