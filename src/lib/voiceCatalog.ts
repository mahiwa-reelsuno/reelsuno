import type {
  MusicCategory,
  ReelTemplateId,
  SlideEffect,
  SlideTransition,
  SubtitleStyleConfig,
  TtsModelId,
  VerifiedGeminiVoice,
  VoiceGender,
  VoicePresetDefinition,
  VoicePresetId,
  VoiceStyle,
} from '../types/reel';

export const TTS_MODEL_OPTIONS: Array<{
  id: TtsModelId;
  label: string;
  labelHindi: string;
  description: string;
}> = [
  {
    id: 'gemini-3.8-flash-lite-tts',
    label: 'Flash Lite TTS (Efficient)',
    labelHindi: 'तेज़ और किफ़ायती (डिफ़ॉल्ट)',
    description: 'Fast, low-latency generation for everyday Hindi, Hinglish & English voiceovers.',
  },
  {
    id: 'gemini-3.8-flash-tts',
    label: 'Flash TTS (Expressive HQ)',
    labelHindi: 'हाई-क्वालिटी भावुक आवाज़',
    description: 'Richer dramatic expression and better custom Voice Design persona adherence.',
  },
];

export const VERIFIED_GEMINI_VOICES: Array<{
  voice: VerifiedGeminiVoice;
  gender: VoiceGender;
  toneHint: string;
}> = [
  { voice: 'Orus', gender: 'Male', toneHint: 'Deep warm baritone' },
  { voice: 'Charon', gender: 'Male', toneHint: 'Rich emotional & reflective' },
  { voice: 'Fenrir', gender: 'Male', toneHint: 'Powerful resonant storyteller' },
  { voice: 'Puck', gender: 'Male', toneHint: 'Natural clear conversational' },
  { voice: 'Aoede', gender: 'Female', toneHint: 'Sweet bright melodic' },
  { voice: 'Zephyr', gender: 'Female', toneHint: 'Soft gentle romantic' },
  { voice: 'Kore', gender: 'Female', toneHint: 'Deep expressive emotional' },
  { voice: 'Callirrhoe', gender: 'Female', toneHint: 'Natural warm storytelling' },
];

export const STUDIO_SPEECH_STYLES: Array<{
  style: VoiceStyle;
  label: string;
  labelHindi: string;
  instruction: string;
}> = [
  {
    style: 'Sad',
    label: 'Sad & Emotional',
    labelHindi: 'दर्द भरा और भावुक',
    instruction: 'Sad and emotional',
  },
  {
    style: 'Romantic',
    label: 'Deep Romantic Narration',
    labelHindi: 'गहरी रोमांटिक अंदाज़',
    instruction: 'Deep romantic narration',
  },
  {
    style: 'SoftStory',
    label: 'Soft Storytelling',
    labelHindi: 'कोमल कहानी वाचन',
    instruction: 'Soft female storytelling',
  },
  {
    style: 'Attitude',
    label: 'Powerful Attitude',
    labelHindi: 'दमदार एटीट्यूड',
    instruction: 'Powerful male attitude',
  },
  {
    style: 'WarmFriendly',
    label: 'Warm & Friendly',
    labelHindi: 'दोस्ताना और अपनापन',
    instruction: 'Warm and friendly',
  },
  {
    style: 'Natural',
    label: 'Natural Conversational',
    labelHindi: 'स्वाभाविक बातचीत',
    instruction: 'Natural conversational delivery',
  },
  {
    style: 'Emotional',
    label: 'Heartfelt Emotional',
    labelHindi: 'जज़्बाती',
    instruction: 'Heartfelt emotional narration',
  },
  {
    style: 'Motivational',
    label: 'Motivational & Inspiring',
    labelHindi: 'प्रेरणादायक',
    instruction: 'Confident inspiring narration',
  },
  {
    style: 'Calm',
    label: 'Calm & Soothing',
    labelHindi: 'शांत और सुकून',
    instruction: 'Calm peaceful delivery',
  },
];

// 7 Male + 7 Female studio voice presets (all mapped to live-verified Gemini TTS voices)
export const VOICE_PRESETS: VoicePresetDefinition[] = [
  // ── Male Voices (7) ──
  {
    id: 'male-deep',
    label: 'Deep Male',
    labelHindi: 'गहरी पुरुष आवाज़',
    gender: 'Male',
    geminiVoice: 'Orus',
    defaultStyle: 'Romantic',
    description: 'Deep commanding baritone ideal for cinematic Shayari and intros.',
    sampleLine: 'कुछ ख़ामोशियाँ बहुत कुछ कह जाती हैं, बस सुनने वाला दिल चाहिए।',
  },
  {
    id: 'male-romantic',
    label: 'Romantic Male',
    labelHindi: 'रोमांटिक पुरुष आवाज़',
    gender: 'Male',
    geminiVoice: 'Orus',
    defaultStyle: 'Romantic',
    description: 'Warm, intimate late-night tone crafted for love Shayari reels.',
    sampleLine: 'तेरी एक मुस्कान में ठहर जाती है शाम मेरी, बिना कहे समझ लेती हैं आँखें बात तेरी।',
  },
  {
    id: 'male-emotional',
    label: 'Emotional Male',
    labelHindi: 'जज़्बाती पुरुष आवाज़',
    gender: 'Male',
    geminiVoice: 'Charon',
    defaultStyle: 'Emotional',
    description: 'Heartfelt, expressive Indian Hindi cadence with gentle poetic pauses.',
    sampleLine: 'चेहरे की हँसी के पीछे कितने सवाल छुपाए हैं, हमने अपने ही आँसुओं से दीप जलाए हैं।',
  },
  {
    id: 'male-sad',
    label: 'Sad Male',
    labelHindi: 'दर्द भरी पुरुष आवाज़',
    gender: 'Male',
    geminiVoice: 'Charon',
    defaultStyle: 'Sad',
    description: 'Slow, melancholic tone suited for breakup, rain, and longing reels.',
    sampleLine: 'खिड़की पर बारिश की बूँदें आज फिर ठहर गईं, पुरानी यादें चुपके से दिल से गुज़र गईं।',
  },
  {
    id: 'male-powerful',
    label: 'Powerful Male',
    labelHindi: 'दमदार पुरुष आवाज़',
    gender: 'Male',
    geminiVoice: 'Fenrir',
    defaultStyle: 'Attitude',
    description: 'Bold, high-conviction voice for attitude, status, and motivational reels.',
    sampleLine: 'भीड़ का हिस्सा बनने के लिए नहीं, अपना रास्ता खुद बनाने के लिए जीता हूँ।',
  },
  {
    id: 'male-storytelling',
    label: 'Storytelling Male',
    labelHindi: 'किस्सागो पुरुष आवाज़',
    gender: 'Male',
    geminiVoice: 'Fenrir',
    defaultStyle: 'Motivational',
    description: 'Engaging documentary and narration cadence with crisp Hindi diction.',
    sampleLine: 'अँधेरा चाहे जितना गहरा हो, रात ढलती ज़रूर है, मेहनत की चिंगारी से तक़दीर बदलती ज़रूर है।',
  },
  {
    id: 'male-natural',
    label: 'Natural Male',
    labelHindi: 'स्वाभाविक पुरुष आवाज़',
    gender: 'Male',
    geminiVoice: 'Puck',
    defaultStyle: 'Natural',
    description: 'Authentic everyday Indian male voice for vlogs, explainers & reels.',
    sampleLine: 'आज के इस पल को जी लेना ही सबसे बड़ा सुकून है दोस्त।',
  },

  // ── Female Voices (7) ──
  {
    id: 'female-sweet',
    label: 'Sweet Female',
    labelHindi: 'मधुर महिला आवाज़',
    gender: 'Female',
    geminiVoice: 'Aoede',
    defaultStyle: 'WarmFriendly',
    description: 'Melodic, bright, sweet Hindi voice for soft love and friendship reels.',
    sampleLine: 'चाय की प्याली और वो बेफ़िक्र शामें, दिल को आज भी याद आती हैं।',
  },
  {
    id: 'female-romantic',
    label: 'Romantic Female',
    labelHindi: 'रोमांटिक महिला आवाज़',
    gender: 'Female',
    geminiVoice: 'Zephyr',
    defaultStyle: 'Romantic',
    description: 'Tender, affectionate poetic delivery with delicate warmth.',
    sampleLine: 'चाँदनी रात में जब तेरा ज़िक्र छेड़ देती है हवा, हर सांस बन जाती है मोहब्बत की दुआ।',
  },
  {
    id: 'female-emotional',
    label: 'Emotional Female',
    labelHindi: 'जज़्बाती महिला आवाज़',
    gender: 'Female',
    geminiVoice: 'Kore',
    defaultStyle: 'Emotional',
    description: 'Moving, rich emotional Hindi expression for deep heartfelt reels.',
    sampleLine: 'कुछ रिश्ते शब्दों से नहीं, खामोश एहसासों से लिखे जाते हैं।',
  },
  {
    id: 'female-sad',
    label: 'Sad Female',
    labelHindi: 'दर्द भरी महिला आवाज़',
    gender: 'Female',
    geminiVoice: 'Kore',
    defaultStyle: 'Sad',
    description: 'Gentle, aching cadence crafted for soulful sad Shayari.',
    sampleLine: 'हमने तो सहेज कर रखा था हर लम्हा अपना, पर वक्त की हवाएँ सारे पन्ने बिखेर गईं।',
  },
  {
    id: 'female-soft',
    label: 'Soft Female',
    labelHindi: 'कोमल महिला आवाज़',
    gender: 'Female',
    geminiVoice: 'Zephyr',
    defaultStyle: 'Calm',
    description: 'Serene, soothing whisper-soft tone for calming Hindi reflections.',
    sampleLine: 'ख़ामोश रात का भी अपना एक संगीत होता है, जो सिर्फ़ दिल सुन सकता है।',
  },
  {
    id: 'female-storytelling',
    label: 'Storytelling Female',
    labelHindi: 'किस्सागो महिला आवाज़',
    gender: 'Female',
    geminiVoice: 'Callirrhoe',
    defaultStyle: 'SoftStory',
    description: 'Warm expressive narrator voice ideal for video stories and voiceovers.',
    sampleLine: 'हर छोटी कहानी के पीछे एक बड़ा एहसास छुपा होता है, चलिए आज उसे सुनते हैं।',
  },
  {
    id: 'female-natural',
    label: 'Natural Female',
    labelHindi: 'स्वाभाविक महिला आवाज़',
    gender: 'Female',
    geminiVoice: 'Callirrhoe',
    defaultStyle: 'Natural',
    description: 'Clear, natural conversational voice for tutorials, reviews & daily reels.',
    sampleLine: 'चलिए देखते हैं इस वीडियो में क्या ख़ास होने वाला है।',
  },
];

// Legacy preset alias lookup so previously saved projects continue resolving cleanly
const LEGACY_ALIAS_MAP: Partial<Record<VoicePresetId, VoicePresetId>> = {
  'male-deep-romantic': 'male-romantic',
  'male-soft-calm': 'male-natural',
  'female-soft-calm': 'female-soft',
};

export const MALE_VOICE_PRESETS = VOICE_PRESETS.filter((v) => v.gender === 'Male');
export const FEMALE_VOICE_PRESETS = VOICE_PRESETS.filter((v) => v.gender === 'Female');

export function getVoicePresetById(id: VoicePresetId | undefined): VoicePresetDefinition {
  const normalizedId = id ? LEGACY_ALIAS_MAP[id] || id : 'male-romantic';
  return VOICE_PRESETS.find((v) => v.id === normalizedId) || VOICE_PRESETS[0];
}

export interface ReelTemplatePreset {
  id: ReelTemplateId;
  labelHindi: string;
  description: string;
  accentHex: string;
  subtitleStyle: Partial<SubtitleStyleConfig>;
  effect: SlideEffect;
  transition: SlideTransition;
  musicCategory: MusicCategory;
  defaultBackdropIndex: number;
}

export const REEL_TEMPLATE_PRESETS: ReelTemplatePreset[] = [
  {
    id: 'Romantic',
    labelHindi: 'रोमांटिक',
    description: 'Warm rose glow, poetic Tiro Devanagari type, gentle zoom-in & soft piano.',
    accentHex: '#F472B6',
    subtitleStyle: {
      fontFamily: 'Tiro Devanagari Hindi',
      fontSize: 56,
      textColor: '#FFF5F8',
      highlightColor: '#F472B6',
      verticalPosition: 60,
      shadowIntensity: 80,
      backdropOpacity: 38,
    },
    effect: 'zoom-in',
    transition: 'crossfade',
    musicCategory: 'Romantic',
    defaultBackdropIndex: 1,
  },
  {
    id: 'Sad',
    labelHindi: 'दर्द / उदासी',
    description: 'Cool rain-night indigo grade, crisp Devanagari text, slow-motion & bansuri.',
    accentHex: '#93C5FD',
    subtitleStyle: {
      fontFamily: 'Noto Sans Devanagari',
      fontSize: 52,
      textColor: '#F1F5F9',
      highlightColor: '#93C5FD',
      verticalPosition: 62,
      shadowIntensity: 85,
      backdropOpacity: 48,
    },
    effect: 'slow-motion',
    transition: 'crossfade',
    musicCategory: 'Sad',
    defaultBackdropIndex: 0,
  },
  {
    id: 'Royal',
    labelHindi: 'रॉयल',
    description: 'Ornate gold double-frame border, bold Rozha One typography & rich plum tint.',
    accentHex: '#F5C77E',
    subtitleStyle: {
      fontFamily: 'Rozha One',
      fontSize: 58,
      textColor: '#FFFBEB',
      highlightColor: '#F5C77E',
      verticalPosition: 56,
      shadowIntensity: 85,
      backdropOpacity: 44,
    },
    effect: 'zoom-out',
    transition: 'zoom-dissolve',
    musicCategory: 'Emotional',
    defaultBackdropIndex: 3,
  },
  {
    id: 'Cinematic',
    labelHindi: 'सिनेमैटिक',
    description: 'Widescreen letterbox bars, atmospheric high-contrast grade & dramatic pan.',
    accentHex: '#E879F9',
    subtitleStyle: {
      fontFamily: 'Hind',
      fontSize: 54,
      textColor: '#FFFFFF',
      highlightColor: '#E879F9',
      verticalPosition: 64,
      shadowIntensity: 90,
      backdropOpacity: 50,
    },
    effect: 'pan-up',
    transition: 'slide-up',
    musicCategory: 'Motivational',
    defaultBackdropIndex: 2,
  },
];

export function getReelTemplatePreset(id: ReelTemplateId | undefined): ReelTemplatePreset {
  return REEL_TEMPLATE_PRESETS.find((t) => t.id === id) || REEL_TEMPLATE_PRESETS[0];
}

/**
 * Safely parses JSON from `/api/*` endpoints.
 * Detects static hosting SPA fallback HTML responses (e.g., when Firebase Hosting
 * has no Cloud Run `/api/**` rewrite configured) and returns an honest error.
 */
export async function parseApiJsonSafe<T>(res: Response, endpointLabel = 'API'): Promise<T> {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('application/json')) {
    throw new Error(
      `${endpointLabel} backend returned ${contentType || 'non-JSON'} (HTTP ${res.status}). On Firebase Hosting, deploy server.ts to Cloud Run/Render and route /api/** to enable live AI generation.`
    );
  }
  return (await res.json()) as T;
}
