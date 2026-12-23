import type {
  EmotionProfile,
  EmotionProfileId,
  VoiceCharacteristics,
  VoiceFeedbackTag,
  VoiceStyle,
} from '../types/reel';

export const EMOTION_PROFILES: EmotionProfile[] = [
  {
    id: 'deep-sadness',
    baseId: 'deep-sadness',
    name: 'Deep Sadness',
    nameHindi: 'गहरा दर्द / उदासी',
    description: 'Slow, heavy, aching delivery with reflective pauses for soulful loss.',
    intensity: 82,
    speed: 0.86,
    pitchDirection: 'falling-soft',
    pauseTiming: 85,
    vocalEnergy: 32,
    warmth: 58,
    clarity: 84,
    deliveryInstructions:
      'Speak slowly with deep heartfelt sorrow, quiet breath pauses between lines, and restrained trembling warmth.',
    mappedVoiceStyle: 'Sad',
  },
  {
    id: 'heartbreak',
    baseId: 'heartbreak',
    name: 'Heartbreak',
    nameHindi: 'टूटा दिल',
    description: 'Raw emotional vulnerability tailored for breakup and longing Shayari.',
    intensity: 88,
    speed: 0.88,
    pitchDirection: 'falling-soft',
    pauseTiming: 82,
    vocalEnergy: 38,
    warmth: 62,
    clarity: 82,
    deliveryInstructions:
      'Deliver like confessing quiet heartbreak late at night; let key emotional words linger softly.',
    mappedVoiceStyle: 'Sad',
  },
  {
    id: 'romantic',
    baseId: 'romantic',
    name: 'Romantic',
    nameHindi: 'रोमांटिक',
    description: 'Lush, affectionate, velvet warmth ideal for love reels.',
    intensity: 74,
    speed: 0.94,
    pitchDirection: 'steady',
    pauseTiming: 68,
    vocalEnergy: 54,
    warmth: 92,
    clarity: 86,
    deliveryInstructions:
      'Speak with tender affectionate warmth, smooth lyrical pacing, and a gentle smile in the voice.',
    mappedVoiceStyle: 'Romantic',
  },
  {
    id: 'soft-romantic',
    baseId: 'soft-romantic',
    name: 'Soft Romantic',
    nameHindi: 'कोमल रोमांटिक',
    description: 'Delicate, airy intimacy for whispered love notes and night visuals.',
    intensity: 62,
    speed: 0.9,
    pitchDirection: 'falling-soft',
    pauseTiming: 78,
    vocalEnergy: 34,
    warmth: 95,
    clarity: 80,
    deliveryInstructions:
      'Soft close-mic intimate tone, tender airy breathiness, unhurried poetic cadence.',
    mappedVoiceStyle: 'Romantic',
  },
  {
    id: 'emotional-storytelling',
    baseId: 'emotional-storytelling',
    name: 'Emotional Storytelling',
    nameHindi: 'भावुक कहानी वाचन',
    description: 'Expressive rise and fall that carries a heartfelt narrative arc.',
    intensity: 78,
    speed: 0.96,
    pitchDirection: 'rising-emotional',
    pauseTiming: 70,
    vocalEnergy: 64,
    warmth: 84,
    clarity: 90,
    deliveryInstructions:
      'Narrate like a caring storyteller moving smoothly from quiet setup to warm emotional peak.',
    mappedVoiceStyle: 'Emotional',
  },
  {
    id: 'happiness',
    baseId: 'happiness',
    name: 'Happiness',
    nameHindi: 'खुशी / मुस्कान',
    description: 'Bright, buoyant energy full of warmth and lightness.',
    intensity: 72,
    speed: 1.06,
    pitchDirection: 'slightly-higher',
    pauseTiming: 42,
    vocalEnergy: 80,
    warmth: 88,
    clarity: 92,
    deliveryInstructions:
      'Light, genuinely smiling delivery with upbeat natural rhythm and sparkling Hindi clarity.',
    mappedVoiceStyle: 'WarmFriendly',
  },
  {
    id: 'nostalgia',
    baseId: 'nostalgia',
    name: 'Nostalgia',
    nameHindi: 'पुरानी यादें',
    description: 'Bittersweet golden-hour warmth recalling cherished memories.',
    intensity: 68,
    speed: 0.91,
    pitchDirection: 'steady',
    pauseTiming: 76,
    vocalEnergy: 44,
    warmth: 86,
    clarity: 85,
    deliveryInstructions:
      'Wistful, gentle memory-lane tone with fond softness and thoughtful pauses.',
    mappedVoiceStyle: 'SoftStory',
  },
  {
    id: 'attitude',
    baseId: 'attitude',
    name: 'Attitude',
    nameHindi: 'एटीट्यूड / स्वैग',
    description: 'Sharp, grounded conviction for bold status and punchline reels.',
    intensity: 86,
    speed: 0.98,
    pitchDirection: 'lower',
    pauseTiming: 58,
    vocalEnergy: 88,
    warmth: 48,
    clarity: 94,
    deliveryInstructions:
      'Speak with calm fearless swagger, crisp consonants, deliberate punchline pauses, zero shouting.',
    mappedVoiceStyle: 'Attitude',
  },
  {
    id: 'confidence',
    baseId: 'confidence',
    name: 'Confidence',
    nameHindi: 'आत्मविश्वास',
    description: 'Clear, assured presence for personal branding and insight reels.',
    intensity: 76,
    speed: 1.01,
    pitchDirection: 'steady',
    pauseTiming: 50,
    vocalEnergy: 78,
    warmth: 68,
    clarity: 96,
    deliveryInstructions:
      'Poised, trustworthy authority with crisp articulation and balanced steady tempo.',
    mappedVoiceStyle: 'Motivational',
  },
  {
    id: 'motivation',
    baseId: 'motivation',
    name: 'Motivation',
    nameHindi: 'प्रेरणा / हौसला',
    description: 'Uplifting forward momentum building toward an inspiring finish.',
    intensity: 88,
    speed: 1.03,
    pitchDirection: 'rising-emotional',
    pauseTiming: 54,
    vocalEnergy: 90,
    warmth: 72,
    clarity: 94,
    deliveryInstructions:
      'Energetic inspiring buildup, strong emphasis on action words, uplifting hopeful resolve.',
    mappedVoiceStyle: 'Motivational',
  },
  {
    id: 'suspense',
    baseId: 'suspense',
    name: 'Suspense',
    nameHindi: 'रहस्य / सस्पेंस',
    description: 'Controlled tension with deliberate silence before reveals.',
    intensity: 80,
    speed: 0.9,
    pitchDirection: 'lower',
    pauseTiming: 90,
    vocalEnergy: 52,
    warmth: 36,
    clarity: 90,
    deliveryInstructions:
      'Low hushed tension, slow measured cadence, purposeful silent beats before key twists.',
    mappedVoiceStyle: 'SoftStory',
  },
  {
    id: 'horror',
    baseId: 'horror',
    name: 'Horror',
    nameHindi: 'डर / थ्रिलर',
    description: 'Low, eerie, chill-inducing whisper and shadow resonance.',
    intensity: 84,
    speed: 0.84,
    pitchDirection: 'lower',
    pauseTiming: 92,
    vocalEnergy: 40,
    warmth: 20,
    clarity: 84,
    deliveryInstructions:
      'Cold, eerie, hushed undertone with unsettling pauses and grave restrained intensity.',
    mappedVoiceStyle: 'Attitude',
  },
  {
    id: 'devotional',
    baseId: 'devotional',
    name: 'Devotional',
    nameHindi: 'भक्ति / आध्यात्मिक',
    description: 'Reverent, serene, resonant cadence suited for bhakti and prayer.',
    intensity: 72,
    speed: 0.88,
    pitchDirection: 'steady',
    pauseTiming: 80,
    vocalEnergy: 48,
    warmth: 90,
    clarity: 92,
    deliveryInstructions:
      'Respectful, serene devotional grace with pure Hindi diction and peaceful breathing space.',
    mappedVoiceStyle: 'Calm',
  },
  {
    id: 'calm-meditation',
    baseId: 'calm-meditation',
    name: 'Calm Meditation',
    nameHindi: 'शांत ध्यान / सुकून',
    description: 'Ultra-soothing, balanced peace for mindfulness and sleep narration.',
    intensity: 48,
    speed: 0.82,
    pitchDirection: 'falling-soft',
    pauseTiming: 94,
    vocalEnergy: 22,
    warmth: 94,
    clarity: 86,
    deliveryInstructions:
      'Ultra-calm, grounding, slow breathing cadence with soft rounded endings and zero harshness.',
    mappedVoiceStyle: 'Calm',
  },
  {
    id: 'sweet-female-narration',
    baseId: 'sweet-female-narration',
    name: 'Sweet Female Narration',
    nameHindi: 'मधुर महिला वाचन',
    description: 'Melodic, gentle, welcoming sweetness crafted for lifestyle & love.',
    intensity: 64,
    speed: 0.96,
    pitchDirection: 'slightly-higher',
    pauseTiming: 58,
    vocalEnergy: 56,
    warmth: 94,
    clarity: 92,
    deliveryInstructions:
      'Melodic, gentle, sweet Indian Hindi feminine warmth with effortless natural phrasing.',
    mappedVoiceStyle: 'WarmFriendly',
  },
  {
    id: 'warm-male-narration',
    baseId: 'warm-male-narration',
    name: 'Warm Male Narration',
    nameHindi: 'गर्मजोश पुरुष वाचन',
    description: 'Rich, reassuring baritone ideal for documentaries & heartfelt reels.',
    intensity: 68,
    speed: 0.95,
    pitchDirection: 'lower',
    pauseTiming: 60,
    vocalEnergy: 60,
    warmth: 92,
    clarity: 93,
    deliveryInstructions:
      'Rich chest warmth, trustworthy friendly baritone, natural pauses and clean pronunciation.',
    mappedVoiceStyle: 'SoftStory',
  },
  {
    id: 'cinematic-trailer',
    baseId: 'cinematic-trailer',
    name: 'Cinematic Trailer',
    nameHindi: 'सिनेमैटिक ट्रेलर',
    description: 'Grand theatrical weight built for dramatic visual openings.',
    intensity: 92,
    speed: 0.9,
    pitchDirection: 'lower',
    pauseTiming: 84,
    vocalEnergy: 92,
    warmth: 60,
    clarity: 96,
    deliveryInstructions:
      'Epic widescreen theatrical resonance with weighty deliberate pauses and dramatic build.',
    mappedVoiceStyle: 'Attitude',
  },
  {
    id: 'natural-conversational',
    baseId: 'natural-conversational',
    name: 'Natural Conversational',
    nameHindi: 'स्वाभाविक बातचीत',
    description: 'Relaxed, human everyday speech for vlogs, tips, and reviews.',
    intensity: 50,
    speed: 1.0,
    pitchDirection: 'steady',
    pauseTiming: 45,
    vocalEnergy: 62,
    warmth: 78,
    clarity: 94,
    deliveryInstructions:
      'Speak like talking naturally to a close friend—unforced, crisp, human cadence.',
    mappedVoiceStyle: 'Natural',
  },
  {
    id: 'whispering',
    baseId: 'whispering',
    name: 'Whispering',
    nameHindi: 'फुसफुसाहट / कोमल राज़',
    description: 'Intimate hushed close-ear delivery for secrets and poetic intros.',
    intensity: 66,
    speed: 0.87,
    pitchDirection: 'falling-soft',
    pauseTiming: 82,
    vocalEnergy: 18,
    warmth: 82,
    clarity: 76,
    deliveryInstructions:
      'Deliver in a soft, gentle, intimate hush while keeping every Hindi syllable intelligible.',
    mappedVoiceStyle: 'Calm',
  },
  {
    id: 'dramatic-dialogue',
    baseId: 'dramatic-dialogue',
    name: 'Dramatic Dialogue',
    nameHindi: 'नाटकीय संवाद',
    description: 'Stage-ready acting contrast with expressive dynamic shifts.',
    intensity: 90,
    speed: 0.97,
    pitchDirection: 'rising-emotional',
    pauseTiming: 66,
    vocalEnergy: 84,
    warmth: 66,
    clarity: 94,
    deliveryInstructions:
      'Expressive theatrical acting with distinct contrast between soft setups and passionate lines.',
    mappedVoiceStyle: 'Emotional',
  },
];

export const DEFAULT_VOICE_CHARACTERISTICS: VoiceCharacteristics = {
  sweetness: 68,
  warmth: 78,
  depth: 62,
  naturalness: 88,
  clarity: 90,
  softness: 66,
  expressiveness: 76,
  regionalPronunciation: 'standard-hindi',
  emotionalActing: 74,
};

export const VOICE_FEEDBACK_META: Array<{
  tag: VoiceFeedbackTag;
  label: string;
  labelHindi: string;
  positive: boolean;
  hint: string;
}> = [
  { tag: 'excellent', label: 'Excellent', labelHindi: 'बेहतरीन', positive: true, hint: 'Saves this setup as preferred style.' },
  { tag: 'better-than-previous', label: 'Better than previous', labelHindi: 'पहले से बेहतर', positive: true, hint: 'Reinforces current direction hints.' },
  { tag: 'too-robotic', label: 'Too robotic', labelHindi: 'रोबोटिक लगी', positive: false, hint: 'Adds natural breath & conversational phrasing.' },
  { tag: 'too-fast', label: 'Too fast', labelHindi: 'बहुत तेज़', positive: false, hint: 'Lowers recommended pace slightly next time.' },
  { tag: 'too-slow', label: 'Too slow', labelHindi: 'बहुत धीमी', positive: false, hint: 'Increases recommended pace slightly next time.' },
  { tag: 'not-emotional-enough', label: 'Not emotional enough', labelHindi: 'कम भावुक', positive: false, hint: 'Raises expressive acting guidance.' },
  { tag: 'too-dramatic', label: 'Too dramatic', labelHindi: 'ज़्यादा नाटकीय', positive: false, hint: 'Shifts future prompts toward subtle restraint.' },
  { tag: 'pronunciation-incorrect', label: 'Pronunciation incorrect', labelHindi: 'उच्चारण गलत', positive: false, hint: 'Prompts adding a word rule to Pronunciation Dictionary.' },
  { tag: 'voice-not-sweet-enough', label: 'Voice not sweet enough', labelHindi: 'मधुरता कम', positive: false, hint: 'Adds gentle melodic sweetness cue.' },
  { tag: 'voice-too-harsh', label: 'Voice too harsh', labelHindi: 'आवाज़ कठोर', positive: false, hint: 'Adds softer rounded delivery cue.' },
];

export function getEmotionProfileById(
  id: string | undefined,
  customProfiles: EmotionProfile[] = []
): EmotionProfile {
  if (!id) return EMOTION_PROFILES[2]; // romantic
  const custom = customProfiles.find((p) => p.id === id);
  if (custom) return custom;
  return EMOTION_PROFILES.find((p) => p.id === id) || EMOTION_PROFILES[2];
}

export function suggestEmotionFromText(text: string): EmotionProfileId {
  const lower = text.toLowerCase();
  if (/breakup|dhoka|alvida|judai|tanha|टूटा|जुदाई|तन्हा|बेवफा/.test(lower)) return 'heartbreak';
  if (/sad|dukhi|rona|aansu|dard|udaas|दर्द|आँसू|उदास|रो/.test(lower)) return 'deep-sadness';
  if (/whisper|raaz|khamosh|फुसफुसा|राज़/.test(lower)) return 'whispering';
  if (/horror|bhoot|dar|khauf|डर|खौफ|भूत/.test(lower)) return 'horror';
  if (/suspense|mystery|rahasya|twist|रहस्य|सस्पेंस/.test(lower)) return 'suspense';
  if (/bhakti|bhagwan|mahadev|krishna|ram|duaa|prarthana|भक्ति|महादेव|दुआ/.test(lower)) return 'devotional';
  if (/meditat|shaant|sukoon|relax|peace|ध्यान|सुकून|शांत/.test(lower)) return 'calm-meditation';
  if (/trailer|epic|grand|cinematic|सिनेमैटिक|ट्रेलर/.test(lower)) return 'cinematic-trailer';
  if (/attitude|swag|king|boss|haters|एटीट्यूड|रौब/.test(lower)) return 'attitude';
  if (/motivat|hausla|sapne|mehnat|jeetna|हौसला|सपने|मेहनत/.test(lower)) return 'motivation';
  if (/confiden|trust|leader|आत्मविश्वास/.test(lower)) return 'confidence';
  if (/nostalg|yaad|bachpan|purani|यादें|बचपन/.test(lower)) return 'nostalgia';
  if (/happy|khush|muskan|hasna|celebrat|खुश|मुस्कान|हँसी/.test(lower)) return 'happiness';
  if (/soft romantic|gentle love|komal|कोमल/.test(lower)) return 'soft-romantic';
  if (/romantic|pyaar|ishq|mohabbat|love|प्यार|इश्क़|मोहब्बत/.test(lower)) return 'romantic';
  if (/story|kahani|kissa|कहानी|किस्सा/.test(lower)) return 'emotional-storytelling';
  if (/drama|dialogue|संवाद|नाटकीय/.test(lower)) return 'dramatic-dialogue';
  if (/vlog|review|tutorial|tip|natural|बातचीत/.test(lower)) return 'natural-conversational';
  return 'emotional-storytelling';
}

/**
 * Generates varied per-sentence intensity cues so voiceovers don't sound monotone.
 */
export function varySentenceIntensity(
  script: string,
  baseProfile: EmotionProfile
): Array<{ index: number; text: string; intensity: number; cue: string }> {
  const sentences = script
    .split(/(?<=[।.!?\n])/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (sentences.length === 0) return [];
  const total = sentences.length;

  return sentences.map((text, idx) => {
    const progress = total === 1 ? 0.5 : idx / (total - 1);
    let delta = 0;
    let cue = 'Steady expressive flow';

    if (idx === 0) {
      delta = -10;
      cue = 'Gentle opening hook';
    } else if (idx === total - 1) {
      delta = baseProfile.id.includes('sad') || baseProfile.id === 'calm-meditation' ? -14 : 6;
      cue =
        delta < 0
          ? 'Soft lingering ending pause'
          : 'Memorable resonant closing emphasis';
    } else if (progress >= 0.45 && progress <= 0.8) {
      delta = 12;
      cue = 'Emotional peak with slightly firmer warmth';
    } else {
      delta = 2;
      cue = 'Natural narrative build';
    }

    const intensity = Math.max(15, Math.min(100, Math.round(baseProfile.intensity + delta)));
    return { index: idx + 1, text, intensity, cue };
  });
}

export function buildEmotionDirectorPrompt(
  profile: EmotionProfile,
  characteristics?: Partial<VoiceCharacteristics>,
  learningHints: string[] = [],
  varyArc = true
): string {
  const parts: string[] = [
    `Emotion profile: ${profile.name} (${profile.nameHindi}).`,
    `Target intensity: ${profile.intensity}/100, vocal energy: ${profile.vocalEnergy}/100, warmth: ${profile.warmth}/100, clarity: ${profile.clarity}/100, pause timing: ${profile.pauseTiming}/100, pitch contour: ${profile.pitchDirection}.`,
    profile.deliveryInstructions,
  ];

  if (characteristics) {
    parts.push(
      `Voice feel: sweetness ${characteristics.sweetness ?? 68}/100, warmth ${characteristics.warmth ?? 78}/100, depth ${characteristics.depth ?? 62}/100, softness ${characteristics.softness ?? 66}/100, expressiveness ${characteristics.expressiveness ?? 76}/100, naturalness ${characteristics.naturalness ?? 88}/100, emotional acting ${characteristics.emotionalActing ?? 74}/100.`
    );
    if (characteristics.regionalPronunciation) {
      parts.push(`Pronunciation accent target: ${characteristics.regionalPronunciation}.`);
    }
  }

  if (varyArc) {
    parts.push(
      'Vary emotional intensity naturally across sentences: open softly, build warmth toward the central line, and let the final phrase linger naturally.'
    );
  }

  if (learningHints.length > 0) {
    parts.push(`User preference adjustments: ${learningHints.slice(0, 6).join('; ')}.`);
  }

  return parts.join(' ');
}

export function styleToDefaultEmotion(style: VoiceStyle): EmotionProfileId {
  switch (style) {
    case 'Sad':
      return 'deep-sadness';
    case 'Romantic':
      return 'romantic';
    case 'Emotional':
      return 'emotional-storytelling';
    case 'Motivational':
      return 'motivation';
    case 'Calm':
      return 'calm-meditation';
    case 'Attitude':
      return 'attitude';
    case 'WarmFriendly':
      return 'happiness';
    case 'Natural':
      return 'natural-conversational';
    case 'SoftStory':
    default:
      return 'warm-male-narration';
  }
}
