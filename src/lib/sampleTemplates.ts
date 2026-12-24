import type {
  ReelProject,
  ReelSlide,
  ShayariTheme,
  SlideEffect,
  SlideTransition,
  SubtitleCue,
  VideoDuration,
  VideoResolution,
} from '../types/reel';
import { buildRuleBasedScenePlan } from './creativeDirector';
import { buildKineticTypographyPlan } from './kineticDirector';

export const BUNDLED_AESTHETIC_BACKDROPS: Array<{
  id: string;
  name: string;
  nameHindi: string;
  url: string;
}> = [
  {
    id: 'backdrop-monsoon',
    name: 'Monsoon Dusk Window',
    nameHindi: 'शाम की बारिश और खिड़की',
    url: '/src/assets/images/shayari_monsoon_window_1798011268609.jpg',
  },
  {
    id: 'backdrop-ghat',
    name: 'Twilight Diya Riverfront',
    nameHindi: 'संध्या घाट और दीप',
    url: '/src/assets/images/shayari_golden_ghat_1798011267384.jpg',
  },
  {
    id: 'backdrop-desert',
    name: 'Starlit Violet Horizon',
    nameHindi: 'तारों भरी शांत रात',
    url: '/src/assets/images/shayari_starry_desert_1798011266949.jpg',
  },
  {
    id: 'backdrop-diary',
    name: 'Candlelight Shayari Diary',
    nameHindi: 'पुरानी डायरी और कलम',
    url: '/src/assets/images/shayari_vintage_diary_1798011267731.jpg',
  },
];

export const SHAYARI_THEMES: Array<{
  theme: ShayariTheme;
  labelHindi: string;
}> = [
  { theme: 'Love', labelHindi: 'प्यार' },
  { theme: 'Sad', labelHindi: 'दर्द / उदासी' },
  { theme: 'Emotional', labelHindi: 'जज़्बात' },
  { theme: 'Attitude', labelHindi: 'अंदाज़' },
  { theme: 'Motivation', labelHindi: 'हौसला' },
  { theme: 'Life', labelHindi: 'ज़िंदगी' },
  { theme: 'Friendship', labelHindi: 'दोस्ती' },
  { theme: 'Romantic', labelHindi: 'रोमांटिक' },
  { theme: 'Trending', labelHindi: 'ट्रेंडिंग' },
];

export const ORIGINAL_STARTER_SHAYARI: Record<
  ShayariTheme,
  {
    title: string;
    shayariText: string;
    caption: string;
    hashtags: string[];
    keywords: string[];
    highlightHint: string;
  }
> = {
  Love: {
    title: 'खामोश मुलाक़ातें',
    shayariText:
      'तेरी एक मुस्कान में ठहर जाती है शाम मेरी,\nबिना कहे भी समझ लेती हैं आँखें बात तेरी।\nभीड़ से दूर कहीं एक छोटा सा आसमान हो,\nजहाँ हर धड़कन में बस तेरा ही नाम हो।',
    caption: 'कुछ रिश्ते शब्दों से नहीं, खामोश एहसासों से लिखे जाते हैं।',
    hashtags: ['#HindiShayari', '#LoveShayari', '#ReelSuno', '#ShayariReels', '#Ehsaas', '#Mohabbat'],
    keywords: ['love shayari', 'hindi poetry', 'ehsaas', 'evening romance'],
    highlightHint: 'मुस्कान, शाम, आसमान, धड़कन',
  },
  Sad: {
    title: 'अधूरी चिट्ठियाँ',
    shayariText:
      'खिड़की पर बारिश की बूँदें आज फिर ठहर गईं,\nपुरानी यादें चुपके से दिल के शहर से गुज़र गईं।\nहमने तो सहेज कर रखा था हर लम्हा अपना,\nपर वक्त की हवाएँ सारे पन्ने बिखेर गईं।',
    caption: 'बारिश की शाम और वो अनकही बातें जो पन्नों में रह गईं।',
    hashtags: ['#SadShayari', '#BarishShayari', '#HindiPoetry', '#ReelSuno', '#Yaadein', '#EmotionalReels'],
    keywords: ['sad hindi shayari', 'rain memories', 'yaadein reel', 'poetry'],
    highlightHint: 'बारिश, यादें, लम्हा, पन्ने',
  },
  Emotional: {
    title: 'दिल की दहलीज़',
    shayariText:
      'चेहरे की हँसी के पीछे कितने सवाल छुपाए हैं,\nहमने अपने ही आँसुओं से दीप जलाए हैं।\nकोई पूछे तो कह देते हैं सब ठीक है यहाँ,\nवरना तन्हाई ने हर रात हिसाब सुनाए हैं।',
    caption: 'हर मुस्कुराते चेहरे के पीछे एक अनसुनी कहानी होती है।',
    hashtags: ['#EmotionalShayari', '#Jazbaat', '#DilKiBaat', '#ReelSuno', '#HindiQuotes', '#Zindagi'],
    keywords: ['emotional reel', 'jazbaat shayari', 'deep hindi lines'],
    highlightHint: 'हँसी, दीप, तन्हाई, रात',
  },
  Attitude: {
    title: 'अपनी पहचान',
    shayariText:
      'हम हवा का रुख़ देखकर कदम नहीं बदलते,\nअपने उसूलों की आग में खुद ही निखरते।\nशोर करने वालों को भीड़ मुबारक हो,\nहम खामोशी से अपनी मंज़िल का सफ़र तय करते।',
    caption: 'शोर नहीं, काम और किरदार बोलना चाहिए।',
    hashtags: ['#AttitudeShayari', '#Pehchan', '#SelfRespect', '#ReelSuno', '#HindiAttitude', '#Hunar'],
    keywords: ['attitude shayari', 'self respect hindi', 'manzil poetry'],
    highlightHint: 'उसूलों, खामोशी, मंज़िल, सफ़र',
  },
  Motivation: {
    title: 'नई सुबह की उड़ान',
    shayariText:
      'अँधेरा चाहे जितना गहरा हो रात ढलती ज़रूर है,\nमेहनत की चिंगारी से तक़दीर बदलती ज़रूर है।\nथक कर मत बैठ अभी उड़ान बाकी है तेरी,\nज़िद अगर सच्ची हो तो हर राह निकलती ज़रूर है।',
    caption: 'बस एक कदम और — तेरी मेहनत ही तेरी पहचान बनेगी।',
    hashtags: ['#MotivationalShayari', '#Hausla', '#Udaan', '#ReelSuno', '#SuccessHindi', '#Mehnat'],
    keywords: ['hindi motivation', 'hausla shayari', 'udaan reel'],
    highlightHint: 'मेहनत, तक़दीर, उड़ान, राह',
  },
  Life: {
    title: 'सफ़र-ए-ज़िंदगी',
    shayariText:
      'कभी धूप तो कभी छाँव का नाम है ज़िंदगी,\nहर मोड़ पर एक नया पैग़ाम है ज़िंदगी।\nजो बीत गया उसका मलाल क्या करना दोस्त,\nआज के इस पल को जी लेना ही काम है ज़िंदगी।',
    caption: 'ज़िंदगी को शिकायतों से नहीं, शुक्रगुज़ारी से जियो।',
    hashtags: ['#ZindagiShayari', '#LifeQuotesHindi', '#Safar', '#ReelSuno', '#Sukoon', '#HindiReels'],
    keywords: ['zindagi shayari', 'life lessons hindi', 'sukoon'],
    highlightHint: 'ज़िंदगी, पैग़ाम, पल',
  },
  Friendship: {
    title: 'यारों की महफ़िल',
    shayariText:
      'चाय की प्याली और यारों की वो बेफ़िक्र शामें,\nबिना मतलब के साथ चलने वाली सच्ची राहें।\nवक्त बदल गया पर वो अपनापन आज भी ज़िंदा है,\nसच्ची दोस्ती ही ज़िंदगी का सबसे हसीन परिंदा है।',
    caption: 'सच्चे दोस्त वक्त के साथ पुराने नहीं, और क़ीमती हो जाते हैं।',
    hashtags: ['#DostiShayari', '#Yaari', '#FriendshipReels', '#ReelSuno', '#ChaiAurDosti', '#HindiShayari'],
    keywords: ['dosti shayari', 'friendship hindi reel', 'yaari'],
    highlightHint: 'यारों, अपनापन, दोस्ती',
  },
  Romantic: {
    title: 'चाँदनी और तुम',
    shayariText:
      'चाँदनी रात में जब तेरा ज़िक्र छेड़ देती है हवा,\nहर सांस बन जाती है जैसे मोहब्बत की दुआ।\nफासले चाहे जितने भी हों हमारे दरमियाँ,\nमेरा हर ख़्वाब बस तेरी ही राहों से जुड़ा।',
    caption: 'चाँदनी रात और तेरे नाम की खामोश दुआ।',
    hashtags: ['#RomanticShayari', '#Ishq', '#ChandniRaat', '#ReelSuno', '#LoveReelsHindi', '#Khwab'],
    keywords: ['romantic hindi shayari', 'chandni poetry', 'ishq reel'],
    highlightHint: 'चाँदनी, मोहब्बत, ख़्वाब',
  },
  Trending: {
    title: 'सुकून की तलाश',
    shayariText:
      'Bhaagti duniya mein thoda sa sukoon dhoondh raha hoon,\nKhwabon ke shehar mein apna junoon dhoondh raha hoon.\nLog milte hain yahan hazaaron chehre lekar,\nMain bas ek sacche dil ka qanoon dhoondh raha hoon.',
    caption: 'Iss bhaagti duniya mein bas thoda sa sukoon chahiye.',
    hashtags: ['#HinglishShayari', '#TrendingReels', '#Sukoon', '#ReelSuno', '#ShayariLovers', '#ViralPoetry'],
    keywords: ['hinglish shayari', 'sukoon reel', 'trending poetry'],
    highlightHint: 'sukoon, junoon, dil',
  },
};

export function splitShayariIntoSubtitleCues(
  shayariText: string,
  totalDuration: VideoDuration,
  highlightHint = ''
): SubtitleCue[] {
  const rawLines = shayariText
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (rawLines.length === 0) {
    return [];
  }

  const usableStart = 0.5;
  const usableEnd = Math.max(usableStart + 2, totalDuration - 0.8);
  const span = usableEnd - usableStart;
  const perCue = span / rawLines.length;

  return rawLines.map((line, index) => {
    const start = Number((usableStart + index * perCue).toFixed(2));
    const end = Number((start + perCue - 0.15).toFixed(2));
    return {
      id: `cue-${index + 1}-${Math.random().toString(36).slice(2, 7)}`,
      text: line,
      startTime: start,
      endTime: Math.max(start + 0.8, end),
      highlightWords: highlightHint,
    };
  });
}

export function distributeSlidesAcrossDuration(
  slides: ReelSlide[],
  totalDuration: VideoDuration
): ReelSlide[] {
  if (slides.length === 0) return [];
  const baseDuration = Number((totalDuration / slides.length).toFixed(2));
  let accumulated = 0;

  return slides.map((slide, idx) => {
    const isLast = idx === slides.length - 1;
    const dur = isLast ? Number(Math.max(1, totalDuration - accumulated).toFixed(2)) : baseDuration;
    accumulated += dur;
    return {
      ...slide,
      duration: dur,
    };
  });
}

export function createBlankProject(
  resolution: VideoResolution = '1080p',
  duration: VideoDuration = 30
): ReelProject {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    isDemo: false,
    createdAt: now,
    updatedAt: now,
    theme: 'Romantic',
    emotion: 'romantic',
    effectIntensity: 78,
    particleType: 'rose-petals',
    editMode: 'auto',
    title: 'नई शायरी रील (Untitled Reel)',
    shayariText: '',
    caption: '',
    hashtags: ['#ReelSuno', '#HindiShayari', '#ShayariReels'],
    keywords: ['hindi shayari', 'vertical reel'],
    slides: [],
    scenePlan: [],
    kineticPlan: [],
    resolution,
    duration,
    reelTemplate: 'ai-auto',
    showBranding: true,
    globalEffect: 'zoom-in',
    globalTransition: 'crossfade',
    voiceover: {
      source: 'none',
      label: 'No voice uploaded yet',
      audioDataUrl: '',
      durationSec: 0,
      startOffsetSec: 0.35,
      speed: 1.0,
      volume: 100,
      originalVolume: 100,
    },
    music: {
      source: 'library',
      trackId: 'romantic-raat-piano',
      title: 'चाँदनी पियानो · Midnight Felt Piano',
      category: 'Romantic',
      volume: 48,
      autoDuckWhenVoicePlays: true,
      fadeInSec: 0.65,
      fadeOutSec: 1.2,
      loop: true,
    },
    subtitles: [],
    subtitleStyle: {
      fontFamily: 'Tiro Devanagari Hindi',
      fontSize: 56,
      textColor: '#FFF8F1',
      highlightColor: '#FDE68A',
      glowColor: '#F59E0B',
      textAlign: 'center',
      animation: 'glow',
      animationSpeed: 1.0,
      verticalPosition: 56,
      shadowIntensity: 78,
      backdropOpacity: 38,
      showSafeZoneGuide: false,
      useEmojis: true,
    },
  };
}

export function createLabelledDemoProject(): ReelProject {
  const now = new Date().toISOString();
  const duration: VideoDuration = 30;
  const starter = ORIGINAL_STARTER_SHAYARI.Sad;

  const effects: SlideEffect[] = ['zoom-in', 'zoom-out', 'slow-motion', 'pan-up'];
  const transitions: SlideTransition[] = ['crossfade', 'zoom-dissolve', 'slide-up', 'crossfade'];

  const rawSlides: ReelSlide[] = BUNDLED_AESTHETIC_BACKDROPS.map((item, idx) => ({
    id: `demo-slide-${idx + 1}`,
    name: item.name,
    imageUrl: item.url,
    mediaType: 'image',
    duration: 7.5,
    zoom: 1.06,
    panX: 0,
    panY: 0,
    fitMode: 'cover',
    effect: effects[idx % effects.length],
    transition: transitions[idx % transitions.length],
    attribution: 'ReelSuno Studio Original Asset',
  }));

  const scenePlan = buildRuleBasedScenePlan({
    shayariText: starter.shayariText,
    durationSec: duration,
    overrideEmotion: 'sad',
    useAutoPerLine: true,
  });

  const kineticPlan = buildKineticTypographyPlan({
    shayariText: starter.shayariText,
    durationSec: duration,
    overrideEmotion: 'sad',
  });

  return {
    id: `starter-${crypto.randomUUID().slice(0, 8)}`,
    isDemo: false,
    createdAt: now,
    updatedAt: now,
    theme: 'Sad',
    emotion: 'sad',
    effectIntensity: 75,
    particleType: 'rain',
    editMode: 'auto',
    title: starter.title,
    shayariText: starter.shayariText,
    caption: starter.caption,
    hashtags: starter.hashtags,
    keywords: starter.keywords,
    slides: distributeSlidesAcrossDuration(rawSlides, duration),
    scenePlan,
    kineticPlan,
    resolution: '1080p',
    duration,
    reelTemplate: 'rainy-memories',
    showBranding: true,
    globalEffect: 'zoom-in',
    globalTransition: 'crossfade',
    voiceover: {
      source: 'none',
      label: 'No voice uploaded yet',
      audioDataUrl: '',
      durationSec: 0,
      startOffsetSec: 0.35,
      speed: 1.0,
      volume: 100,
      originalVolume: 100,
    },
    music: {
      source: 'library',
      trackId: 'sad-monsoon-bansuri',
      title: 'बारिश की बाँसुरी · Monsoon Nocturne',
      category: 'Sad',
      volume: 46,
      autoDuckWhenVoicePlays: true,
      fadeInSec: 0.65,
      fadeOutSec: 1.2,
      loop: true,
    },
    subtitles: splitShayariIntoSubtitleCues(starter.shayariText, duration, starter.highlightHint),
    subtitleStyle: {
      fontFamily: 'Tiro Devanagari Hindi',
      fontSize: 56,
      textColor: '#E2E8F0',
      highlightColor: '#FDE68A',
      glowColor: '#F59E0B',
      textAlign: 'center',
      animation: 'fade',
      animationSpeed: 1.0,
      verticalPosition: 56,
      shadowIntensity: 82,
      backdropOpacity: 40,
      showSafeZoneGuide: false,
      useEmojis: true,
    },
  };
}
