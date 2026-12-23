import type {
  MusicCategory,
  ReelTemplateId,
  SlideEffect,
  SlideTransition,
  SubtitleStyleConfig,
  VoicePresetDefinition,
  VoicePresetId,
} from '../types/reel';

export const VOICE_PRESETS: VoicePresetDefinition[] = [
  // Male Voices (5)
  {
    id: 'male-deep-romantic',
    label: 'Deep Romantic Male',
    labelHindi: 'गहरी रोमांटिक पुरुष आवाज़',
    gender: 'Male',
    geminiVoice: 'Orus',
    defaultStyle: 'Romantic',
    description: 'Warm, deep baritone crafted for intimate late-night romantic Shayari.',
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
    label: 'Sad Shayari Male',
    labelHindi: 'दर्द भरी पुरुष आवाज़',
    gender: 'Male',
    geminiVoice: 'Charon',
    defaultStyle: 'Sad',
    description: 'Slow, melancholic tone suited for breakup, rain, and longing reels.',
    sampleLine: 'खिड़की पर बारिश की बूँदें आज फिर ठहर गईं, पुरानी यादें चुपके से दिल से गुज़र गईं।',
  },
  {
    id: 'male-storytelling',
    label: 'Powerful Storytelling Male',
    labelHindi: 'दमदार किस्सागो पुरुष आवाज़',
    gender: 'Male',
    geminiVoice: 'Fenrir',
    defaultStyle: 'Motivational',
    description: 'Commanding, resonant voice ideal for attitude, motivation, and life stories.',
    sampleLine: 'अँधेरा चाहे जितना गहरा हो, रात ढलती ज़रूर है, मेहनत की चिंगारी से तक़दीर बदलती ज़रूर है।',
  },
  {
    id: 'male-soft-calm',
    label: 'Soft Calm Male',
    labelHindi: 'शांत सौम्य पुरुष आवाज़',
    gender: 'Male',
    geminiVoice: 'Puck',
    defaultStyle: 'Calm',
    description: 'Gentle, soothing radio-style narration for sukoon and thoughtful poetry.',
    sampleLine: 'आज के इस पल को जी लेना ही सबसे बड़ा सुकून है दोस्त।',
  },

  // Female Voices (5)
  {
    id: 'female-sweet',
    label: 'Sweet Female',
    labelHindi: 'मधुर महिला आवाज़',
    gender: 'Female',
    geminiVoice: 'Aoede',
    defaultStyle: 'Romantic',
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
    label: 'Sad Shayari Female',
    labelHindi: 'दर्द भरी महिला आवाज़',
    gender: 'Female',
    geminiVoice: 'Kore',
    defaultStyle: 'Sad',
    description: 'Soft, reflective, aching cadence crafted for soulful sad Shayari.',
    sampleLine: 'हमने तो सहेज कर रखा था हर लम्हा अपना, पर वक्त की हवाएँ सारे पन्ने बिखेर गईं।',
  },
  {
    id: 'female-soft-calm',
    label: 'Soft Calm Female',
    labelHindi: 'शांत कोमल महिला आवाज़',
    gender: 'Female',
    geminiVoice: 'Zephyr',
    defaultStyle: 'Calm',
    description: 'Serene, peaceful midnight whisper tone for calming Hindi reflections.',
    sampleLine: 'ख़ामोश रात का भी अपना एक संगीत होता है, जो सिर्फ़ दिल सुन सकता है।',
  },
];

export const MALE_VOICE_PRESETS = VOICE_PRESETS.filter((v) => v.gender === 'Male');
export const FEMALE_VOICE_PRESETS = VOICE_PRESETS.filter((v) => v.gender === 'Female');

export function getVoicePresetById(id: VoicePresetId | undefined): VoicePresetDefinition {
  return VOICE_PRESETS.find((v) => v.id === id) || VOICE_PRESETS[0];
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
      `${endpointLabel} backend returned ${contentType || 'non-JSON'} (HTTP ${res.status}). On Firebase Hosting, deploy server.ts to Cloud Run and add an /api/** rewrite in firebase.json to enable live AI generation.`
    );
  }
  return (await res.json()) as T;
}
