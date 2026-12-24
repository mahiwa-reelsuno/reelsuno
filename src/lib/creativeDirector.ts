import type {
  CreativePreferencesState,
  HindiSubtitleFont,
  ParticleKind,
  ReelEmotion,
  ScenePlanItem,
  SlideTransition,
  SubtitleCue,
  TextAnimationStyle,
  VideoDuration,
} from '../types/reel';

export interface EmotionPresetDefinition {
  id: ReelEmotion;
  label: string;
  labelHindi: string;
  description: string;
  keywords: string[];
  gradientColors: [string, string, string];
  fontFamily: HindiSubtitleFont;
  textColor: string;
  highlightColor: string;
  glowColor: string;
  lighting: string;
  lightingColor: string;
  particleType: ParticleKind;
  animation: TextAnimationStyle;
  transition: SlideTransition;
  effectIntensity: number;
  suggestedMusicVolume: number;
  musicCategory: 'Romantic' | 'Sad' | 'Emotional' | 'Motivational' | 'Piano' | 'Lo-fi';
  emoji: string;
  backgroundLabel: string;
}

export const EMOTION_PRESETS: Record<ReelEmotion, EmotionPresetDefinition> = {
  romantic: {
    id: 'romantic',
    label: 'Romantic',
    labelHindi: 'रोमांटिक',
    description: 'Pink & golden lighting, rose petals, heart particles, soft glow & slow zoom.',
    keywords: [
      'pyaar', 'pyar', 'ishq', 'mohabbat', 'dil', 'jaan', 'chaand', 'chandni', 'muskaan',
      'muskan', 'aankhein', 'ankhen', 'tum', 'teri', 'mera', 'saath', 'khwaab', 'khwab',
      'love', 'romantic', 'heart', 'kiss', 'hug', 'प्यार', 'इश्क़', 'मोहब्बत', 'दिल', 'चाँद',
      'चाँदनी', 'मुस्कान', 'आँखें', 'ख़्वाब', 'जान', 'साँस', 'दुआ', 'तुम', 'तेरी',
    ],
    gradientColors: ['#3b0d30', '#7e1d4a', '#1d0a1f'],
    fontFamily: 'Tiro Devanagari Hindi',
    textColor: '#FFF8F1',
    highlightColor: '#FDE68A',
    glowColor: '#F472B6',
    lighting: 'Soft pink & golden glow',
    lightingColor: 'rgba(244, 114, 182, 0.34)',
    particleType: 'rose-petals',
    animation: 'glow',
    transition: 'crossfade',
    effectIntensity: 78,
    suggestedMusicVolume: 48,
    musicCategory: 'Romantic',
    emoji: '🌹',
    backgroundLabel: 'Golden Rose Twilight',
  },
  sad: {
    id: 'sad',
    label: 'Sad',
    labelHindi: 'दर्द / उदासी',
    description: 'Blue cinematic lighting, rain streaks, drifting mist & slow fading text.',
    keywords: [
      'aansu', 'ansoo', 'barish', 'baarishein', 'tanha', 'tanhai', 'yaad', 'yaadein',
      'khamosh', 'khamoshi', 'udaas', 'udas', 'gham', 'dard', 'raat', 'akela', 'soona',
      'sad', 'cry', 'rain', 'alone', 'lonely', 'miss', 'tear', 'आँसू', 'बारिश', 'तन्हा',
      'तन्हाई', 'याद', 'यादें', 'खामोश', 'उदास', 'ग़म', 'दर्द', 'अकेला', 'सूना', 'पन्ने',
    ],
    gradientColors: ['#091529', '#162b4d', '#060c18'],
    fontFamily: 'Noto Sans Devanagari',
    textColor: '#E2E8F0',
    highlightColor: '#93C5FD',
    glowColor: '#60A5FA',
    lighting: 'Blue cinematic mist',
    lightingColor: 'rgba(59, 130, 246, 0.28)',
    particleType: 'rain',
    animation: 'fade',
    transition: 'crossfade',
    effectIntensity: 75,
    suggestedMusicVolume: 42,
    musicCategory: 'Sad',
    emoji: '🌧️',
    backgroundLabel: 'Midnight Rain Window',
  },
  heartbreak: {
    id: 'heartbreak',
    label: 'Heartbreak',
    labelHindi: 'दिल टूटना',
    description: 'Broken glass shards, deep red & black lighting, slow-motion embers.',
    keywords: [
      'bewafa', 'dhoka', 'toota', 'tuta', 'tut', 'juda', 'judaai', 'judai', 'bichhad',
      'alvida', 'khatam', 'zakhm', 'jakhm', 'chhod', 'chhor', 'tod', 'heartbreak', 'broken',
      'betray', 'goodbye', 'hurt', 'बेवफ़ा', 'धोखा', 'टूटा', 'जुदा', 'जुदाई', 'बिछड़',
      'अलविदा', 'ज़ख़्म', 'ख़त्म', 'छोड़', 'तोड़',
    ],
    gradientColors: ['#1b0509', '#4f0a17', '#080305'],
    fontFamily: 'Rozha One',
    textColor: '#FEE2E2',
    highlightColor: '#FB7185',
    glowColor: '#EF4444',
    lighting: 'Red & black shattered glow',
    lightingColor: 'rgba(225, 29, 72, 0.34)',
    particleType: 'broken-glass',
    animation: 'particle-reveal',
    transition: 'zoom-dissolve',
    effectIntensity: 84,
    suggestedMusicVolume: 45,
    musicCategory: 'Sad',
    emoji: '💔',
    backgroundLabel: 'Crimson Shattered Glass',
  },
  memories: {
    id: 'memories',
    label: 'Memories',
    labelHindi: 'यादें',
    description: 'Warm nostalgic amber mist, drifting bokeh, slow dreamy blur-focus text reveals.',
    keywords: [
      'yaad', 'yaadein', 'purani', 'lamhe', 'lamha', 'bachpan', 'guzra', 'guzri', 'diary',
      'tasveer', 'chithhi', 'chitthi', 'kal', 'beeta', 'pal', 'nostalgia', 'memories',
      'memory', 'past', 'remember', 'याद', 'यादें', 'पुरानी', 'लम्हा', 'लम्हे', 'बचपन',
      'गुज़रा', 'तस्वीर', 'चिट्ठी', 'डायरी', 'कल', 'बीता', 'पल',
    ],
    gradientColors: ['#201624', '#4a3142', '#120d17'],
    fontFamily: 'Tiro Devanagari Hindi',
    textColor: '#FEF3C7',
    highlightColor: '#FCD34D',
    glowColor: '#D97706',
    lighting: 'Warm sepia nostalgic haze',
    lightingColor: 'rgba(217, 119, 6, 0.28)',
    particleType: 'bokeh',
    animation: 'floating',
    transition: 'crossfade',
    effectIntensity: 68,
    suggestedMusicVolume: 44,
    musicCategory: 'Piano',
    emoji: '🕰️',
    backgroundLabel: 'Nostalgic Sepia Bokeh',
  },
  motivational: {
    id: 'motivational',
    label: 'Motivational',
    labelHindi: 'हौसला / प्रेरणा',
    description: 'Golden sunrise rays, energy sparks, bold Devanagari typography & dynamic zoom.',
    keywords: [
      'mehnat', 'hausla', 'udaan', 'manzil', 'jeet', 'sapna', 'sapne', 'koshish', 'zidd',
      'himmat', 'junoon', 'raah', 'safar', 'subah', 'roshni', 'taqdeer', 'success', 'dream',
      'rise', 'win', 'power', 'grind', 'hustle', 'मेहनत', 'हौसला', 'उड़ान', 'मंज़िल',
      'जीत', 'सपना', 'कोशिश', 'ज़िद', 'हिम्मत', 'जुनून', 'राह', 'सुबह', 'रोशनी', 'तक़दीर',
    ],
    gradientColors: ['#1e1005', '#6b3410', '#120804'],
    fontFamily: 'Mukta',
    textColor: '#FFFBEB',
    highlightColor: '#FBBF24',
    glowColor: '#F59E0B',
    lighting: 'Sunrise golden rays',
    lightingColor: 'rgba(245, 158, 11, 0.36)',
    particleType: 'rays',
    animation: 'cinematic-zoom',
    transition: 'zoom-dissolve',
    effectIntensity: 82,
    suggestedMusicVolume: 58,
    musicCategory: 'Motivational',
    emoji: '🔥',
    backgroundLabel: 'Golden Sunrise Horizon',
  },
  attitude: {
    id: 'attitude',
    label: 'Attitude',
    labelHindi: 'अंदाज़ / एटीट्यूड',
    description: 'Black & red dramatic theme, smoke, sparks & strong punch transitions.',
    keywords: [
      'attitude', 'shor', 'naam', 'pehchan', 'aukaat', 'raja', 'baap', 'sher', 'khalnayak',
      'usool', 'guroor', 'tevar', 'dushman', 'jalo', 'swag', 'king', 'boss', 'haters',
      'respect', 'legend', 'अंदाज़', 'शोर', 'नाम', 'पहचान', 'औकात', 'राजा', 'शेर',
      'उसूल', 'ग़ुरूर', 'तेवर', 'दुश्मन', 'दम',
    ],
    gradientColors: ['#09090b', '#3b070e', '#050507'],
    fontFamily: 'Hind',
    textColor: '#FFFFFF',
    highlightColor: '#F43F5E',
    glowColor: '#E11D48',
    lighting: 'High-contrast crimson flash',
    lightingColor: 'rgba(239, 68, 68, 0.32)',
    particleType: 'smoke',
    animation: '3d-pop',
    transition: 'soft-flash',
    effectIntensity: 88,
    suggestedMusicVolume: 62,
    musicCategory: 'Lo-fi',
    emoji: '👑',
    backgroundLabel: 'Obsidian Ember Smoke',
  },
  friendship: {
    id: 'friendship',
    label: 'Friendship',
    labelHindi: 'दोस्ती / यारी',
    description: 'Warm nostalgic bokeh memories, soft transitions & heartfelt text motion.',
    keywords: [
      'dost', 'dosti', 'yaar', 'yaari', 'yaaron', 'bhai', 'mehfil', 'chai', 'apnapan',
      'bachpan', 'hansi', 'khushi', 'friend', 'friends', 'buddy', 'bro', 'squad',
      'दोस्त', 'दोस्ती', 'यार', 'यारी', 'यारों', 'भाई', 'महफ़िल', 'चाय', 'अपनापन', 'बचपन',
    ],
    gradientColors: ['#1f1308', '#523015', '#120b05'],
    fontFamily: 'Kalam',
    textColor: '#FEF3C7',
    highlightColor: '#FDBA74',
    glowColor: '#FB923C',
    lighting: 'Warm nostalgic bokeh',
    lightingColor: 'rgba(251, 146, 60, 0.30)',
    particleType: 'bokeh',
    animation: 'floating',
    transition: 'crossfade',
    effectIntensity: 70,
    suggestedMusicVolume: 52,
    musicCategory: 'Piano',
    emoji: '🤝',
    backgroundLabel: 'Warm Chai Memories',
  },
  devotional: {
    id: 'devotional',
    label: 'Devotional',
    labelHindi: 'भक्ति / आध्यात्मिक',
    description: 'Sacred golden light, floating diya glow & peaceful poetic animations.',
    keywords: [
      'bhagwan', 'ishwar', 'mahadev', 'shiva', 'bholenath', 'krishna', 'kanha', 'radha',
      'ram', 'prabhu', 'khuda', 'allah', 'rab', 'mandir', 'puja', 'aarti', 'diya', 'bhakti',
      'sukoon', 'dua', 'prarthana', 'shanti', 'god', 'lord', 'temple', 'prayer', 'bless',
      'भगवान', 'ईश्वर', 'महादेव', 'कृष्ण', 'कान्हा', 'राधा', 'राम', 'प्रभु', 'ख़ुदा', 'रब',
      'मंदिर', 'दीप', 'भक्ति', 'सुकून', 'प्रार्थना', 'शांति',
    ],
    gradientColors: ['#1c0f04', '#5c2d08', '#0d0703'],
    fontFamily: 'Tiro Devanagari Hindi',
    textColor: '#FEF9C3',
    highlightColor: '#FDE047',
    glowColor: '#F59E0B',
    lighting: 'Golden temple diya aura',
    lightingColor: 'rgba(250, 204, 21, 0.34)',
    particleType: 'diya-gold',
    animation: 'line-by-line',
    transition: 'crossfade',
    effectIntensity: 76,
    suggestedMusicVolume: 44,
    musicCategory: 'Piano',
    emoji: '🪔',
    backgroundLabel: 'Sacred Diya Riverfront',
  },
  funny: {
    id: 'funny',
    label: 'Funny',
    labelHindi: 'मज़ेदार / हास्य',
    description: 'Playful confetti sparkles, bright vibe & snappy word-by-word text reveal.',
    keywords: [
      'hasna', 'hasi', 'funny', 'joke', 'comedy', 'mazak', 'pagal', 'masti', 'meme',
      'laugh', 'smile', 'chutkula', 'bakwas', 'मज़ाक', 'हँसी', 'मस्ती', 'पागल', 'कॉमेडी',
    ],
    gradientColors: ['#1b1038', '#4c1d95', '#0e0720'],
    fontFamily: 'Mukta',
    textColor: '#FFFFFF',
    highlightColor: '#67E8F9',
    glowColor: '#38BDF8',
    lighting: 'Vibrant playful sparkles',
    lightingColor: 'rgba(56, 189, 248, 0.30)',
    particleType: 'confetti',
    animation: 'word-by-word',
    transition: 'slide-up',
    effectIntensity: 74,
    suggestedMusicVolume: 56,
    musicCategory: 'Lo-fi',
    emoji: '😄',
    backgroundLabel: 'Playful Neon Pop',
  },
  patriotic: {
    id: 'patriotic',
    label: 'Patriotic',
    labelHindi: 'देशभक्ति',
    description: 'Saffron, white & emerald atmospheric ribbons with soaring golden sparks.',
    keywords: [
      'desh', 'watan', 'bharat', 'hindustan', 'india', 'tiranga', 'fauj', 'fauji', 'shahid',
      'veerta', 'azadi', 'aazadi', 'jai', 'hind', 'vande', 'mataram', 'देश', 'वतन', 'भारत',
      'हिंदुस्तान', 'तिरंगा', 'फ़ौजी', 'शहीद', 'आज़ादी', 'जय हिंद',
    ],
    gradientColors: ['#2a1406', '#102438', '#092418'],
    fontFamily: 'Hind',
    textColor: '#FFFFFF',
    highlightColor: '#FB923C',
    glowColor: '#22C55E',
    lighting: 'Tricolor horizon ribbons',
    lightingColor: 'rgba(251, 146, 60, 0.30)',
    particleType: 'tricolor',
    animation: 'cinematic-zoom',
    transition: 'zoom-dissolve',
    effectIntensity: 78,
    suggestedMusicVolume: 55,
    musicCategory: 'Motivational',
    emoji: '🇮🇳',
    backgroundLabel: 'Tricolor Dawn Sky',
  },
  nature: {
    id: 'nature',
    label: 'Nature',
    labelHindi: 'प्रकृति / सुकून',
    description: 'Emerald twilight sunbeams, gentle fireflies & airy floating poetry.',
    keywords: [
      'phool', 'hawa', 'paani', 'samundar', 'pahaad', 'pahad', 'junglee', 'badal', 'sitare',
      'aasman', 'suraj', 'dhoop', 'chhaon', 'prakriti', 'nature', 'forest', 'sky', 'moon',
      'flower', 'mountain', 'breeze', 'फूल', 'हवा', 'बादल', 'सितारे', 'आसमान', 'सूरज', 'धूप',
      'छाँव', 'प्रकृति', 'पहाड़',
    ],
    gradientColors: ['#06201a', '#134e4a', '#041210'],
    fontFamily: 'Tiro Devanagari Hindi',
    textColor: '#ECFDF5',
    highlightColor: '#6EE7B7',
    glowColor: '#10B981',
    lighting: 'Emerald sunbeams & fireflies',
    lightingColor: 'rgba(16, 185, 129, 0.30)',
    particleType: 'fireflies',
    animation: 'floating',
    transition: 'crossfade',
    effectIntensity: 70,
    suggestedMusicVolume: 48,
    musicCategory: 'Piano',
    emoji: '🍃',
    backgroundLabel: 'Emerald Firefly Valley',
  },
  suspense: {
    id: 'suspense',
    label: 'Suspense',
    labelHindi: 'रहस्य / सस्पेंस',
    description: 'Moody teal spotlight vignette, drifting fog & typewriter text reveal.',
    keywords: [
      'raaz', 'rahasya', 'saaya', 'saya', 'andhera', 'khatra', 'dar', 'khauf', 'sach',
      'jhoot', 'mystery', 'secret', 'shadow', 'dark', 'suspense', 'thriller', 'horror',
      'राज़', 'रहस्य', 'साया', 'अँधेरा', 'ख़तरा', 'डर', 'ख़ौफ़', 'सच', 'झूठ',
    ],
    gradientColors: ['#070b14', '#102430', '#03050a'],
    fontFamily: 'Noto Sans Devanagari',
    textColor: '#E2E8F0',
    highlightColor: '#2DD4BF',
    glowColor: '#14B8A6',
    lighting: 'Moody fog spotlight',
    lightingColor: 'rgba(20, 184, 166, 0.24)',
    particleType: 'fog',
    animation: 'typewriter',
    transition: 'fade' as SlideTransition,
    effectIntensity: 80,
    suggestedMusicVolume: 46,
    musicCategory: 'Emotional',
    emoji: '🌫️',
    backgroundLabel: 'Shadow Mist Corridor',
  },
  custom: {
    id: 'custom',
    label: 'Custom',
    labelHindi: 'कस्टम',
    description: 'Your personalized colours, Devanagari font, particle effect & animation.',
    keywords: [],
    gradientColors: ['#1b0e2e', '#3b1c63', '#0d0717'],
    fontFamily: 'Noto Sans Devanagari',
    textColor: '#FFFFFF',
    highlightColor: '#F472B6',
    glowColor: '#A78BFA',
    lighting: 'Violet cinema aura',
    lightingColor: 'rgba(167, 139, 250, 0.30)',
    particleType: 'sparks',
    animation: 'glow',
    transition: 'crossfade',
    effectIntensity: 72,
    suggestedMusicVolume: 50,
    musicCategory: 'Emotional',
    emoji: '✨',
    backgroundLabel: 'ReelSuno Violet Studio',
  },
};

export const EMOTION_LIST: EmotionPresetDefinition[] = [
  EMOTION_PRESETS.romantic,
  EMOTION_PRESETS.sad,
  EMOTION_PRESETS.heartbreak,
  EMOTION_PRESETS.memories,
  EMOTION_PRESETS.motivational,
  EMOTION_PRESETS.attitude,
  EMOTION_PRESETS.friendship,
  EMOTION_PRESETS.devotional,
  EMOTION_PRESETS.funny,
  EMOTION_PRESETS.patriotic,
  EMOTION_PRESETS.nature,
  EMOTION_PRESETS.suspense,
  EMOTION_PRESETS.custom,
];

export const TEXT_ANIMATION_OPTIONS: Array<{
  id: TextAnimationStyle;
  label: string;
  labelHindi: string;
  desc: string;
}> = [
  { id: 'word-by-word', label: 'Word-by-Word', labelHindi: 'शब्द-दर-शब्द', desc: 'Reveals words sequentially across the line.' },
  { id: 'line-by-line', label: 'Line-by-Line', labelHindi: 'पंक्ति-दर-पंक्ति', desc: 'Graceful upward line entrance.' },
  { id: 'typewriter', label: 'Typewriter', labelHindi: 'टाइपराइटर', desc: 'Character reveal with gentle cursor glow.' },
  { id: 'fade', label: 'Fade', labelHindi: 'फ़ेड', desc: 'Soft cinematic opacity fade in & out.' },
  { id: 'glow', label: 'Golden/Soft Glow', labelHindi: 'सॉफ्ट ग्लो', desc: 'Luminous breathing halo around Devanagari text.' },
  { id: 'neon', label: 'Neon Pulse', labelHindi: 'निऑन पल्स', desc: 'Vibrant double-layered neon edge glow.' },
  { id: '3d-pop', label: '3D Depth Pop', labelHindi: '3D पॉप', desc: 'Extruded shadow depth with bold entrance.' },
  { id: 'cinematic-zoom', label: 'Cinematic Zoom', labelHindi: 'सिनेमैटिक ज़ूम', desc: 'Slow dramatic scale-in toward viewer.' },
  { id: 'floating', label: 'Floating Text', labelHindi: 'फ़्लोटिंग टेक्स्ट', desc: 'Gentle vertical drift like poetry in air.' },
  { id: 'particle-reveal', label: 'Particle Reveal', labelHindi: 'पार्टिकल रिवील', desc: 'Bright shimmer sweep unveiling each line.' },
  { id: 'beat-sync', label: 'Beat-Sync Pulse', labelHindi: 'बीट-सिंक', desc: 'Subtle rhythmic pulse aligned to detected beats.' },
];

export const PARTICLE_OPTIONS: Array<{ id: ParticleKind; label: string }> = [
  { id: 'rose-petals', label: 'Rose Petals' },
  { id: 'hearts', label: 'Heart Particles' },
  { id: 'rain', label: 'Rain Streaks' },
  { id: 'mist', label: 'Soft Mist' },
  { id: 'broken-glass', label: 'Broken Glass' },
  { id: 'embers', label: 'Slow Embers' },
  { id: 'rays', label: 'Sunrise Rays' },
  { id: 'sparks', label: 'Golden Sparks' },
  { id: 'smoke', label: 'Dark Smoke' },
  { id: 'bokeh', label: 'Warm Bokeh' },
  { id: 'diya-gold', label: 'Diya Golden Glow' },
  { id: 'confetti', label: 'Confetti Sparkles' },
  { id: 'tricolor', label: 'Tricolor Ribbons' },
  { id: 'fireflies', label: 'Fireflies' },
  { id: 'fog', label: 'Moody Fog' },
  { id: 'none', label: 'None (Clean)' },
];

export const HINDI_FONT_OPTIONS: Array<{
  id: HindiSubtitleFont;
  label: string;
  sample: string;
}> = [
  { id: 'Noto Sans Devanagari', label: 'Noto Sans Devanagari', sample: 'दिल की बात' },
  { id: 'Mukta', label: 'Mukta', sample: 'सपनों की उड़ान' },
  { id: 'Hind', label: 'Hind', sample: 'अपनी पहचान' },
  { id: 'Tiro Devanagari Hindi', label: 'Tiro Devanagari Hindi', sample: 'चाँदनी और तुम' },
  { id: 'Kalam', label: 'Kalam (Handwritten)', sample: 'यारों की महफ़िल' },
  { id: 'Rozha One', label: 'Rozha One (Display)', sample: 'खामोश लम्हे' },
];

export function detectEmotionFromText(
  text: string,
  fallbackEmotion: ReelEmotion = 'romantic'
): { emotion: ReelEmotion; confidence: number; matchedKeywords: string[] } {
  const lowered = text.toLowerCase();
  let bestEmotion: ReelEmotion = fallbackEmotion;
  let bestScore = 0;
  let bestMatches: string[] = [];

  for (const preset of EMOTION_LIST) {
    if (preset.id === 'custom') continue;
    const matches: string[] = [];
    for (const kw of preset.keywords) {
      if (lowered.includes(kw.toLowerCase())) {
        matches.push(kw);
      }
    }
    if (matches.length > bestScore) {
      bestScore = matches.length;
      bestEmotion = preset.id;
      bestMatches = matches.slice(0, 4);
    }
  }

  const confidence = bestScore === 0 ? 0.35 : Math.min(0.96, 0.52 + bestScore * 0.14);
  return { emotion: bestEmotion, confidence, matchedKeywords: bestMatches };
}

export function splitShayariLines(text: string): string[] {
  return text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function buildRuleBasedScenePlan(params: {
  shayariText: string;
  durationSec: VideoDuration;
  overrideEmotion?: ReelEmotion;
  useAutoPerLine?: boolean;
  preferences?: CreativePreferencesState;
  beatTimes?: number[];
  pauses?: Array<{ startSec: number; endSec: number }>;
  speechSegments?: Array<{ startSec: number; endSec: number }>;
}): ScenePlanItem[] {
  const lines = splitShayariLines(params.shayariText);
  if (lines.length === 0) return [];

  const overall = detectEmotionFromText(params.shayariText, params.overrideEmotion || 'romantic');
  const prefs = params.preferences;

  const usableStart = 0.4;
  const usableEnd = Math.max(usableStart + 2, params.durationSec - 0.6);
  const totalSpan = usableEnd - usableStart;
  const defaultPerLine = totalSpan / lines.length;

  return lines.map((line, idx) => {
    const lineDetection = params.useAutoPerLine
      ? detectEmotionFromText(line, params.overrideEmotion || overall.emotion)
      : { emotion: params.overrideEmotion || overall.emotion, confidence: overall.confidence, matchedKeywords: overall.matchedKeywords };

    const preset = EMOTION_PRESETS[lineDetection.emotion] || EMOTION_PRESETS.romantic;
    const savedEmotionOverride = prefs?.emotionEffects?.[lineDetection.emotion];

    // Calculate duration using speech segments when uploaded voice is synced, otherwise equal share
    let dur = defaultPerLine;
    if (params.speechSegments && params.speechSegments.length >= lines.length) {
      const seg = params.speechSegments[idx];
      dur = Math.max(1.2, seg.endSec - seg.startSec);
    }

    const matchedText =
      lineDetection.matchedKeywords.length > 0
        ? `Matched keywords: ${lineDetection.matchedKeywords.join(', ')}.`
        : `Selected using ${params.overrideEmotion ? 'your chosen mood' : 'overall Shayari tone'}.`;

    const prefNote = prefs?.learningEnabled
      ? ` Applied your preferred font/music defaults (${prefs.preferredMusicVolume}% music).`
      : '';

    const chosenTransition: SlideTransition =
      (preset.transition as string) === 'fade' ? 'crossfade' : preset.transition;

    return {
      id: `scene-${idx + 1}`,
      lineIndex: idx,
      text: line,
      emotion: lineDetection.emotion,
      confidence: lineDetection.confidence,
      reason: `${preset.label} (${preset.labelHindi}): ${matchedText} Paired with ${preset.lighting.toLowerCase()} and ${preset.particleType.replace('-', ' ')} effect.${prefNote}`,
      backgroundLabel: preset.backgroundLabel,
      gradientColors: preset.gradientColors,
      fontFamily: prefs?.learningEnabled ? prefs.preferredFont : preset.fontFamily,
      textColor: prefs?.learningEnabled && prefs.preferredTextColor !== '#FFFFFF' ? prefs.preferredTextColor : preset.textColor,
      highlightColor: prefs?.learningEnabled ? prefs.preferredHighlightColor : preset.highlightColor,
      glowColor: prefs?.learningEnabled ? prefs.preferredGlowColor : preset.glowColor,
      animation:
        params.beatTimes && params.beatTimes.length > 4 && idx % 2 === 1 && !prefs?.learningEnabled
          ? 'beat-sync'
          : prefs?.learningEnabled
            ? prefs.preferredAnimation
            : preset.animation,
      particleType: savedEmotionOverride?.particleType || preset.particleType,
      lighting: preset.lighting,
      lightingColor: preset.lightingColor,
      effectIntensity: savedEmotionOverride?.intensity ?? (prefs?.learningEnabled ? prefs.preferredEffectIntensity : preset.effectIntensity),
      transition: prefs?.learningEnabled ? prefs.preferredTransition : chosenTransition,
      durationSec: Number(dur.toFixed(2)),
      suggestedMusicVolume: prefs?.learningEnabled ? prefs.preferredMusicVolume : preset.suggestedMusicVolume,
      emoji: prefs?.preferredUseEmojis === false ? '' : preset.emoji,
    };
  });
}

export function scenePlanToSubtitleCues(
  scenes: ScenePlanItem[],
  durationSec: VideoDuration,
  highlightHint = '',
  speechSegments?: Array<{ startSec: number; endSec: number }>
): SubtitleCue[] {
  if (scenes.length === 0) return [];

  if (speechSegments && speechSegments.length >= scenes.length) {
    return scenes.map((scene, idx) => {
      const seg = speechSegments[idx];
      const start = Math.max(0.1, Number(seg.startSec.toFixed(2)));
      const end = Math.min(durationSec - 0.15, Math.max(start + 0.8, Number(seg.endSec.toFixed(2))));
      return {
        id: `cue-${idx + 1}`,
        text: scene.emoji ? `${scene.text} ${scene.emoji}` : scene.text,
        startTime: start,
        endTime: end,
        highlightWords: highlightHint,
        emotion: scene.emotion,
        animation: scene.animation,
        effectIntensity: scene.effectIntensity,
        particleType: scene.particleType,
        lightingColor: scene.lightingColor,
        textColor: scene.textColor,
        fontFamily: scene.fontFamily,
        reason: scene.reason,
        emoji: scene.emoji,
      };
    });
  }

  const usableStart = 0.4;
  const usableEnd = Math.max(usableStart + 2, durationSec - 0.6);
  const perCue = (usableEnd - usableStart) / scenes.length;

  return scenes.map((scene, idx) => {
    const start = Number((usableStart + idx * perCue).toFixed(2));
    const end = Number((start + perCue - 0.12).toFixed(2));
    return {
      id: `cue-${idx + 1}`,
      text: scene.emoji ? `${scene.text} ${scene.emoji}` : scene.text,
      startTime: start,
      endTime: Math.max(start + 0.8, end),
      highlightWords: highlightHint,
      emotion: scene.emotion,
      animation: scene.animation,
      effectIntensity: scene.effectIntensity,
      particleType: scene.particleType,
      lightingColor: scene.lightingColor,
      textColor: scene.textColor,
      fontFamily: scene.fontFamily,
      reason: scene.reason,
      emoji: scene.emoji,
    };
  });
}
