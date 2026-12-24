import type {
  BuiltInTemplateId,
  CreativePreferencesState,
  HindiSubtitleFont,
  MusicCategory,
  ParticleKind,
  ReelEmotion,
  ReelTemplateId,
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
  musicCategory: MusicCategory;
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
      'चाँदनी', 'मुस्कान', 'आँखें', 'ख़्वाब', 'जान', 'साँस', 'दुआ', 'तुम', 'तेरी', 'इबादत',
    ],
    gradientColors: ['#3b0d30', '#7e1d4a', '#1d0a1f'],
    fontFamily: 'Tiro Devanagari Hindi',
    textColor: '#FFF8F1',
    highlightColor: '#FDE68A',
    glowColor: '#F472B6',
    lighting: 'Soft rose & golden glow',
    lightingColor: 'rgba(244, 114, 182, 0.34)',
    particleType: 'rose-petals',
    animation: 'glow-breathing',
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
      'aansu', 'ansoo', 'barish', 'baarishein', 'tanha', 'tanhai', 'udaas', 'udas', 'gham',
      'dard', 'raat', 'akela', 'soona', 'rona', 'roya', 'sad', 'cry', 'rain', 'alone',
      'lonely', 'miss', 'tear', 'आँसू', 'आंसू', 'बारिश', 'तन्हा', 'तन्हाई', 'उदास', 'ग़म',
      'दर्द', 'अकेला', 'सूना', 'पन्ने', 'रोया', 'सिसकी',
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
      'betray', 'goodbye', 'hurt', 'बेवफ़ा', 'धोखा', 'टूटा', 'टूटे', 'जुदा', 'जुदाई', 'बिछड़',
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
    animation: 'blur-reveal',
    transition: 'zoom-dissolve',
    effectIntensity: 84,
    suggestedMusicVolume: 45,
    musicCategory: 'Sad',
    emoji: '💔',
    backgroundLabel: 'Crimson Shattered Glass',
  },
  anger: {
    id: 'anger',
    label: 'Anger',
    labelHindi: 'ग़ुस्सा / आग',
    description: 'Intense crimson embers, rising dark smoke & punchy high-contrast reveals.',
    keywords: [
      'gussa', 'nafrat', 'aag', 'jwala', 'badla', 'dushmani', 'krodh', 'jala', 'barbaad',
      'anger', 'rage', 'fury', 'hate', 'burn', 'revenge', 'ग़ुस्सा', 'गुस्सा', 'नफ़रत',
      'आग', 'ज्वाला', 'बदला', 'क्रोध', 'जला', 'शोलों', 'चिंगारी', 'तबाह',
    ],
    gradientColors: ['#1a0404', '#5c0b0b', '#090202'],
    fontFamily: 'Hind',
    textColor: '#FFF1F2',
    highlightColor: '#FB923C',
    glowColor: '#EF4444',
    lighting: 'Fierce ember crimson glow',
    lightingColor: 'rgba(239, 68, 68, 0.36)',
    particleType: 'embers',
    animation: '3d-pop',
    transition: 'soft-flash',
    effectIntensity: 88,
    suggestedMusicVolume: 60,
    musicCategory: 'Attitude',
    emoji: '🔥',
    backgroundLabel: 'Volcanic Ember Storm',
  },
  attitude: {
    id: 'attitude',
    label: 'Attitude',
    labelHindi: 'अंदाज़ / एटीट्यूड',
    description: 'Obsidian gold & crimson spotlight, smoke, sparks & bold punch transitions.',
    keywords: [
      'attitude', 'shor', 'naam', 'pehchan', 'aukaat', 'raja', 'baap', 'sher', 'khalnayak',
      'usool', 'guroor', 'tevar', 'dushman', 'jalo', 'swag', 'king', 'boss', 'haters',
      'respect', 'legend', 'अंदाज़', 'शोर', 'नाम', 'पहचान', 'औकात', 'राजा', 'शेर',
      'उसूल', 'ग़ुरूर', 'तेवर', 'दुश्मन', 'दम', 'बादशाह',
    ],
    gradientColors: ['#09090b', '#3b070e', '#050507'],
    fontFamily: 'Hind',
    textColor: '#FFFFFF',
    highlightColor: '#F59E0B',
    glowColor: '#E11D48',
    lighting: 'High-contrast crimson & gold flash',
    lightingColor: 'rgba(239, 68, 68, 0.32)',
    particleType: 'smoke',
    animation: '3d-pop',
    transition: 'soft-flash',
    effectIntensity: 88,
    suggestedMusicVolume: 62,
    musicCategory: 'Attitude',
    emoji: '👑',
    backgroundLabel: 'Obsidian Ember Smoke',
  },
  hope: {
    id: 'hope',
    label: 'Hope',
    labelHindi: 'उम्मीद / रोशनी',
    description: 'Soft dawn amber rays, gentle floating dust motes & luminous shine text.',
    keywords: [
      'umeed', 'ummeed', 'aas', 'aasha', 'kiran', 'savera', 'subah', 'roshni', 'ujala',
      'naya', 'kal', 'bharosa', 'hope', 'light', 'dawn', 'believe', 'उम्मीद', 'आस',
      'आशा', 'किरण', 'सवेरा', 'सुबह', 'रोशनी', 'उजाला', 'भरोसा', 'मुस्कुराहट',
    ],
    gradientColors: ['#18120a', '#4d3616', '#0e0b07'],
    fontFamily: 'Tiro Devanagari Hindi',
    textColor: '#FFFBEB',
    highlightColor: '#FDE68A',
    glowColor: '#F59E0B',
    lighting: 'Warm dawn sunbeam glow',
    lightingColor: 'rgba(251, 191, 36, 0.32)',
    particleType: 'lens-flare',
    animation: 'light-sweep',
    transition: 'crossfade',
    effectIntensity: 74,
    suggestedMusicVolume: 50,
    musicCategory: 'Ambient',
    emoji: '🌅',
    backgroundLabel: 'Golden Dawn Horizon',
  },
  motivation: {
    id: 'motivation',
    label: 'Motivation',
    labelHindi: 'हौसला / प्रेरणा',
    description: 'Golden sunrise rays, energy sparks, bold Devanagari typography & dynamic zoom.',
    keywords: [
      'mehnat', 'hausla', 'udaan', 'manzil', 'jeet', 'sapna', 'sapne', 'koshish', 'zidd',
      'himmat', 'junoon', 'raah', 'safar', 'taqdeer', 'success', 'dream', 'rise', 'win',
      'power', 'grind', 'hustle', 'मेहनत', 'हौसला', 'उड़ान', 'मंज़िल', 'जीत', 'सपना',
      'सपने', 'कोशिश', 'ज़िद', 'हिम्मत', 'जुनून', 'राह', 'तक़दीर',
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
    effectIntensity: 84,
    suggestedMusicVolume: 58,
    musicCategory: 'Motivational',
    emoji: '⚡',
    backgroundLabel: 'Golden Sunrise Horizon',
  },
  motivational: {
    id: 'motivational',
    label: 'Motivation',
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
  peace: {
    id: 'peace',
    label: 'Peace',
    labelHindi: 'सुकून / शांति',
    description: 'Calm teal & moonlight haze, fireflies & unhurried breathing poetry motion.',
    keywords: [
      'sukoon', 'shanti', 'aarambh', 'thanda', 'shaant', 'neend', 'khamoshi', 'saans',
      'hawa', 'samundar', 'kinara', 'peace', 'calm', 'serene', 'breathe', 'quiet',
      'सुकून', 'शांति', 'शांत', 'खामोशी', 'साँस', 'चैन', 'ठहराव', 'किनारा',
    ],
    gradientColors: ['#081a1c', '#123e42', '#050e10'],
    fontFamily: 'Tiro Devanagari Hindi',
    textColor: '#ECFDF5',
    highlightColor: '#A7F3D0',
    glowColor: '#2DD4BF',
    lighting: 'Serene moonlit mist',
    lightingColor: 'rgba(45, 212, 191, 0.24)',
    particleType: 'dust',
    animation: 'floating',
    transition: 'crossfade',
    effectIntensity: 64,
    suggestedMusicVolume: 40,
    musicCategory: 'Ambient',
    emoji: '🕊️',
    backgroundLabel: 'Tranquil Moonlit Mist',
  },
  nostalgia: {
    id: 'nostalgia',
    label: 'Nostalgia',
    labelHindi: 'पुरानी यादें',
    description: 'Warm sepia bokeh, floating dust particles & blur-to-sharp memory reveals.',
    keywords: [
      'yaad', 'yaadein', 'purani', 'lamhe', 'lamha', 'bachpan', 'guzra', 'guzri', 'diary',
      'tasveer', 'chitthi', 'kal', 'beeta', 'pal', 'purana', 'nostalgia', 'memories',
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
    animation: 'blur-reveal',
    transition: 'crossfade',
    effectIntensity: 68,
    suggestedMusicVolume: 44,
    musicCategory: 'Piano',
    emoji: '🕰️',
    backgroundLabel: 'Nostalgic Sepia Bokeh',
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
  spiritual: {
    id: 'spiritual',
    label: 'Spiritual',
    labelHindi: 'आध्यात्मिक / रूहानी',
    description: 'Sacred amber diya glow, rising warm light motes & tranquil text shine.',
    keywords: [
      'rooh', 'ishwar', 'bhagwan', 'mahadev', 'krishna', 'ram', 'rab', 'khuda', 'allah',
      'mandir', 'puja', 'aarti', 'diya', 'bhakti', 'shraddha', 'prarthana', 'dua',
      'spiritual', 'soul', 'divine', 'temple', 'prayer', 'रूह', 'ईश्वर', 'भगवान',
      'महादेव', 'कृष्ण', 'राम', 'रब', 'ख़ुदा', 'दीप', 'भक्ति', 'प्रार्थना', 'आत्मा',
    ],
    gradientColors: ['#1c0f04', '#5c2d08', '#0d0703'],
    fontFamily: 'Tiro Devanagari Hindi',
    textColor: '#FEF9C3',
    highlightColor: '#FDE047',
    glowColor: '#F59E0B',
    lighting: 'Sacred golden diya aura',
    lightingColor: 'rgba(250, 204, 21, 0.34)',
    particleType: 'diya-gold',
    animation: 'text-shine',
    transition: 'crossfade',
    effectIntensity: 76,
    suggestedMusicVolume: 44,
    musicCategory: 'Devotional',
    emoji: '🪔',
    backgroundLabel: 'Sacred Diya Sanctuary',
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
    musicCategory: 'Devotional',
    emoji: '🪔',
    backgroundLabel: 'Sacred Diya Riverfront',
  },
  mixed: {
    id: 'mixed',
    label: 'Mixed',
    labelHindi: 'मिश्रित / ज़िंदगी',
    description: 'Balanced charcoal & saffron cinema blend shifting dynamically per line.',
    keywords: [
      'zindagi', 'waqt', 'kismat', 'safar', 'kahani', 'pal', 'duniya', 'insaan',
      'ज़िंदगी', 'वक्त', 'किस्मत', 'सफ़र', 'कहानी', 'दुनिया', 'एहसास',
    ],
    gradientColors: ['#141418', '#332417', '#0b0b0e'],
    fontFamily: 'Noto Sans Devanagari',
    textColor: '#FFFBEB',
    highlightColor: '#FBBF24',
    glowColor: '#F59E0B',
    lighting: 'Adaptive saffron studio glow',
    lightingColor: 'rgba(245, 158, 11, 0.28)',
    particleType: 'sparks',
    animation: 'word-by-word',
    transition: 'crossfade',
    effectIntensity: 74,
    suggestedMusicVolume: 50,
    musicCategory: 'Cinematic',
    emoji: '🎭',
    backgroundLabel: 'Adaptive Charcoal Cinema',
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
    musicCategory: 'Cinematic',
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
    musicCategory: 'Ambient',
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
    transition: 'crossfade',
    effectIntensity: 80,
    suggestedMusicVolume: 46,
    musicCategory: 'Cinematic',
    emoji: '🌫️',
    backgroundLabel: 'Shadow Mist Corridor',
  },
  custom: {
    id: 'custom',
    label: 'Custom',
    labelHindi: 'कस्टम',
    description: 'Your personalized colours, Devanagari font, particle effect & animation.',
    keywords: [],
    gradientColors: ['#1b140d', '#3d2814', '#0e0b09'],
    fontFamily: 'Noto Sans Devanagari',
    textColor: '#FFFFFF',
    highlightColor: '#FBBF24',
    glowColor: '#F59E0B',
    lighting: 'Charcoal gold studio aura',
    lightingColor: 'rgba(245, 158, 11, 0.30)',
    particleType: 'sparks',
    animation: 'glow',
    transition: 'crossfade',
    effectIntensity: 72,
    suggestedMusicVolume: 50,
    musicCategory: 'Emotional',
    emoji: '✨',
    backgroundLabel: 'ReelSuno Gold Studio',
  },
};

// The 11 primary emotions + rich thematic presets
export const EMOTION_LIST: EmotionPresetDefinition[] = [
  EMOTION_PRESETS.romantic,
  EMOTION_PRESETS.sad,
  EMOTION_PRESETS.heartbreak,
  EMOTION_PRESETS.anger,
  EMOTION_PRESETS.attitude,
  EMOTION_PRESETS.hope,
  EMOTION_PRESETS.motivation,
  EMOTION_PRESETS.peace,
  EMOTION_PRESETS.nostalgia,
  EMOTION_PRESETS.spiritual,
  EMOTION_PRESETS.mixed,
  EMOTION_PRESETS.friendship,
  EMOTION_PRESETS.nature,
  EMOTION_PRESETS.patriotic,
  EMOTION_PRESETS.suspense,
  EMOTION_PRESETS.funny,
  EMOTION_PRESETS.custom,
];

export const TEXT_ANIMATION_OPTIONS: Array<{
  id: TextAnimationStyle;
  label: string;
  labelHindi: string;
  desc: string;
}> = [
  { id: 'glow-breathing', label: 'Golden Glow Breathing', labelHindi: 'सॉफ्ट ग्लो ब्रीदिंग', desc: 'Luminous breathing halo with warm golden radiance.' },
  { id: 'light-sweep', label: 'Moving Light Sweep', labelHindi: 'मूविंग लाइट स्वीप', desc: 'Cinematic specular light band sweeping across text.' },
  { id: 'text-shine', label: 'Text Shine & Reflection', labelHindi: 'टेक्स्ट शाइन और रिफ़्लेक्शन', desc: 'Metallic shimmer with subtle mirrored glass reflection.' },
  { id: 'blur-reveal', label: 'Cinematic Blur Reveal', labelHindi: 'सिनेमैटिक ब्लर रिवील', desc: 'Pulls text cleanly from dreamy blur into sharp focus.' },
  { id: 'word-by-word', label: 'Word-by-Word Reveal', labelHindi: 'शब्द-दर-शब्द', desc: 'Reveals words rhythmically across the Shayari line.' },
  { id: 'letter-by-letter', label: 'Letter-by-Letter (Matra Safe)', labelHindi: 'अक्षर-दर-अक्षर', desc: 'Grapheme-cluster reveal that preserves Hindi matras.' },
  { id: 'typewriter', label: 'Typewriter Ink', labelHindi: 'टाइपराइटर', desc: 'Classic poetic ink reveal with subtle glowing cursor.' },
  { id: '3d-pop', label: '3D Depth & Shadow', labelHindi: '3D डेप्थ पॉप', desc: 'Extruded depth layers with bold dramatic entrance.' },
  { id: 'neon', label: 'Neon Pulse Glow', labelHindi: 'निऑन ग्लो', desc: 'Vibrant double-layered neon edge glow.' },
  { id: 'glow', label: 'Golden Glow', labelHindi: 'गोल्डन ग्लो', desc: 'Warm luminous gold aura around Devanagari text.' },
  { id: 'cinematic-zoom', label: 'Cinematic Zoom', labelHindi: 'सिनेमैटिक ज़ूम', desc: 'Slow dramatic scale-in toward viewer.' },
  { id: 'floating', label: 'Floating Poetry', labelHindi: 'फ़्लोटिंग टेक्स्ट', desc: 'Gentle vertical drift like poetry in air.' },
  { id: 'particle-reveal', label: 'Spark Particle Reveal', labelHindi: 'पार्टिकल रिवील', desc: 'Bright shimmer & spark trail unveiling each line.' },
  { id: 'beat-sync', label: 'Beat-Sync Pulse', labelHindi: 'बीट-सिंक', desc: 'Restrained pulse aligned to strong music beats.' },
  { id: 'line-by-line', label: 'Line-by-Line', labelHindi: 'पंक्ति-दर-पंक्ति', desc: 'Graceful upward line entrance.' },
  { id: 'fade', label: 'Pure Soft Fade', labelHindi: 'सॉफ़्ट फ़ेड', desc: 'Calm cinematic opacity fade in & out.' },
];

export const PARTICLE_OPTIONS: Array<{ id: ParticleKind; label: string }> = [
  { id: 'rose-petals', label: 'Rose Petals' },
  { id: 'hearts', label: 'Heart Particles' },
  { id: 'rain', label: 'Rain Streaks' },
  { id: 'mist', label: 'Soft Mist' },
  { id: 'broken-glass', label: 'Broken Glass' },
  { id: 'embers', label: 'Slow Embers' },
  { id: 'rays', label: 'Light Rays' },
  { id: 'lens-flare', label: 'Lens Flare & Rays' },
  { id: 'sparks', label: 'Spark Particles' },
  { id: 'smoke', label: 'Dark Smoke' },
  { id: 'dust', label: 'Smoke & Dust Motes' },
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

export interface BuiltInTemplateDefinition {
  id: BuiltInTemplateId;
  name: string;
  nameHindi: string;
  tagline: string;
  emotion: ReelEmotion;
  gradientColors: [string, string, string];
  backdropUrl?: string;
  fontFamily: HindiSubtitleFont;
  textColor: string;
  highlightColor: string;
  glowColor: string;
  lighting: string;
  lightingColor: string;
  animation: TextAnimationStyle;
  particleType: ParticleKind;
  transition: SlideTransition;
  effectIntensity: number;
  musicCategory: MusicCategory;
  previewSample: string;
}

export const REEL_TEMPLATES: BuiltInTemplateDefinition[] = [
  {
    id: 'romantic-rose',
    name: 'Romantic Rose',
    nameHindi: 'रोमांटिक रोज़',
    tagline: 'Soft rose petals, velvet crimson & golden glow',
    emotion: 'romantic',
    gradientColors: ['#340c25', '#741b47', '#170713'],
    fontFamily: 'Tiro Devanagari Hindi',
    textColor: '#FFF7F2',
    highlightColor: '#FDE68A',
    glowColor: '#FB7185',
    lighting: 'Warm rose twilight aura',
    lightingColor: 'rgba(244, 114, 182, 0.34)',
    animation: 'glow-breathing',
    particleType: 'rose-petals',
    transition: 'crossfade',
    effectIntensity: 80,
    musicCategory: 'Romantic',
    previewSample: 'चाँदनी और तुम',
  },
  {
    id: 'deep-love',
    name: 'Deep Love',
    nameHindi: 'गहरा इश्क़',
    tagline: 'Wine velvet hearts & sweeping golden shimmer',
    emotion: 'romantic',
    gradientColors: ['#2a0818', '#5e1234', '#12040b'],
    fontFamily: 'Rozha One',
    textColor: '#FFF1F2',
    highlightColor: '#FBBF24',
    glowColor: '#F43F5E',
    lighting: 'Intimate candlelight halo',
    lightingColor: 'rgba(244, 63, 94, 0.32)',
    animation: 'light-sweep',
    particleType: 'hearts',
    transition: 'zoom-dissolve',
    effectIntensity: 82,
    musicCategory: 'Romantic',
    previewSample: 'रूह तक मोहब्बत',
  },
  {
    id: 'rainy-memories',
    name: 'Rainy Memories',
    nameHindi: 'बारिश और यादें',
    tagline: 'Raindrops, window mist & cool midnight blue',
    emotion: 'sad',
    gradientColors: ['#0b1628', '#1b3556', '#070c16'],
    backdropUrl: '/src/assets/images/shayari_monsoon_window_1798011268609.jpg',
    fontFamily: 'Noto Sans Devanagari',
    textColor: '#E2E8F0',
    highlightColor: '#93C5FD',
    glowColor: '#60A5FA',
    lighting: 'Midnight rain sheen',
    lightingColor: 'rgba(59, 130, 246, 0.30)',
    animation: 'blur-reveal',
    particleType: 'rain',
    transition: 'crossfade',
    effectIntensity: 78,
    musicCategory: 'Sad',
    previewSample: 'बारिश की बूँदें',
  },
  {
    id: 'broken-heart',
    name: 'Broken Heart',
    nameHindi: 'टूटा दिल',
    tagline: 'Crimson shadows & shattered glass reflections',
    emotion: 'heartbreak',
    gradientColors: ['#1b0509', '#520c1a', '#090305'],
    fontFamily: 'Rozha One',
    textColor: '#FEE2E2',
    highlightColor: '#FB7185',
    glowColor: '#EF4444',
    lighting: 'Shattered crimson contrast',
    lightingColor: 'rgba(225, 29, 72, 0.36)',
    animation: 'particle-reveal',
    particleType: 'broken-glass',
    transition: 'zoom-dissolve',
    effectIntensity: 86,
    musicCategory: 'Sad',
    previewSample: 'अधूरे ख़्वाब',
  },
  {
    id: 'alone-night',
    name: 'Alone Night',
    nameHindi: 'तन्हा रात',
    tagline: 'Solitary midnight window glow & drifting mist',
    emotion: 'sad',
    gradientColors: ['#060b16', '#13203b', '#03060c'],
    fontFamily: 'Tiro Devanagari Hindi',
    textColor: '#CBD5E1',
    highlightColor: '#FDE68A',
    glowColor: '#64748B',
    lighting: 'Dim streetlamp vignette',
    lightingColor: 'rgba(100, 116, 139, 0.28)',
    animation: 'fade',
    particleType: 'mist',
    transition: 'crossfade',
    effectIntensity: 70,
    musicCategory: 'Emotional',
    previewSample: 'तन्हाई के पल',
  },
  {
    id: 'royal-golden',
    name: 'Royal Golden',
    nameHindi: 'सुनहरा शाही',
    tagline: 'Charcoal velvet, royal arch & metallic gold shine',
    emotion: 'spiritual',
    gradientColors: ['#191208', '#4d3310', '#0c0904'],
    backdropUrl: '/src/assets/images/shayari_golden_ghat_1798011267384.jpg',
    fontFamily: 'Tiro Devanagari Hindi',
    textColor: '#FEF9C3',
    highlightColor: '#FACC15',
    glowColor: '#F59E0B',
    lighting: 'Imperial gold halo',
    lightingColor: 'rgba(250, 204, 21, 0.34)',
    animation: 'text-shine',
    particleType: 'diya-gold',
    transition: 'crossfade',
    effectIntensity: 78,
    musicCategory: 'Royal',
    previewSample: 'सुनहरी शाम',
  },
  {
    id: 'dark-attitude',
    name: 'Dark Attitude',
    nameHindi: 'डार्क एटीट्यूड',
    tagline: 'Obsidian smoke, embers & bold 3D depth punch',
    emotion: 'attitude',
    gradientColors: ['#0a0a0d', '#330b12', '#060608'],
    fontFamily: 'Hind',
    textColor: '#FFFFFF',
    highlightColor: '#F97316',
    glowColor: '#EF4444',
    lighting: 'Obsidian crimson rim light',
    lightingColor: 'rgba(239, 68, 68, 0.32)',
    animation: '3d-pop',
    particleType: 'smoke',
    transition: 'soft-flash',
    effectIntensity: 88,
    musicCategory: 'Attitude',
    previewSample: 'अपनी पहचान',
  },
  {
    id: 'neon-attitude',
    name: 'Neon Attitude',
    nameHindi: 'निऑन एटीट्यूड',
    tagline: 'Electric laser horizon & high-energy neon pulse',
    emotion: 'attitude',
    gradientColors: ['#070914', '#1d1035', '#05060b'],
    fontFamily: 'Mukta',
    textColor: '#F8FAFC',
    highlightColor: '#F59E0B',
    glowColor: '#22D3EE',
    lighting: 'Cyan-amber laser grid',
    lightingColor: 'rgba(34, 211, 238, 0.32)',
    animation: 'neon',
    particleType: 'sparks',
    transition: 'soft-flash',
    effectIntensity: 90,
    musicCategory: 'Attitude',
    previewSample: 'तेवर हमारे',
  },
  {
    id: 'cinematic-motivation',
    name: 'Cinematic Motivation',
    nameHindi: 'सिनेमैटिक मोटिवेशन',
    tagline: 'Sunrise rays, warm lens flare & soaring zoom',
    emotion: 'motivation',
    gradientColors: ['#1e1106', '#6b360e', '#100904'],
    fontFamily: 'Mukta',
    textColor: '#FFFBEB',
    highlightColor: '#FBBF24',
    glowColor: '#F97316',
    lighting: 'Golden sunrise rays',
    lightingColor: 'rgba(245, 158, 11, 0.36)',
    animation: 'cinematic-zoom',
    particleType: 'rays',
    transition: 'zoom-dissolve',
    effectIntensity: 84,
    musicCategory: 'Motivational',
    previewSample: 'नई उड़ान',
  },
  {
    id: 'success-mindset',
    name: 'Success Mindset',
    nameHindi: 'जीत की सोच',
    tagline: 'Stage spotlight beams, gold sparks & beat-sync push',
    emotion: 'motivation',
    gradientColors: ['#14110b', '#3f2c12', '#0a0906'],
    fontFamily: 'Hind',
    textColor: '#FFFFFF',
    highlightColor: '#FDE047',
    glowColor: '#D97706',
    lighting: 'Arena gold spotlight',
    lightingColor: 'rgba(253, 224, 71, 0.30)',
    animation: 'beat-sync',
    particleType: 'lens-flare',
    transition: 'slide-up',
    effectIntensity: 86,
    musicCategory: 'Motivational',
    previewSample: 'मेहनत से जीत',
  },
  {
    id: 'dreamy-sky',
    name: 'Dreamy Sky',
    nameHindi: 'ख़्वाबों का आसमान',
    tagline: 'Twilight clouds, soft horizon glow & floating words',
    emotion: 'hope',
    gradientColors: ['#15122b', '#412b5c', '#0c0b1a'],
    fontFamily: 'Tiro Devanagari Hindi',
    textColor: '#FFF7ED',
    highlightColor: '#FDE68A',
    glowColor: '#F472B6',
    lighting: 'Pastel dusk cloud sheen',
    lightingColor: 'rgba(244, 114, 182, 0.28)',
    animation: 'floating',
    particleType: 'dust',
    transition: 'crossfade',
    effectIntensity: 72,
    musicCategory: 'Ambient',
    previewSample: 'उम्मीदों का आसमान',
  },
  {
    id: 'moonlight',
    name: 'Moonlight',
    nameHindi: 'चाँदनी रात',
    tagline: 'Silver moon orb, starlit reflection & tranquil glow',
    emotion: 'peace',
    gradientColors: ['#0d1022', '#26244b', '#070812'],
    backdropUrl: '/src/assets/images/shayari_starry_desert_1798011266949.jpg',
    fontFamily: 'Tiro Devanagari Hindi',
    textColor: '#FEF3C7',
    highlightColor: '#FDE68A',
    glowColor: '#93C5FD',
    lighting: 'Silver-amber moonbeam',
    lightingColor: 'rgba(147, 197, 253, 0.28)',
    animation: 'glow-breathing',
    particleType: 'bokeh',
    transition: 'crossfade',
    effectIntensity: 72,
    musicCategory: 'Ambient',
    previewSample: 'चाँदनी में सुकून',
  },
  {
    id: 'mountains',
    name: 'Mountains',
    nameHindi: 'पहाड़ और वादियाँ',
    tagline: 'Misty mountain peaks, dawn glow & drifting fireflies',
    emotion: 'peace',
    gradientColors: ['#071e19', '#12463d', '#04100d'],
    fontFamily: 'Kalam',
    textColor: '#ECFDF5',
    highlightColor: '#6EE7B7',
    glowColor: '#10B981',
    lighting: 'Alpine dawn mist',
    lightingColor: 'rgba(16, 185, 129, 0.28)',
    animation: 'floating',
    particleType: 'fireflies',
    transition: 'crossfade',
    effectIntensity: 74,
    musicCategory: 'Ambient',
    previewSample: 'सुकून की हवा',
  },
  {
    id: 'ocean-waves',
    name: 'Ocean Waves',
    nameHindi: 'समंदर की लहरें',
    tagline: 'Deep sapphire tide crests & rhythmic horizon breeze',
    emotion: 'peace',
    gradientColors: ['#041b2d', '#0d415c', '#020d17'],
    fontFamily: 'Noto Sans Devanagari',
    textColor: '#E0F2FE',
    highlightColor: '#7DD3FC',
    glowColor: '#0EA5E9',
    lighting: 'Turquoise sea shimmer',
    lightingColor: 'rgba(14, 165, 233, 0.28)',
    animation: 'word-by-word',
    particleType: 'mist',
    transition: 'crossfade',
    effectIntensity: 72,
    musicCategory: 'Ambient',
    previewSample: 'लहरों सी ख़ामोशी',
  },
  {
    id: 'forest-nature',
    name: 'Forest Nature',
    nameHindi: 'जंगल और धूप',
    tagline: 'Emerald canopy sunbeams & glowing forest fireflies',
    emotion: 'nature',
    gradientColors: ['#061c10', '#124024', '#030d07'],
    fontFamily: 'Tiro Devanagari Hindi',
    textColor: '#ECFDF5',
    highlightColor: '#BEF264',
    glowColor: '#22C55E',
    lighting: 'Emerald canopy shafts',
    lightingColor: 'rgba(34, 197, 94, 0.28)',
    animation: 'blur-reveal',
    particleType: 'fireflies',
    transition: 'crossfade',
    effectIntensity: 74,
    musicCategory: 'Ambient',
    previewSample: 'हवाओं में ताज़गी',
  },
  {
    id: 'royal-rajasthan',
    name: 'Royal Rajasthan',
    nameHindi: 'शाही राजस्थान',
    tagline: 'Marigold palace jharokha arch & warm desert heritage',
    emotion: 'attitude',
    gradientColors: ['#291308', '#6e2d10', '#140804'],
    fontFamily: 'Rozha One',
    textColor: '#FFFBEB',
    highlightColor: '#FBBF24',
    glowColor: '#F97316',
    lighting: 'Saffron palace lantern glow',
    lightingColor: 'rgba(249, 115, 22, 0.34)',
    animation: 'text-shine',
    particleType: 'diya-gold',
    transition: 'zoom-dissolve',
    effectIntensity: 84,
    musicCategory: 'Royal',
    previewSample: 'शाही अंदाज़',
  },
  {
    id: 'desert-sunset',
    name: 'Desert Sunset',
    nameHindi: 'रेगिस्तानी शाम',
    tagline: 'Golden sand dunes, glowing sun & warm blowing dust',
    emotion: 'nostalgia',
    gradientColors: ['#2b1109', '#8a3918', '#140704'],
    fontFamily: 'Tiro Devanagari Hindi',
    textColor: '#FFEDD5',
    highlightColor: '#FDBA74',
    glowColor: '#FB923C',
    lighting: 'Amber dusk flare',
    lightingColor: 'rgba(251, 146, 60, 0.34)',
    animation: 'light-sweep',
    particleType: 'dust',
    transition: 'crossfade',
    effectIntensity: 78,
    musicCategory: 'Cinematic',
    previewSample: 'ढलती शाम का सफ़र',
  },
  {
    id: 'spiritual-peace',
    name: 'Spiritual Peace',
    nameHindi: 'रूहानी सुकून',
    tagline: 'Sacred aura mandala, calm light rays & serene text',
    emotion: 'spiritual',
    gradientColors: ['#14101a', '#382a1e', '#0a080d'],
    fontFamily: 'Tiro Devanagari Hindi',
    textColor: '#FEF9C3',
    highlightColor: '#FDE68A',
    glowColor: '#F59E0B',
    lighting: 'Tranquil saffron aura',
    lightingColor: 'rgba(251, 191, 36, 0.28)',
    animation: 'glow-breathing',
    particleType: 'lens-flare',
    transition: 'crossfade',
    effectIntensity: 70,
    musicCategory: 'Devotional',
    previewSample: 'रूह का सुकून',
  },
  {
    id: 'devotional',
    name: 'Devotional',
    nameHindi: 'भक्ति भाव',
    tagline: 'Temple diya flames, warm gold incense & sacred shimmer',
    emotion: 'devotional',
    gradientColors: ['#211004', '#6b3209', '#0e0702'],
    backdropUrl: '/src/assets/images/shayari_golden_ghat_1798011267384.jpg',
    fontFamily: 'Tiro Devanagari Hindi',
    textColor: '#FEF9C3',
    highlightColor: '#FACC15',
    glowColor: '#F59E0B',
    lighting: 'Temple diya radiance',
    lightingColor: 'rgba(250, 204, 21, 0.36)',
    animation: 'line-by-line',
    particleType: 'diya-gold',
    transition: 'crossfade',
    effectIntensity: 78,
    musicCategory: 'Devotional',
    previewSample: 'ईश्वर की दुआ',
  },
  {
    id: 'friendship',
    name: 'Friendship',
    nameHindi: 'दोस्ती और यारी',
    tagline: 'Warm evening chai bokeh & handwritten Kalam charm',
    emotion: 'friendship',
    gradientColors: ['#1f1308', '#543115', '#120b05'],
    fontFamily: 'Kalam',
    textColor: '#FEF3C7',
    highlightColor: '#FDBA74',
    glowColor: '#FB923C',
    lighting: 'Warm amber memories',
    lightingColor: 'rgba(251, 146, 60, 0.30)',
    animation: 'word-by-word',
    particleType: 'bokeh',
    transition: 'slide-up',
    effectIntensity: 72,
    musicCategory: 'Piano',
    previewSample: 'यारों की महफ़िल',
  },
  {
    id: 'memories',
    name: 'Memories',
    nameHindi: 'बीते लम्हे',
    tagline: 'Vintage diary pages, sepia haze & gentle dust motes',
    emotion: 'memories',
    gradientColors: ['#201624', '#4a3142', '#120d17'],
    backdropUrl: '/src/assets/images/shayari_vintage_diary_1798011267731.jpg',
    fontFamily: 'Tiro Devanagari Hindi',
    textColor: '#FEF3C7',
    highlightColor: '#FCD34D',
    glowColor: '#D97706',
    lighting: 'Sepia memory vignette',
    lightingColor: 'rgba(217, 119, 6, 0.28)',
    animation: 'blur-reveal',
    particleType: 'dust',
    transition: 'crossfade',
    effectIntensity: 70,
    musicCategory: 'Piano',
    previewSample: 'पुरानी यादें',
  },
  {
    id: 'emotional-poetry',
    name: 'Emotional Poetry',
    nameHindi: 'जज़्बाती शायरी',
    tagline: 'Deep charcoal plum, soft lens flare & soulful letter reveal',
    emotion: 'mixed',
    gradientColors: ['#19101d', '#3b1e3b', '#0d0810'],
    fontFamily: 'Tiro Devanagari Hindi',
    textColor: '#FFF8F1',
    highlightColor: '#FBBF24',
    glowColor: '#F472B6',
    lighting: 'Velvet spotlight glow',
    lightingColor: 'rgba(244, 114, 182, 0.28)',
    animation: 'letter-by-letter',
    particleType: 'sparks',
    transition: 'crossfade',
    effectIntensity: 76,
    musicCategory: 'Emotional',
    previewSample: 'दिल के अल्फ़ाज़',
  },
  {
    id: 'minimal-typography',
    name: 'Minimal Typography',
    nameHindi: 'मिनिमल टाइपोग्राफी',
    tagline: 'Clean charcoal paper, gold hairline frame & sharp type',
    emotion: 'peace',
    gradientColors: ['#141418', '#222128', '#0b0b0e'],
    fontFamily: 'Noto Sans Devanagari',
    textColor: '#F5F0E6',
    highlightColor: '#FBBF24',
    glowColor: '#D97706',
    lighting: 'Clean matte editorial',
    lightingColor: 'rgba(245, 158, 11, 0.16)',
    animation: 'typewriter',
    particleType: 'none',
    transition: 'crossfade',
    effectIntensity: 48,
    musicCategory: 'Piano',
    previewSample: 'खामोश लफ़्ज़',
  },
  {
    id: 'luxury-gold',
    name: 'Luxury Gold',
    nameHindi: 'लक्ज़री गोल्ड',
    tagline: 'Jet obsidian velvet, gold filigree & metallic text reflection',
    emotion: 'attitude',
    gradientColors: ['#110e09', '#382a12', '#070604'],
    fontFamily: 'Rozha One',
    textColor: '#FFFBEB',
    highlightColor: '#FACC15',
    glowColor: '#F59E0B',
    lighting: '24K gold sweep beam',
    lightingColor: 'rgba(250, 204, 21, 0.34)',
    animation: 'text-shine',
    particleType: 'sparks',
    transition: 'zoom-dissolve',
    effectIntensity: 84,
    musicCategory: 'Royal',
    previewSample: 'क़ीमती वक़्त',
  },
  {
    id: 'purple-galaxy',
    name: 'Purple Galaxy',
    nameHindi: 'पर्पल गैलेक्सी',
    tagline: 'Cosmic stardust nebula, shooting sparks & dreamy halo',
    emotion: 'hope',
    gradientColors: ['#110924', '#38165c', '#070412'],
    fontFamily: 'Mukta',
    textColor: '#FAF5FF',
    highlightColor: '#FDE68A',
    glowColor: '#C084FC',
    lighting: 'Cosmic nebula aura',
    lightingColor: 'rgba(192, 132, 252, 0.32)',
    animation: 'glow',
    particleType: 'sparks',
    transition: 'zoom-dissolve',
    effectIntensity: 82,
    musicCategory: 'Ambient',
    previewSample: 'सितारों से आगे',
  },
  {
    id: 'neon-city',
    name: 'Neon City',
    nameHindi: 'निऑन सिटी',
    tagline: 'Midnight skyline blocks & wet street saffron-cyan glare',
    emotion: 'suspense',
    gradientColors: ['#0b0e18', '#1f1938', '#07080d'],
    fontFamily: 'Hind',
    textColor: '#F8FAFC',
    highlightColor: '#38BDF8',
    glowColor: '#F97316',
    lighting: 'Urban neon skyline reflection',
    lightingColor: 'rgba(56, 189, 248, 0.28)',
    animation: 'neon',
    particleType: 'bokeh',
    transition: 'slide-up',
    effectIntensity: 80,
    musicCategory: 'Cinematic',
    previewSample: 'शहर की रात',
  },
  {
    id: 'vintage-film',
    name: 'Vintage Film',
    nameHindi: 'विंटेज फ़िल्म',
    tagline: '35mm celluloid sprocket frame, film grain & warm sepia sweep',
    emotion: 'nostalgia',
    gradientColors: ['#1c1610', '#42311f', '#0d0a07'],
    fontFamily: 'Tiro Devanagari Hindi',
    textColor: '#FEF3C7',
    highlightColor: '#F59E0B',
    glowColor: '#D97706',
    lighting: 'Retro 35mm projector flicker',
    lightingColor: 'rgba(217, 119, 6, 0.30)',
    animation: 'typewriter',
    particleType: 'dust',
    transition: 'crossfade',
    effectIntensity: 74,
    musicCategory: 'Lo-fi',
    previewSample: 'पुराना सिनेमा',
  },
  {
    id: 'black-and-white',
    name: 'Black & White',
    nameHindi: 'ब्लैक एंड व्हाइट',
    tagline: 'Silver halide monochrome noir & crisp dramatic light beam',
    emotion: 'sad',
    gradientColors: ['#111114', '#2b2b30', '#070709'],
    fontFamily: 'Rozha One',
    textColor: '#F8FAFC',
    highlightColor: '#E2E8F0',
    glowColor: '#94A3B8',
    lighting: 'Monochrome silver spotlight',
    lightingColor: 'rgba(226, 232, 240, 0.22)',
    animation: 'blur-reveal',
    particleType: 'smoke',
    transition: 'crossfade',
    effectIntensity: 72,
    musicCategory: 'Sad',
    previewSample: 'खामोश साया',
  },
  {
    id: 'slow-motion-cinematic',
    name: 'Slow Motion Cinematic',
    nameHindi: 'स्लो मोशन सिनेमैटिक',
    tagline: 'Anamorphic widescreen bars, lens flare & unhurried zoom',
    emotion: 'mixed',
    gradientColors: ['#0f1219', '#2b1e2e', '#08090d'],
    fontFamily: 'Noto Sans Devanagari',
    textColor: '#FFFBEB',
    highlightColor: '#FBBF24',
    glowColor: '#F59E0B',
    lighting: 'Anamorphic gold lens flare',
    lightingColor: 'rgba(245, 158, 11, 0.28)',
    animation: 'cinematic-zoom',
    particleType: 'lens-flare',
    transition: 'zoom-dissolve',
    effectIntensity: 78,
    musicCategory: 'Cinematic',
    previewSample: 'ठहरे हुए लम्हे',
  },
  {
    id: 'trending-beat',
    name: 'Trending Beat',
    nameHindi: 'ट्रेंडिंग बीट',
    tagline: 'Beat-synced diagonal light sweep & crisp kinetic rhythm',
    emotion: 'motivation',
    gradientColors: ['#161210', '#3d2512', '#0b0a09'],
    fontFamily: 'Mukta',
    textColor: '#FFFFFF',
    highlightColor: '#FBBF24',
    glowColor: '#F97316',
    lighting: 'Beat-synced saffron beam',
    lightingColor: 'rgba(249, 115, 22, 0.34)',
    animation: 'beat-sync',
    particleType: 'sparks',
    transition: 'slide-up',
    effectIntensity: 84,
    musicCategory: 'Lo-fi',
    previewSample: 'दिल की धुन',
  },
];

const LEGACY_TEMPLATE_MAP: Record<string, BuiltInTemplateId> = {
  'romantic-rose-garden': 'romantic-rose',
  'golden-royal': 'royal-golden',
  'dreamy-night': 'moonlight',
  'nature-mountains': 'mountains',
  'minimal-poetry': 'minimal-typography',
  'trending-lyrics': 'trending-beat',
  Romantic: 'romantic-rose',
  Sad: 'rainy-memories',
  Royal: 'royal-golden',
  Cinematic: 'cinematic-motivation',
};

export function resolveTemplateForEmotion(emotion: ReelEmotion): BuiltInTemplateDefinition {
  const map: Record<ReelEmotion, BuiltInTemplateId> = {
    romantic: 'romantic-rose',
    sad: 'rainy-memories',
    heartbreak: 'broken-heart',
    anger: 'dark-attitude',
    attitude: 'neon-attitude',
    hope: 'dreamy-sky',
    motivation: 'cinematic-motivation',
    motivational: 'cinematic-motivation',
    peace: 'moonlight',
    nostalgia: 'vintage-film',
    memories: 'memories',
    spiritual: 'spiritual-peace',
    devotional: 'devotional',
    mixed: 'slow-motion-cinematic',
    friendship: 'friendship',
    funny: 'trending-beat',
    patriotic: 'success-mindset',
    nature: 'forest-nature',
    suspense: 'neon-city',
    custom: 'luxury-gold',
  };
  const targetId = map[emotion] || 'romantic-rose';
  return REEL_TEMPLATES.find((t) => t.id === targetId) || REEL_TEMPLATES[0];
}

export function getBuiltInTemplateById(
  id: ReelTemplateId | undefined,
  fallbackEmotion: ReelEmotion = 'romantic'
): BuiltInTemplateDefinition {
  if (!id || id === 'ai-auto') {
    return resolveTemplateForEmotion(fallbackEmotion);
  }
  const normalized = LEGACY_TEMPLATE_MAP[id] || id;
  return REEL_TEMPLATES.find((t) => t.id === normalized) || resolveTemplateForEmotion(fallbackEmotion);
}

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

// Rotated emotion-friendly animations so consecutive lines never share identical text motion
const LINE_ANIMATION_ROTATION: TextAnimationStyle[] = [
  'glow-breathing',
  'light-sweep',
  'blur-reveal',
  'text-shine',
  'letter-by-letter',
  'cinematic-zoom',
  'floating',
  'word-by-word',
];

const LINE_TRANSITION_ROTATION: SlideTransition[] = [
  'crossfade',
  'zoom-dissolve',
  'slide-up',
  'crossfade',
];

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

  let prevAnimation: TextAnimationStyle | null = null;

  return lines.map((line, idx) => {
    const lineDetection = params.useAutoPerLine
      ? detectEmotionFromText(line, params.overrideEmotion || overall.emotion)
      : { emotion: params.overrideEmotion || overall.emotion, confidence: overall.confidence, matchedKeywords: overall.matchedKeywords };

    const preset = EMOTION_PRESETS[lineDetection.emotion] || EMOTION_PRESETS.romantic;
    const savedEmotionOverride = prefs?.emotionEffects?.[lineDetection.emotion];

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

    // Guarantee distinct animation across consecutive lines
    let lineAnim: TextAnimationStyle =
      idx === 0
        ? prefs?.learningEnabled
          ? prefs.preferredAnimation
          : preset.animation
        : params.beatTimes && params.beatTimes.length > 4 && idx % 3 === 2
          ? 'beat-sync'
          : LINE_ANIMATION_ROTATION[(idx + line.length) % LINE_ANIMATION_ROTATION.length];

    if (prevAnimation && lineAnim === prevAnimation) {
      const curIdx = LINE_ANIMATION_ROTATION.indexOf(lineAnim);
      lineAnim = LINE_ANIMATION_ROTATION[(Math.max(0, curIdx) + 1) % LINE_ANIMATION_ROTATION.length];
    }
    prevAnimation = lineAnim;

    const chosenTransition: SlideTransition =
      idx === 0 && prefs?.learningEnabled
        ? prefs.preferredTransition
        : idx === 0
          ? preset.transition
          : LINE_TRANSITION_ROTATION[idx % LINE_TRANSITION_ROTATION.length];

    return {
      id: `scene-${idx + 1}`,
      lineIndex: idx,
      text: line,
      emotion: lineDetection.emotion,
      confidence: lineDetection.confidence,
      reason: `${preset.label} (${preset.labelHindi}): ${matchedText} Paired with ${preset.lighting.toLowerCase()}, ${lineAnim.replace('-', ' ')} text animation, and ${preset.particleType.replace('-', ' ')} effect.${prefNote}`,
      backgroundLabel: preset.backgroundLabel,
      gradientColors: preset.gradientColors,
      fontFamily: prefs?.learningEnabled ? prefs.preferredFont : preset.fontFamily,
      textColor: prefs?.learningEnabled && prefs.preferredTextColor !== '#FFFFFF' ? prefs.preferredTextColor : preset.textColor,
      highlightColor: prefs?.learningEnabled ? prefs.preferredHighlightColor : preset.highlightColor,
      glowColor: prefs?.learningEnabled ? prefs.preferredGlowColor : preset.glowColor,
      animation: lineAnim,
      particleType: savedEmotionOverride?.particleType || preset.particleType,
      lighting: preset.lighting,
      lightingColor: preset.lightingColor,
      effectIntensity: savedEmotionOverride?.intensity ?? (prefs?.learningEnabled ? prefs.preferredEffectIntensity : preset.effectIntensity),
      transition: chosenTransition,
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
      const nextSegStart =
        idx < scenes.length - 1 ? speechSegments[idx + 1].startSec - 0.12 : durationSec - 0.15;
      const end = Math.min(
        durationSec - 0.12,
        Math.max(start + 0.9, Math.max(seg.endSec + 0.25, nextSegStart))
      );
      return {
        id: `cue-${idx + 1}`,
        text: scene.emoji ? `${scene.text} ${scene.emoji}` : scene.text,
        startTime: start,
        endTime: Number(end.toFixed(2)),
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
