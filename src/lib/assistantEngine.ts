import type {
  AssistantActionApplied,
  CreativePreferencesState,
  HindiSubtitleFont,
  PendingPreferenceProposal,
  ReelEmotion,
  ReelProject,
  SlideTransition,
  TextAlignment,
  TextAnimationStyle,
  VideoDuration,
} from '../types/reel';
import {
  EMOTION_PRESETS,
  buildRuleBasedScenePlan,
  detectEmotionFromText,
  scenePlanToSubtitleCues,
} from './creativeDirector';

export function createDefaultCreativePreferences(): CreativePreferencesState {
  return {
    id: 'default',
    learningEnabled: true,
    preferredFont: 'Tiro Devanagari Hindi',
    preferredFontSize: 56,
    preferredTextAlign: 'center',
    preferredTextColor: '#FFFFFF',
    preferredHighlightColor: '#FDE68A',
    preferredGlowColor: '#F472B6',
    preferredAnimation: 'glow',
    preferredAnimationSpeed: 1.0,
    preferredTransition: 'crossfade',
    preferredMusicVolume: 48,
    preferredVoiceVolume: 100,
    preferredDuration: 30,
    preferredUseEmojis: true,
    preferredEffectIntensity: 75,
    emotionEffects: {},
    savedEntries: [],
    updatedAt: new Date().toISOString(),
  };
}

export interface AssistantResponse {
  replyText: string;
  reason: string;
  projectUpdater?: (prev: ReelProject) => ReelProject;
  actionsApplied: AssistantActionApplied[];
  pendingProposals: PendingPreferenceProposal[];
}

export function processCreativeAssistantCommand(
  rawInput: string,
  project: ReelProject,
  prefs: CreativePreferencesState
): AssistantResponse {
  const input = rawInput.trim();
  const low = input.toLowerCase();
  const actions: AssistantActionApplied[] = [];
  const proposals: PendingPreferenceProposal[] = [];

  let nextEmotion: ReelEmotion | undefined;
  let nextMusicVol: number | undefined;
  let nextVoiceVol: number | undefined;
  let nextFontSize: number | undefined;
  let nextFont: HindiSubtitleFont | undefined;
  let nextTextColor: string | undefined;
  let nextGlowColor: string | undefined;
  let nextHighlightColor: string | undefined;
  let nextAnimation: TextAnimationStyle | undefined;
  let nextAnimSpeed: number | undefined;
  let nextAlign: TextAlignment | undefined;
  let nextTransition: SlideTransition | undefined;
  let nextDuration: VideoDuration | undefined;
  let nextUseEmojis: boolean | undefined;
  let nextEffectIntensity: number | undefined;
  let triggerReplan = false;

  const isTemp =
    /\b(sirf is reel|is video|only this|temporary|abhi ke liye|once)\b/i.test(low);

  // 1. Music volume commands
  if (/music|संगीत|gaana|गाना|song|background/.test(low)) {
    if (/(kam|low|dheema|dhima|soft|quiet|down|halka|कम|धीमा)/.test(low)) {
      nextMusicVol = Math.max(12, project.music.volume - 16);
      actions.push({
        id: `act-mvol-${Date.now()}`,
        label: `Music volume reduced to ${nextMusicVol}%`,
        beforeValue: `${project.music.volume}%`,
        afterValue: `${nextMusicVol}%`,
      });
      proposals.push({
        id: `prop-mvol-${Date.now()}`,
        label: 'Preferred Music Volume',
        summary: `Remember music volume around ${nextMusicVol}% for future reels.`,
        reason: `You asked to lower the music ("${input}").`,
        updates: { preferredMusicVolume: nextMusicVol },
        entry: {
          key: 'preferredMusicVolume',
          label: 'Background Music Volume',
          value: `${nextMusicVol}%`,
          category: 'audio',
          sourceCommand: input,
        },
        temporaryOnly: isTemp,
        createdAt: new Date().toISOString(),
      });
    } else if (/(zyada|jada|badhao|badha|loud|up|tez|high|ज़्यादा|बढ़ा)/.test(low)) {
      nextMusicVol = Math.min(95, project.music.volume + 16);
      actions.push({
        id: `act-mvol-${Date.now()}`,
        label: `Music volume increased to ${nextMusicVol}%`,
        beforeValue: `${project.music.volume}%`,
        afterValue: `${nextMusicVol}%`,
      });
      proposals.push({
        id: `prop-mvol-${Date.now()}`,
        label: 'Preferred Music Volume',
        summary: `Remember louder music level (${nextMusicVol}%).`,
        reason: `You asked to raise the music ("${input}").`,
        updates: { preferredMusicVolume: nextMusicVol },
        entry: {
          key: 'preferredMusicVolume',
          label: 'Background Music Volume',
          value: `${nextMusicVol}%`,
          category: 'audio',
          sourceCommand: input,
        },
        temporaryOnly: isTemp,
        createdAt: new Date().toISOString(),
      });
    }
  }

  // 2. Voice volume / balance
  if (/(voice|awaaz|awaz|आवाज़|आवाज|balance)/.test(low)) {
    if (/(badhao|loud|clear|saaf|zyada|up|तेज़|बढ़ा|साफ़)/.test(low)) {
      nextVoiceVol = Math.min(140, (project.voiceover.volume || 100) + 15);
      actions.push({
        id: `act-vvol-${Date.now()}`,
        label: `Voice level raised to ${nextVoiceVol}%`,
        beforeValue: `${project.voiceover.volume}%`,
        afterValue: `${nextVoiceVol}%`,
      });
      proposals.push({
        id: `prop-vvol-${Date.now()}`,
        label: 'Preferred Voice Volume',
        summary: `Keep uploaded voice level at ${nextVoiceVol}%.`,
        reason: `You asked for clearer/louder voice.`,
        updates: { preferredVoiceVolume: nextVoiceVol },
        entry: {
          key: 'preferredVoiceVolume',
          label: 'Uploaded Voice Volume',
          value: `${nextVoiceVol}%`,
          category: 'audio',
          sourceCommand: input,
        },
        temporaryOnly: isTemp,
        createdAt: new Date().toISOString(),
      });
    } else if (/balance/.test(low)) {
      nextVoiceVol = 110;
      nextMusicVol = 36;
      actions.push({
        id: `act-bal-${Date.now()}`,
        label: 'Balanced Voice (110%) & Soft Music (36%)',
      });
      proposals.push({
        id: `prop-bal-${Date.now()}`,
        label: 'Voice & Music Balance',
        summary: 'Default to Voice 110% and soft ducked Music 36%.',
        reason: 'Keeps spoken Hindi/Hinglish Shayari clearly audible above music.',
        updates: { preferredVoiceVolume: 110, preferredMusicVolume: 36 },
        entry: {
          key: 'voiceMusicBalance',
          label: 'Voice / Music Balance',
          value: '110% / 36%',
          category: 'audio',
          sourceCommand: input,
        },
        temporaryOnly: isTemp,
        createdAt: new Date().toISOString(),
      });
    }
  }

  // 3. Text size
  if (/(text|shayari|font|शब्द|टेक्स्ट|अक्षर)/.test(low)) {
    if (/(bada|badha|big|large|larger|बड़ा|बड़े)/.test(low)) {
      nextFontSize = Math.min(82, (project.subtitleStyle.fontSize || 54) + 10);
      actions.push({
        id: `act-fs-${Date.now()}`,
        label: `Text size increased to ${nextFontSize}px`,
        beforeValue: `${project.subtitleStyle.fontSize}px`,
        afterValue: `${nextFontSize}px`,
      });
      proposals.push({
        id: `prop-fs-${Date.now()}`,
        label: 'Preferred Text Size',
        summary: `Remember larger Shayari text (${nextFontSize}px).`,
        reason: `You asked to make the Shayari text bigger.`,
        updates: { preferredFontSize: nextFontSize },
        entry: {
          key: 'preferredFontSize',
          label: 'Hindi Text Size',
          value: `${nextFontSize}px`,
          category: 'font',
          sourceCommand: input,
        },
        temporaryOnly: isTemp,
        createdAt: new Date().toISOString(),
      });
    } else if (/(chota|chhota|small|smaller|छोटा)/.test(low)) {
      nextFontSize = Math.max(36, (project.subtitleStyle.fontSize || 54) - 8);
      actions.push({
        id: `act-fs-${Date.now()}`,
        label: `Text size reduced to ${nextFontSize}px`,
        beforeValue: `${project.subtitleStyle.fontSize}px`,
        afterValue: `${nextFontSize}px`,
      });
      proposals.push({
        id: `prop-fs-${Date.now()}`,
        label: 'Preferred Text Size',
        summary: `Remember compact Shayari text (${nextFontSize}px).`,
        reason: 'You requested smaller text.',
        updates: { preferredFontSize: nextFontSize },
        entry: {
          key: 'preferredFontSize',
          label: 'Hindi Text Size',
          value: `${nextFontSize}px`,
          category: 'font',
          sourceCommand: input,
        },
        temporaryOnly: isTemp,
        createdAt: new Date().toISOString(),
      });
    }
  }

  // 4. Colors & Golden Glow
  if (/(golden|gold|sona|sunehra|सुनहरा|गोल्डन)/.test(low)) {
    nextGlowColor = '#FBBF24';
    nextHighlightColor = '#FDE047';
    if (/(glow|चमक|light|रोशनी)/.test(low)) {
      nextAnimation = 'glow';
    }
    actions.push({
      id: `act-gold-${Date.now()}`,
      label: 'Applied Golden Glow & Gold highlight',
    });
    proposals.push({
      id: `prop-gold-${Date.now()}`,
      label: 'Golden Glow Style',
      summary: 'Remember golden glow (#FBBF24) as your default highlight style.',
      reason: 'You requested golden glow styling.',
      updates: {
        preferredGlowColor: '#FBBF24',
        preferredHighlightColor: '#FDE047',
        preferredAnimation: 'glow',
      },
      entry: {
        key: 'preferredGlowColor',
        label: 'Text Glow Style',
        value: 'Golden Glow (#FBBF24)',
        category: 'color',
        sourceCommand: input,
      },
      temporaryOnly: isTemp,
      createdAt: new Date().toISOString(),
    });
  } else if (/(pink|gulabi|गुलाबी|rose)/.test(low)) {
    nextGlowColor = '#F472B6';
    nextHighlightColor = '#FBCFE8';
    actions.push({ id: `act-pink-${Date.now()}`, label: 'Applied Pink Glow accent' });
  } else if (/(blue|neela|नीला)/.test(low)) {
    nextGlowColor = '#60A5FA';
    nextHighlightColor = '#93C5FD';
    actions.push({ id: `act-blue-${Date.now()}`, label: 'Applied Blue lighting accent' });
  } else if (/(red|laal|लाल|crimson)/.test(low)) {
    nextGlowColor = '#F43F5E';
    nextHighlightColor = '#FDA4AF';
    actions.push({ id: `act-red-${Date.now()}`, label: 'Applied Crimson Red accent' });
  }

  // 5. Fonts
  if (/mukta/.test(low)) nextFont = 'Mukta';
  else if (/noto/.test(low)) nextFont = 'Noto Sans Devanagari';
  else if (/\bhind\b/.test(low)) nextFont = 'Hind';
  else if (/tiro/.test(low)) nextFont = 'Tiro Devanagari Hindi';
  else if (/kalam|handwrit/.test(low)) nextFont = 'Kalam';
  else if (/rozha/.test(low)) nextFont = 'Rozha One';

  if (nextFont) {
    actions.push({
      id: `act-font-${Date.now()}`,
      label: `Switched Hindi font to ${nextFont}`,
      beforeValue: project.subtitleStyle.fontFamily,
      afterValue: nextFont,
    });
    proposals.push({
      id: `prop-font-${Date.now()}`,
      label: 'Favourite Hindi Font',
      summary: `Remember ${nextFont} as your default Devanagari font.`,
      reason: `You selected ${nextFont}.`,
      updates: { preferredFont: nextFont },
      entry: {
        key: 'preferredFont',
        label: 'Favourite Hindi Font',
        value: nextFont,
        category: 'font',
        sourceCommand: input,
      },
      temporaryOnly: isTemp,
      createdAt: new Date().toISOString(),
    });
  }

  // 6. Alignment
  if (/\bleft\b|baayen|बाएँ/.test(low)) nextAlign = 'left';
  else if (/\bright\b|daayen|दाएँ/.test(low)) nextAlign = 'right';
  else if (/center|beech|बीच/.test(low)) nextAlign = 'center';
  if (nextAlign) {
    actions.push({ id: `act-align-${Date.now()}`, label: `Text alignment set to ${nextAlign}` });
    proposals.push({
      id: `prop-align-${Date.now()}`,
      label: 'Text Alignment',
      summary: `Remember ${nextAlign} alignment.`,
      reason: 'Preference from your command.',
      updates: { preferredTextAlign: nextAlign },
      entry: {
        key: 'preferredTextAlign',
        label: 'Text Alignment',
        value: nextAlign,
        category: 'font',
        sourceCommand: input,
      },
      temporaryOnly: isTemp,
      createdAt: new Date().toISOString(),
    });
  }

  // 7. Animations
  if (/word[- ]by[- ]word|ek ek shabd|शब्द/.test(low)) nextAnimation = 'word-by-word';
  else if (/typewriter|टाइपराइटर/.test(low)) nextAnimation = 'typewriter';
  else if (/neon|निऑन/.test(low)) nextAnimation = 'neon';
  else if (/\b3d\b/.test(low)) nextAnimation = '3d-pop';
  else if (/float|फ़्लोट/.test(low)) nextAnimation = 'floating';
  else if (/beat[- ]sync|beat/.test(low)) nextAnimation = 'beat-sync';
  else if (/particle reveal/.test(low)) nextAnimation = 'particle-reveal';
  else if (/cinematic zoom|zoom/.test(low) && /text|animation/.test(low)) nextAnimation = 'cinematic-zoom';
  else if (/\bfade\b|फ़ेड/.test(low) && !/transition/.test(low)) nextAnimation = 'fade';

  if (nextAnimation) {
    actions.push({ id: `act-anim-${Date.now()}`, label: `Text animation set to ${nextAnimation}` });
  }

  // 8. Animation speed
  if (/(slow|dheere|dhire|धीरे)/.test(low)) {
    nextAnimSpeed = 0.75;
    actions.push({ id: `act-spd-${Date.now()}`, label: 'Animation speed slowed (0.75x)' });
  } else if (/(fast|tez|तेज़|quick)/.test(low)) {
    nextAnimSpeed = 1.35;
    actions.push({ id: `act-spd-${Date.now()}`, label: 'Animation speed increased (1.35x)' });
  }

  // 9. Transitions
  if (/slide[- ]?up/.test(low)) nextTransition = 'slide-up';
  else if (/zoom[- ]?dissolve/.test(low)) nextTransition = 'zoom-dissolve';
  else if (/soft[- ]?flash|flash/.test(low)) nextTransition = 'soft-flash';
  else if (/crossfade|fade transition/.test(low)) nextTransition = 'crossfade';
  if (nextTransition) {
    actions.push({ id: `act-tr-${Date.now()}`, label: `Scene transition set to ${nextTransition}` });
  }

  // 10. Duration
  if (/\b15\s*(s|sec|second)/.test(low)) nextDuration = 15;
  else if (/\b30\s*(s|sec|second)/.test(low)) nextDuration = 30;
  else if (/\b60\s*(s|sec|second)/.test(low)) nextDuration = 60;
  if (nextDuration) {
    actions.push({ id: `act-dur-${Date.now()}`, label: `Reel duration set to ${nextDuration}s` });
    proposals.push({
      id: `prop-dur-${Date.now()}`,
      label: 'Preferred Reel Duration',
      summary: `Remember ${nextDuration}s as your default Reel length.`,
      reason: `You requested a ${nextDuration}-second reel.`,
      updates: { preferredDuration: nextDuration },
      entry: {
        key: 'preferredDuration',
        label: 'Preferred Reel Duration',
        value: `${nextDuration}s`,
        category: 'duration',
        sourceCommand: input,
      },
      temporaryOnly: isTemp,
      createdAt: new Date().toISOString(),
    });
  }

  // 11. Emojis
  if (/emoji/.test(low)) {
    if (/(band|hata|no|off|remove|without|मत|हटा)/.test(low)) {
      nextUseEmojis = false;
      actions.push({ id: `act-em-${Date.now()}`, label: 'Disabled emojis on Shayari lines' });
    } else {
      nextUseEmojis = true;
      actions.push({ id: `act-em-${Date.now()}`, label: 'Enabled matching emotion emojis' });
    }
    proposals.push({
      id: `prop-em-${Date.now()}`,
      label: 'Emoji Preference',
      summary: nextUseEmojis ? 'Include subtle emotion emojis on Shayari lines.' : 'Keep Shayari reels clean without emojis.',
      reason: 'Based on your emoji instruction.',
      updates: { preferredUseEmojis: nextUseEmojis },
      entry: {
        key: 'preferredUseEmojis',
        label: 'Use Emojis',
        value: nextUseEmojis ? 'Enabled' : 'Disabled',
        category: 'effect',
        sourceCommand: input,
      },
      temporaryOnly: isTemp,
      createdAt: new Date().toISOString(),
    });
  }

  // 12. Emotion / Cinematic Effect themes
  const emotionKeys: ReelEmotion[] = [
    'romantic', 'sad', 'heartbreak', 'motivational', 'attitude',
    'friendship', 'devotional', 'funny', 'patriotic', 'nature', 'suspense',
  ];
  for (const em of emotionKeys) {
    if (low.includes(em) || (em === 'motivational' && /motivation|hausla|हौसला/.test(low)) || (em === 'romantic' && /rose|petal|गुलाब|रोमांटिक/.test(low)) || (em === 'sad' && /rain|barish|बारिश|उदास/.test(low)) || (em === 'devotional' && /diya|bhakti|भक्ति|दीप/.test(low)) || (em === 'friendship' && /dosti|दोस्ती|यारी/.test(low)) || (em === 'heartbreak' && /broken glass|toota|टूटा/.test(low)) || (em === 'attitude' && /smoke|अंदाज़|एटीट्यूड/.test(low))) {
      nextEmotion = em;
      triggerReplan = true;
      const preset = EMOTION_PRESETS[em];
      actions.push({
        id: `act-emstyle-${Date.now()}`,
        label: `Applied ${preset.label} (${preset.particleType.replace('-', ' ')}, ${preset.lighting})`,
      });
      break;
    }
  }

  // 13. Effect intensity
  if (/(effect|particle|rain|glow)/.test(low)) {
    if (/(strong|zyada|heavy|intense|tez|बढ़ा)/.test(low)) {
      nextEffectIntensity = Math.min(100, (project.effectIntensity ?? 75) + 15);
      actions.push({ id: `act-eff-${Date.now()}`, label: `Effect intensity raised to ${nextEffectIntensity}%` });
    } else if (/(soft|light|halka|subtle|kam|कम|हल्का)/.test(low)) {
      nextEffectIntensity = Math.max(20, (project.effectIntensity ?? 75) - 20);
      actions.push({ id: `act-eff-${Date.now()}`, label: `Effect intensity softened to ${nextEffectIntensity}%` });
    }
  }

  // 14. Auto-plan / analyze Shayari
  if (/plan|analyze|suggest|auto|scene|बनाओ|सजेशन/.test(low) && project.shayariText.trim()) {
    triggerReplan = true;
    const detected = detectEmotionFromText(project.shayariText, nextEmotion || project.emotion || 'romantic');
    nextEmotion = nextEmotion || detected.emotion;
    actions.push({
      id: `act-plan-${Date.now()}`,
      label: `Auto-planned scenes for "${EMOTION_PRESETS[nextEmotion].label}" mood`,
    });
  }

  // If no explicit command matched, offer helpful rule-based analysis of current Shayari
  if (actions.length === 0) {
    if (project.shayariText.trim()) {
      const detected = detectEmotionFromText(project.shayariText, project.emotion || 'romantic');
      const preset = EMOTION_PRESETS[detected.emotion];
      return {
        replyText: `Maine aapki Shayari padhi! Yeh mujhe "${preset.label} (${preset.labelHindi})" mood ki lag rahi hai (${Math.round(detected.confidence * 100)}% keyword match).\n\nSuggested look: ${preset.lighting}, ${preset.particleType.replace('-', ' ')} effect, aur "${preset.fontFamily}" font. Aap seedhe bol sakte hain:\n• "Music thoda kam karo"\n• "Shayari ka text bada rakho aur golden glow lagao"\n• "Sad rain effect lagao"\n• "30 second ki reel banao"`,
        reason: `Local rule-based keyword scan${detected.matchedKeywords.length ? ` matched: ${detected.matchedKeywords.join(', ')}` : ' used your active mood'}.`,
        actionsApplied: [],
        pendingProposals: [],
      };
    }

    return {
      replyText:
        'Main aapka rule-based Creative Assistant hoon (bina kisi external Gemini/GPT API ke). Pehle Shayari likhein ya paste karein, ya koi editing command bolein:\n• "Music thoda kam karo"\n• "Shayari ka text bada rakho aur golden glow lagao"\n• "Romantic rose petals lagao"\n• "Mukta font aur fade transition lagao"\n• "Voice aur music balance rakho"',
      reason: 'Ready locally inside your browser with personal preference memory.',
      actionsApplied: [],
      pendingProposals: [],
    };
  }

  const projectUpdater = (prev: ReelProject): ReelProject => {
    const duration = nextDuration ?? prev.duration;
    const chosenEmotion = nextEmotion ?? prev.emotion ?? 'romantic';
    const preset = EMOTION_PRESETS[chosenEmotion];

    let updated: ReelProject = {
      ...prev,
      duration,
      emotion: chosenEmotion,
      effectIntensity: nextEffectIntensity ?? (triggerReplan ? preset.effectIntensity : prev.effectIntensity),
      particleType: triggerReplan ? preset.particleType : prev.particleType,
      globalTransition: nextTransition ?? (triggerReplan ? (preset.transition === 'soft-flash' ? 'soft-flash' : preset.transition) : prev.globalTransition),
      music: {
        ...prev.music,
        volume: nextMusicVol ?? prev.music.volume,
      },
      voiceover: {
        ...prev.voiceover,
        volume: nextVoiceVol ?? prev.voiceover.volume,
      },
      subtitleStyle: {
        ...prev.subtitleStyle,
        fontFamily: nextFont ?? (triggerReplan ? preset.fontFamily : prev.subtitleStyle.fontFamily),
        fontSize: nextFontSize ?? prev.subtitleStyle.fontSize,
        textColor: nextTextColor ?? prev.subtitleStyle.textColor,
        highlightColor: nextHighlightColor ?? (triggerReplan ? preset.highlightColor : prev.subtitleStyle.highlightColor),
        glowColor: nextGlowColor ?? (triggerReplan ? preset.glowColor : prev.subtitleStyle.glowColor),
        textAlign: nextAlign ?? prev.subtitleStyle.textAlign,
        animation: nextAnimation ?? (triggerReplan ? preset.animation : prev.subtitleStyle.animation),
        animationSpeed: nextAnimSpeed ?? prev.subtitleStyle.animationSpeed,
        useEmojis: nextUseEmojis ?? prev.subtitleStyle.useEmojis,
      },
    };

    if (triggerReplan && prev.shayariText.trim()) {
      const scenes = buildRuleBasedScenePlan({
        shayariText: prev.shayariText,
        durationSec: duration,
        overrideEmotion: chosenEmotion,
        preferences: {
          ...prefs,
          preferredMusicVolume: nextMusicVol ?? prefs.preferredMusicVolume,
          preferredFont: nextFont ?? prefs.preferredFont,
          preferredAnimation: nextAnimation ?? prefs.preferredAnimation,
          preferredUseEmojis: nextUseEmojis ?? prefs.preferredUseEmojis,
          preferredEffectIntensity: nextEffectIntensity ?? prefs.preferredEffectIntensity,
        },
        beatTimes: prev.music.beatTimes,
        speechSegments: prev.voiceover.detectedSegments,
      });
      updated = {
        ...updated,
        scenePlan: scenes,
        subtitles: scenePlanToSubtitleCues(scenes, duration, '', prev.voiceover.detectedSegments),
      };
    } else if (nextDuration && nextDuration !== prev.duration && prev.shayariText.trim()) {
      const scenes = buildRuleBasedScenePlan({
        shayariText: prev.shayariText,
        durationSec: duration,
        overrideEmotion: prev.emotion,
        preferences: prefs,
      });
      updated = {
        ...updated,
        scenePlan: scenes,
        subtitles: scenePlanToSubtitleCues(scenes, duration),
      };
    } else if (nextTransition) {
      updated = {
        ...updated,
        slides: prev.slides.map((s) => ({ ...s, transition: nextTransition! })),
      };
    }

    return updated;
  };

  const replyLines = [
    `Done! Maine ${actions.length} change apply kar diye hain:`,
    ...actions.map((a) => `• ${a.label}`),
  ];

  if (proposals.length > 0 && prefs.learningEnabled) {
    replyLines.push(
      '',
      'Kya main in pasand ko aapki "My Learning Preferences" mein future reels ke liye save kar doon? Neeche Approve ya Skip dabayein.'
    );
  } else if (proposals.length > 0 && !prefs.learningEnabled) {
    replyLines.push(
      '',
      'Note: Learning memory abhi paused hai, isliye yeh changes sirf current reel mein apply hue hain.'
    );
  }

  return {
    replyText: replyLines.join('\n'),
    reason: 'Applied deterministically via local ReelSuno rules — no external AI API used.',
    projectUpdater,
    actionsApplied: actions,
    pendingProposals: prefs.learningEnabled ? proposals : [],
  };
}
