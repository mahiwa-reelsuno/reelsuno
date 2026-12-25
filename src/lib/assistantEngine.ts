import type {
  AssistantActionApplied,
  AssistantExecutableSuggestion,
  AssistantMusicLink,
  AssistantMusicOption,
  AssistantShayariDraft,
  CreativePreferencesState,
  DashboardSection,
  FavoriteShayariItem,
  GlobalCreativeIntelligence,
  HindiSubtitleFont,
  IndividualCreativeMemory,
  KineticMotionType,
  MusicCategory,
  ParticleKind,
  PendingPreferenceProposal,
  ReelEmotion,
  ReelProject,
  ReelSlide,
  ReelTemplateId,
  RenderedDownloadItem,
  SavedAudioItem,
  SavedMusicTrackItem,
  ServerCapabilityStatus,
  SlideTransition,
  TextAlignment,
  TextAnimationStyle,
  UserFeedbackItem,
  VideoDuration,
  VideoResolution,
  VisualEffectsConfig,
  AssistantChatMessage,
} from '../types/reel';
import {
  EMOTION_PRESETS,
  REEL_TEMPLATES,
  buildRuleBasedScenePlan,
  detectEmotionFromText,
  getBuiltInTemplateById,
  scenePlanToSubtitleCues,
  splitShayariLines,
} from './creativeDirector';
import { buildKineticTypographyPlan } from './kineticDirector';
import {
  ROYALTY_FREE_LIBRARY,
  buildProjectMusicFromSelection,
  searchAndSelectBestMusic,
} from './musicEngine';
import { resolveMemoryAwareDirectorRecommendations } from './learningEngine';
import { answerWebsiteQuestion } from './websiteKnowledge';
import { getFirebaseIdToken, syncAiUsageSummaryToCloud } from './firebaseOptional';
import { createBlankProject } from './sampleTemplates';
import { apiFetch } from './api';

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

export interface TransparentDirectorSummary {
  detectedEmotion: ReelEmotion;
  emotionLabel: string;
  templateName: string;
  lighting: string;
  animation: string;
  particleType: string;
  anchorKeywords: string[];
  musicSummary: string;
  voiceSummary: string;
  reasons: string[];
}

export function getTransparentDirectorSummary(project: ReelProject): TransparentDirectorSummary {
  const detected = detectEmotionFromText(project.shayariText || '', project.emotion || 'romantic');
  const activeEmotion = project.emotion || detected.emotion;
  const preset = EMOTION_PRESETS[activeEmotion] || EMOTION_PRESETS.romantic;
  const tpl = getBuiltInTemplateById(project.reelTemplate || 'ai-auto', activeEmotion);

  const vfxActive: string[] = [];
  if (project.visualEffects?.lightSweep) vfxActive.push('Moving Light Sweep');
  if (project.visualEffects?.textReflection) vfxActive.push('Text Reflection');
  if (project.visualEffects?.lensFlare) vfxActive.push('Lens Flare');
  if (project.visualEffects?.lightRays) vfxActive.push('Light Rays');
  if (project.visualEffects?.glowBreathing) vfxActive.push('Glow Breathing');

  const anchorKeywords = Array.from(
    new Set([
      ...detected.matchedKeywords,
      ...(project.kineticPlan
        ? project.kineticPlan
            .flatMap((l) => l.words)
            .filter((w) => w.importance === 'anchor')
            .map((w) => w.word)
        : []),
    ])
  ).slice(0, 6);

  const hasVoice = Boolean(project.voiceover.audioDataUrl && project.voiceover.source !== 'none');
  const musicSummary =
    project.music.source === 'none'
      ? 'Muted'
      : `${project.music.title} (${project.music.detectedBpm || '~'} BPM · ${project.music.volume}% vol)`;
  const voiceSummary = hasVoice
    ? `${project.voiceover.label || 'Voice attached'} (${project.voiceover.detectedSegments?.length || 0} phrases · ${project.voiceover.volume}% vol)`
    : 'No voice track attached';

  const reasons: string[] = [
    detected.matchedKeywords.length > 0
      ? `Mood "${preset.label}" selected from Shayari words: ${detected.matchedKeywords.join(', ')}.`
      : `Using "${preset.label}" mood preset (${preset.labelHindi}).`,
    `Template "${tpl.name}" sets ${tpl.lighting.toLowerCase()} with ${tpl.particleType.replace('-', ' ')} particles.`,
    vfxActive.length > 0
      ? `Active visual layers: ${vfxActive.join(', ')}.`
      : `Text animation uses "${project.subtitleStyle.animation || tpl.animation}" with per-line motion variety.`,
    hasVoice
      ? `Voice clarity protected at ${project.voiceover.volume}% with auto-ducking over ${project.music.volume}% music.`
      : `Background music balanced at ${project.music.volume}% (${project.music.detectedBpm || 72} BPM).`,
  ];

  return {
    detectedEmotion: activeEmotion,
    emotionLabel: `${preset.emoji} ${preset.label} (${preset.labelHindi})`,
    templateName: project.reelTemplate === 'ai-auto' ? `AI Auto → ${tpl.name}` : tpl.name,
    lighting: tpl.lighting,
    animation: String(project.subtitleStyle.animation || tpl.animation),
    particleType: String(project.particleType || tpl.particleType),
    anchorKeywords,
    musicSummary,
    voiceSummary,
    reasons,
  };
}

export interface ActionExpectation {
  kind:
    | 'music_volume'
    | 'music_track'
    | 'music_muted'
    | 'voice_volume'
    | 'auto_duck'
    | 'visual_effect'
    | 'glow_color'
    | 'background_slide'
    | 'emotion'
    | 'template'
    | 'look_preset'
    | 'font_size'
    | 'font_family'
    | 'text_align'
    | 'text_animation'
    | 'particle_type'
    | 'duration'
    | 'transition'
    | 'timeline_sync';
  expectedValue?: unknown;
  beforeValue?: unknown;
  vfxKey?: keyof VisualEffectsConfig;
  description: string;
}

export interface VerifiedActionResult {
  verified: boolean;
  nextProject: ReelProject;
  verifiedLabels: string[];
  failedChecks: string[];
}

export function verifyProjectActionOutcome(
  before: ReelProject,
  after: ReelProject,
  expectations: ActionExpectation[]
): { verified: boolean; verifiedLabels: string[]; failedChecks: string[] } {
  const verifiedLabels: string[] = [];
  const failedChecks: string[] = [];

  for (const exp of expectations) {
    switch (exp.kind) {
      case 'music_volume': {
        const expectedVol = Number(exp.expectedValue);
        const hasAudioSource = after.music.source !== 'none';
        if (after.music.volume === expectedVol && (expectedVol === 0 || hasAudioSource)) {
          verifiedLabels.push(exp.description);
        } else {
          failedChecks.push(exp.description);
        }
        break;
      }
      case 'music_track': {
        const expectedId = typeof exp.expectedValue === 'string' ? exp.expectedValue : undefined;
        const excludePrevId = typeof exp.beforeValue === 'string' ? exp.beforeValue : undefined;
        const hasSource = after.music.source === 'library' || after.music.source === 'uploaded';
        const hasTrackRef = Boolean(after.music.trackId || after.music.uploadedDataUrl);
        const hasTitle = Boolean(after.music.title && after.music.title !== 'No background music');
        const audibleVol = after.music.volume > 0;
        const matchesId = !expectedId || after.music.trackId === expectedId;
        const changedTrack = !excludePrevId || after.music.trackId !== excludePrevId;
        if (hasSource && hasTrackRef && hasTitle && audibleVol && matchesId && changedTrack) {
          verifiedLabels.push(exp.description);
        } else {
          failedChecks.push(exp.description);
        }
        break;
      }
      case 'music_muted': {
        if (after.music.source === 'none' || after.music.volume === 0) {
          verifiedLabels.push(exp.description);
        } else {
          failedChecks.push(exp.description);
        }
        break;
      }
      case 'voice_volume': {
        const expectedVol = Number(exp.expectedValue);
        if (after.voiceover.source !== 'none' && after.voiceover.volume === expectedVol) {
          verifiedLabels.push(exp.description);
        } else {
          failedChecks.push(exp.description);
        }
        break;
      }
      case 'auto_duck': {
        if (after.music.autoDuckWhenVoicePlays === Boolean(exp.expectedValue)) {
          verifiedLabels.push(exp.description);
        } else {
          failedChecks.push(exp.description);
        }
        break;
      }
      case 'visual_effect': {
        if (exp.vfxKey) {
          const actualVal = Boolean(after.visualEffects?.[exp.vfxKey]);
          if (actualVal === Boolean(exp.expectedValue)) {
            verifiedLabels.push(exp.description);
          } else {
            failedChecks.push(exp.description);
          }
        }
        break;
      }
      case 'glow_color': {
        if (after.subtitleStyle.glowColor === exp.expectedValue) {
          verifiedLabels.push(exp.description);
        } else {
          failedChecks.push(exp.description);
        }
        break;
      }
      case 'background_slide': {
        const prevSlide = before.slides[0];
        const nextSlide = after.slides[0];
        const changed =
          Boolean(nextSlide) &&
          (nextSlide.id !== prevSlide?.id ||
            nextSlide.name !== prevSlide?.name ||
            nextSlide.imageUrl !== prevSlide?.imageUrl ||
            after.reelTemplate !== before.reelTemplate);
        if (changed) {
          verifiedLabels.push(exp.description);
        } else {
          failedChecks.push(exp.description);
        }
        break;
      }
      case 'emotion': {
        if (after.emotion === exp.expectedValue) {
          verifiedLabels.push(exp.description);
        } else {
          failedChecks.push(exp.description);
        }
        break;
      }
      case 'template': {
        if (after.reelTemplate === exp.expectedValue && after.slides.length > 0) {
          verifiedLabels.push(exp.description);
        } else {
          failedChecks.push(exp.description);
        }
        break;
      }
      case 'look_preset': {
        const hasEmotion = after.emotion === exp.expectedValue;
        const hasSlides = after.slides.length > 0;
        const timelineSynced =
          !after.shayariText.trim() ||
          ((after.scenePlan?.length || 0) > 0 && after.subtitles.length > 0);
        if (hasEmotion && hasSlides && timelineSynced) {
          verifiedLabels.push(exp.description);
        } else {
          failedChecks.push(exp.description);
        }
        break;
      }
      case 'font_size': {
        if (after.subtitleStyle.fontSize === exp.expectedValue) {
          verifiedLabels.push(exp.description);
        } else {
          failedChecks.push(exp.description);
        }
        break;
      }
      case 'font_family': {
        if (after.subtitleStyle.fontFamily === exp.expectedValue) {
          verifiedLabels.push(exp.description);
        } else {
          failedChecks.push(exp.description);
        }
        break;
      }
      case 'text_align': {
        if (after.subtitleStyle.textAlign === exp.expectedValue) {
          verifiedLabels.push(exp.description);
        } else {
          failedChecks.push(exp.description);
        }
        break;
      }
      case 'text_animation': {
        if (after.subtitleStyle.animation === exp.expectedValue) {
          verifiedLabels.push(exp.description);
        } else {
          failedChecks.push(exp.description);
        }
        break;
      }
      case 'particle_type': {
        if (after.particleType === exp.expectedValue) {
          verifiedLabels.push(exp.description);
        } else {
          failedChecks.push(exp.description);
        }
        break;
      }
      case 'duration': {
        if (after.duration === exp.expectedValue) {
          verifiedLabels.push(exp.description);
        } else {
          failedChecks.push(exp.description);
        }
        break;
      }
      case 'transition': {
        if (after.globalTransition === exp.expectedValue) {
          verifiedLabels.push(exp.description);
        } else {
          failedChecks.push(exp.description);
        }
        break;
      }
      case 'timeline_sync': {
        const synced =
          !after.shayariText.trim() ||
          ((after.scenePlan?.length || 0) > 0 && after.subtitles.length > 0);
        if (synced) {
          verifiedLabels.push(exp.description);
        } else {
          failedChecks.push(exp.description);
        }
        break;
      }
    }
  }

  return {
    verified: failedChecks.length === 0,
    verifiedLabels,
    failedChecks,
  };
}

export function executeAndVerifyProjectUpdate(
  baseProject: ReelProject,
  updater: (prev: ReelProject) => ReelProject,
  expectations: ActionExpectation[] = []
): VerifiedActionResult {
  const computed = updater(baseProject);
  const normalized: ReelProject = {
    ...computed,
    isDemo: false,
    updatedAt: new Date().toISOString(),
  };

  if (expectations.length === 0) {
    const didMutate =
      JSON.stringify({
        shayariText: baseProject.shayariText,
        emotion: baseProject.emotion,
        reelTemplate: baseProject.reelTemplate,
        particleType: baseProject.particleType,
        effectIntensity: baseProject.effectIntensity,
        globalTransition: baseProject.globalTransition,
        duration: baseProject.duration,
        visualEffects: baseProject.visualEffects,
        music: baseProject.music,
        voiceover: baseProject.voiceover,
        subtitleStyle: baseProject.subtitleStyle,
        slides: baseProject.slides,
        subtitles: baseProject.subtitles,
      }) !==
      JSON.stringify({
        shayariText: normalized.shayariText,
        emotion: normalized.emotion,
        reelTemplate: normalized.reelTemplate,
        particleType: normalized.particleType,
        effectIntensity: normalized.effectIntensity,
        globalTransition: normalized.globalTransition,
        duration: normalized.duration,
        visualEffects: normalized.visualEffects,
        music: normalized.music,
        voiceover: normalized.voiceover,
        subtitleStyle: normalized.subtitleStyle,
        slides: normalized.slides,
        subtitles: normalized.subtitles,
      });
    return {
      verified: didMutate,
      nextProject: normalized,
      verifiedLabels: didMutate ? ['Updated active reel'] : [],
      failedChecks: didMutate ? [] : ['No editor property changed'],
    };
  }

  const check = verifyProjectActionOutcome(baseProject, normalized, expectations);
  return {
    verified: check.verified,
    nextProject: normalized,
    verifiedLabels: check.verifiedLabels,
    failedChecks: check.failedChecks,
  };
}

export interface AssistantResponse {
  replyText: string;
  reason?: string;
  projectUpdater?: (prev: ReelProject) => ReelProject;
  actionExpectations?: ActionExpectation[];
  actionsApplied: AssistantActionApplied[];
  pendingProposals: PendingPreferenceProposal[];
  failedParts?: string[];
  addedEffects?: string[];
  removedEffects?: string[];
  musicLinks?: AssistantMusicLink[];
  musicSearchResults?: AssistantMusicOption[];
  suggestedAction?: AssistantExecutableSuggestion;
  shayariDraft?: AssistantShayariDraft;
  createNewReelDraft?: AssistantShayariDraft;
  providerLabel?: string;
  navigationTarget?: DashboardSection;
  isError?: boolean;
  retryText?: string;
}

export interface CompanionContext {
  project: ReelProject;
  preferences: CreativePreferencesState;
  individualMemory?: IndividualCreativeMemory | null;
  globalIntelligence?: GlobalCreativeIntelligence | null;
  projects: ReelProject[];
  downloads: RenderedDownloadItem[];
  savedAudio: SavedAudioItem[];
  savedMusicTracks: SavedMusicTrackItem[];
  favorites: FavoriteShayariItem[];
  feedbackList: UserFeedbackItem[];
  history: AssistantChatMessage[];
  conversationId?: string;
  activeSection: DashboardSection;
  studioPanelMode: 'default' | 'timeline' | 'export';
  currentTime: number;
  uid: string | null;
  capabilities: ServerCapabilityStatus;
  onCapabilitiesDetected?: (caps: ServerCapabilityStatus) => void;
}

export type UserLangStyle = 'hindi' | 'hinglish' | 'english';

export function detectUserLanguageStyle(text: string): UserLangStyle {
  if (/[\u0900-\u097F]/.test(text)) return 'hindi';
  const low = text.toLowerCase();
  if (
    /\b(karo|kardo|kar do|kya|meri|mera|mere|pichli|pichle|pehle|kaunsa|kaunsi|chahiye|lagao|laga|badhao|badha|kam|hatao|banayi|banaya|achha|accha|nahi|sirf|thoda|tumne|aap|kahan|kaise|aur|par|mein|neeche|uppar|dikhao|likho|likh|batao|rahega|the|thi|tha|hai|hain|ho)\b/.test(
      low
    )
  ) {
    return 'hinglish';
  }
  return 'english';
}

function resolveCurrentLineIndex(project: ReelProject, currentTimeSec: number, lowInput: string): {
  requestedExplicit: number | null;
  targetIndex: number;
  totalLines: number;
} {
  const lines = splitShayariLines(project.shayariText || '');
  const totalLines = lines.length;
  if (totalLines === 0) {
    return { requestedExplicit: null, targetIndex: 0, totalLines: 0 };
  }

  const numMatch = lowInput.match(/\bline\s*(\d+)\b/);
  if (numMatch) {
    const requested = Number(numMatch[1]);
    return {
      requestedExplicit: requested,
      targetIndex: Math.max(0, Math.min(totalLines - 1, requested - 1)),
      totalLines,
    };
  }
  if (/\b(pehli|first)\s+line\b/.test(lowInput)) {
    return { requestedExplicit: 1, targetIndex: 0, totalLines };
  }
  if (/\b(doosri|dusri|second)\s+line\b/.test(lowInput)) {
    return { requestedExplicit: 2, targetIndex: 1, totalLines };
  }
  if (/\b(teesri|tisri|third)\s+line\b/.test(lowInput)) {
    return { requestedExplicit: 3, targetIndex: 2, totalLines };
  }
  if (/\b(aakhiri|last)\s+line\b/.test(lowInput)) {
    return { requestedExplicit: totalLines, targetIndex: totalLines - 1, totalLines };
  }

  // Default to active line at preview currentTime
  if (project.subtitles.length > 0) {
    const activeIdx = project.subtitles.findIndex(
      (s) => currentTimeSec >= s.startTime && currentTimeSec <= s.endTime
    );
    if (activeIdx >= 0 && activeIdx < totalLines) {
      return { requestedExplicit: null, targetIndex: activeIdx, totalLines };
    }
  }
  return { requestedExplicit: null, targetIndex: 0, totalLines };
}

function mapAnimationToKineticMotion(anim: TextAnimationStyle): KineticMotionType {
  switch (anim) {
    case 'fade':
      return 'fade';
    case 'blur-reveal':
      return 'blur-focus';
    case 'letter-by-letter':
      return 'letter-reveal';
    case 'typewriter':
      return 'type-reveal';
    case 'cinematic-zoom':
    case '3d-pop':
      return 'zoom-in';
    case 'floating':
      return 'float';
    case 'beat-sync':
      return 'beat-pulse';
    case 'light-sweep':
    case 'text-shine':
      return 'flowing-drift';
    default:
      return 'soft-reveal';
  }
}

export function processCreativeAssistantCommand(
  rawInput: string,
  project: ReelProject,
  prefs: CreativePreferencesState,
  currentTimeSec = 0,
  savedMusicTracks: SavedMusicTrackItem[] = []
): AssistantResponse {
  const input = rawInput.trim();
  const low = input.toLowerCase();
  const lang = detectUserLanguageStyle(input);
  const actions: AssistantActionApplied[] = [];
  const expectations: ActionExpectation[] = [];
  const failedParts: string[] = [];
  const addedEffects: string[] = [];
  const removedEffects: string[] = [];

  // 0A. Explicit track selection (`apply studio track <id>`)
  const studioTrackMatch = low.match(/^apply studio track ([a-z0-9-]+)$/);
  if (studioTrackMatch) {
    const targetId = studioTrackMatch[1];
    const libTrack = ROYALTY_FREE_LIBRARY.find((t) => t.id === targetId);
    const savedTrack = savedMusicTracks.find((t) => t.id === targetId);
    if (!libTrack && !savedTrack) {
      return {
        replyText:
          lang === 'english'
            ? 'That track could not be found in the built-in or saved library.'
            : 'Yeh track built-in ya saved library mein nahi mila.',
        actionsApplied: [],
        pendingProposals: [],
        failedParts: ['Unknown track ID'],
      };
    }
    const selectionMatch = libTrack
      ? {
          id: libTrack.id,
          title: `${libTrack.titleHindi} · ${libTrack.title}`,
          category: libTrack.category,
          bpm: libTrack.bpm,
          source: 'library' as const,
          score: 100,
          reason: `${libTrack.category} (${libTrack.bpm} BPM)`,
          libraryTrack: libTrack,
        }
      : {
          id: savedTrack!.id,
          title: savedTrack!.title,
          category: savedTrack!.mood,
          bpm: savedTrack!.detectedBpm || 72,
          source: 'saved' as const,
          score: 100,
          reason: `${savedTrack!.mood}`,
          savedTrack: savedTrack!,
        };

    const nextMusicState = buildProjectMusicFromSelection({
      selection: selectionMatch,
      durationSec: project.duration,
      baseMusic: project.music,
      hasVoiceover: project.voiceover.source !== 'none',
    });

    return {
      replyText:
        lang === 'english'
          ? `Attached "${selectionMatch.title}" (${selectionMatch.category}, ${selectionMatch.bpm} BPM) to your active reel.`
          : `Active reel mein "${selectionMatch.title}" (${selectionMatch.category}, ${selectionMatch.bpm} BPM) laga diya hai.`,
      projectUpdater: (prev) => ({
        ...prev,
        music: buildProjectMusicFromSelection({
          selection: selectionMatch,
          durationSec: prev.duration,
          baseMusic: prev.music,
          hasVoiceover: prev.voiceover.source !== 'none',
        }),
      }),
      actionExpectations: [
        {
          kind: 'music_track',
          expectedValue: nextMusicState.trackId,
          description: `Music track set to ${selectionMatch.title}`,
        },
      ],
      actionsApplied: [
        {
          id: `act-mtrack-${Date.now()}`,
          label: `Music set to ${selectionMatch.title}`,
          beforeValue: project.music.title,
          afterValue: selectionMatch.title,
        },
      ],
      pendingProposals: [],
    };
  }

  let nextEmotion: ReelEmotion | undefined;
  let nextTemplateId: ReelTemplateId | undefined;
  let nextParticle: ParticleKind | undefined;
  let nextMusicVol: number | undefined;
  let nextVoiceVol: number | undefined;
  let nextAutoDuck: boolean | undefined;
  let nextMusicState: ReelProject['music'] | undefined;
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
  let lineSpecificAnim: { lineIndex: number; anim: TextAnimationStyle } | undefined;
  const nextVisualEffects: Partial<VisualEffectsConfig> = {};
  let hasVisualEffectsChange = false;
  let triggerReplan = false;

  const isVolumeIntent =
    /(\d{1,3})\s*%/.test(low) ||
    /(kam|low|dheema|dhima|soft|quiet|down|halka|कम|धीमा|zyada|jada|badhao|badha|loud|up|tez|high|ज़्यादा|बढ़ा|mute|band|off|chup|silence|voice ke neeche|under voice|balance)/.test(
      low
    );

  const hasMusicNoun = /\b(music|song|songs|gaana|gana|bgm|audio|track|संगीत|गाना)\b/.test(low);

  // 1A. Music Search / Intelligent Selection / Change Track commands
  if (hasMusicNoun && !isVolumeIntent) {
    const isSearchBrowseOnly =
      /\b(search|dhund|dhundho|find|browse|list|show|dikhao)\b/.test(low) &&
      !/\b(lagao|laga|apply|select|choose|pick|set|change|badlo|badal|switch|replace|chahiye)\b/.test(
        low
      );
    const isTrackChange =
      /\b(change|badlo|badal|switch|replace|another|doosra|dusra|naya|new|next)\b/.test(low);
    const isTrackSelection =
      isTrackChange ||
      /\b(lagao|laga|apply|select|choose|pick|set|chahiye|add|play|fit|best|suitable|matching)\b/.test(
        low
      );

    if (isSearchBrowseOnly || isTrackSelection) {
      const outcome = searchAndSelectBestMusic({
        query: input,
        shayariText: project.shayariText,
        emotion: project.emotion,
        savedMusicTracks,
        excludeTrackId: isTrackChange ? project.music.trackId : undefined,
      });

      const toOptions = (list: typeof outcome.matches): AssistantMusicOption[] =>
        list.map((m) => ({
          id: m.id,
          title: m.title,
          category: m.category,
          bpm: m.bpm,
          source: m.source,
          reason: m.reason,
        }));

      if (!outcome.matched || !outcome.bestMatch) {
        const availableNames = outcome.fallbackTracks
          .slice(0, 4)
          .map((t) => `${t.title} (${t.category})`)
          .join(', ');
        return {
          replyText:
            lang === 'english'
              ? `No exact matching track was found in the local royalty-free library for that request. Available tracks you can pick from: ${availableNames}.`
              : `Aapki request ke liye local library mein exact matching track nahi mila. Yeh tracks available hain: ${availableNames}.`,
          actionsApplied: [],
          pendingProposals: [],
          musicSearchResults: toOptions(outcome.fallbackTracks),
        };
      }

      if (isSearchBrowseOnly) {
        return {
          replyText:
            lang === 'english'
              ? `Found ${outcome.matches.length} matching track(s) in your royalty-free library:`
              : `Local library mein ${outcome.matches.length} matching track(s) mile hain:`,
          actionsApplied: [],
          pendingProposals: [],
          musicSearchResults: toOptions(outcome.matches),
        };
      }

      // Apply the best matched track directly to the reel & timeline
      const chosen = outcome.bestMatch;
      nextMusicState = buildProjectMusicFromSelection({
        selection: chosen,
        durationSec: project.duration,
        baseMusic: project.music,
        hasVoiceover: project.voiceover.source !== 'none',
      });
      actions.push({
        id: `act-mtrack-${Date.now()}`,
        label: `Music set to "${chosen.title}" (${chosen.category}, ${chosen.bpm} BPM)`,
        beforeValue: project.music.title,
        afterValue: chosen.title,
      });
      expectations.push({
        kind: 'music_track',
        expectedValue: nextMusicState.trackId,
        beforeValue: isTrackChange ? project.music.trackId : undefined,
        description: `Music track set to ${chosen.title}`,
      });
    }
  }

  // 1B. Music volume / duck under voice commands
  if (/(voice ke neeche|under voice|music ko voice|balance)/.test(low)) {
    nextAutoDuck = true;
    nextVoiceVol = Math.max(110, project.voiceover.volume || 100);
    nextMusicVol = Math.min(34, project.music.volume || 34);
    actions.push({
      id: `act-duck-${Date.now()}`,
      label: `Auto-ducking enabled: Music ${nextMusicVol}%, Voice ${nextVoiceVol}%`,
      beforeValue: `Music ${project.music.volume}%`,
      afterValue: `Music ${nextMusicVol}%`,
    });
    expectations.push(
      {
        kind: 'auto_duck',
        expectedValue: true,
        description: 'Auto-ducking enabled',
      },
      {
        kind: 'music_volume',
        expectedValue: nextMusicVol,
        description: `Music volume set to ${nextMusicVol}%`,
      }
    );
    if (project.voiceover.source === 'none') {
      failedParts.push(
        lang === 'english'
          ? 'Note: No voice audio is uploaded yet — upload one in Voice Upload so ducking takes effect.'
          : 'Note: Abhi koi voice file upload nahi hai — Voice Upload tab mein awaaz jodein tabhi ducking sunai degi.'
      );
    }
  } else if (hasMusicNoun && isVolumeIntent) {
    const pctMatch = low.match(/(\d{1,3})\s*%/);
    if (pctMatch) {
      const clamped = Math.max(0, Math.min(100, Number(pctMatch[1])));
      nextMusicVol = clamped;
      actions.push({
        id: `act-mvol-${Date.now()}`,
        label: `Music volume set to ${clamped}%`,
        beforeValue: `${project.music.volume}%`,
        afterValue: `${clamped}%`,
      });
      expectations.push({
        kind: clamped === 0 ? 'music_muted' : 'music_volume',
        expectedValue: clamped,
        description: `Music volume set to ${clamped}%`,
      });
    } else if (/(kam|low|dheema|dhima|soft|quiet|down|halka|कम|धीमा)/.test(low)) {
      nextMusicVol = Math.max(10, project.music.volume - 16);
      actions.push({
        id: `act-mvol-${Date.now()}`,
        label: `Music volume reduced to ${nextMusicVol}%`,
        beforeValue: `${project.music.volume}%`,
        afterValue: `${nextMusicVol}%`,
      });
      expectations.push({
        kind: 'music_volume',
        expectedValue: nextMusicVol,
        description: `Music volume reduced to ${nextMusicVol}%`,
      });
    } else if (/(zyada|jada|badhao|badha|loud|up|tez|high|ज़्यादा|बढ़ा)/.test(low)) {
      nextMusicVol = Math.min(95, project.music.volume + 16);
      actions.push({
        id: `act-mvol-${Date.now()}`,
        label: `Music volume raised to ${nextMusicVol}%`,
        beforeValue: `${project.music.volume}%`,
        afterValue: `${nextMusicVol}%`,
      });
      expectations.push({
        kind: 'music_volume',
        expectedValue: nextMusicVol,
        description: `Music volume raised to ${nextMusicVol}%`,
      });
    } else if (/(mute|band|off|chup|silence)/.test(low)) {
      nextMusicVol = 0;
      actions.push({
        id: `act-mvol-mute-${Date.now()}`,
        label: 'Music muted (0%)',
        beforeValue: `${project.music.volume}%`,
        afterValue: '0%',
      });
      expectations.push({
        kind: 'music_muted',
        expectedValue: 0,
        description: 'Music muted',
      });
    }
    if (nextMusicVol !== undefined && project.music.source === 'none' && nextMusicVol > 0) {
      return {
        replyText:
          lang === 'english'
            ? 'No music track is attached to this reel yet. Pick one below or ask me to add mood music first.'
            : 'Abhi is reel mein koi music track nahi laga hai. Pehle mood music lagane ke liye bolein ya neeche se ek track chunein.',
        actionsApplied: [],
        pendingProposals: [],
        musicSearchResults: searchAndSelectBestMusic({
          shayariText: project.shayariText,
          emotion: project.emotion,
          savedMusicTracks,
        }).fallbackTracks.map((m) => ({
          id: m.id,
          title: m.title,
          category: m.category,
          bpm: m.bpm,
          source: m.source,
          reason: m.reason,
        })),
      };
    }
  }

  // 2. Voice volume commands
  if (/(voice|awaaz|awaz|आवाज़|आवाज)/.test(low) && !/(voice ke neeche|under voice|music ko voice)/.test(low)) {
    const pctMatch = low.match(/voice[^0-9]*(\d{1,3})\s*%/);
    if (pctMatch) {
      const clamped = Math.max(20, Math.min(150, Number(pctMatch[1])));
      nextVoiceVol = clamped;
      actions.push({
        id: `act-vvol-${Date.now()}`,
        label: `Voice volume set to ${clamped}%`,
        beforeValue: `${project.voiceover.volume}%`,
        afterValue: `${clamped}%`,
      });
    } else if (/(badhao|badha|loud|clear|saaf|zyada|up|tez|तेज़|बढ़ा|साफ़)/.test(low)) {
      nextVoiceVol = Math.min(145, (project.voiceover.volume || 100) + 15);
      actions.push({
        id: `act-vvol-${Date.now()}`,
        label: `Voice volume raised to ${nextVoiceVol}%`,
        beforeValue: `${project.voiceover.volume}%`,
        afterValue: `${nextVoiceVol}%`,
      });
    } else if (/(kam|low|dheema|dhima|soft|down|कम)/.test(low)) {
      nextVoiceVol = Math.max(40, (project.voiceover.volume || 100) - 15);
      actions.push({
        id: `act-vvol-${Date.now()}`,
        label: `Voice volume lowered to ${nextVoiceVol}%`,
        beforeValue: `${project.voiceover.volume}%`,
        afterValue: `${nextVoiceVol}%`,
      });
    }
    if (nextVoiceVol !== undefined && project.voiceover.source === 'none') {
      failedParts.push(
        lang === 'english'
          ? 'Note: No voice recording is attached yet — upload your voice in Voice Upload first.'
          : 'Note: Abhi koi voice upload nahi hai — pehle Voice Upload mein apni awaaz lagayein.'
      );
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
    } else if (/(chota|chhota|small|smaller|छोटा)/.test(low)) {
      nextFontSize = Math.max(36, (project.subtitleStyle.fontSize || 54) - 8);
      actions.push({
        id: `act-fs-${Date.now()}`,
        label: `Text size reduced to ${nextFontSize}px`,
        beforeValue: `${project.subtitleStyle.fontSize}px`,
        afterValue: `${nextFontSize}px`,
      });
    }
  }

  // 4. Colors & Golden Glow
  if (/(golden|gold|sona|sunehra|सुनहरा|गोल्डन)/.test(low)) {
    const turnOff = /(hatao|remove|band|off|disable|मत|हटा)/.test(low) && !/(lagao|add|on|enable)/.test(low);
    if (turnOff) {
      nextVisualEffects.glowBreathing = false;
      hasVisualEffectsChange = true;
      removedEffects.push('vfx:glowBreathing');
      actions.push({ id: `act-gold-off-${Date.now()}`, label: 'Disabled Golden Glow' });
      expectations.push({
        kind: 'visual_effect',
        vfxKey: 'glowBreathing',
        expectedValue: false,
        description: 'Golden Glow disabled',
      });
    } else {
      nextGlowColor = '#FBBF24';
      nextHighlightColor = '#FDE047';
      nextAnimation = 'glow-breathing';
      nextVisualEffects.glowBreathing = true;
      hasVisualEffectsChange = true;
      addedEffects.push('vfx:glowBreathing');
      actions.push({
        id: `act-gold-${Date.now()}`,
        label: 'Applied Golden Glow',
      });
      expectations.push(
        {
          kind: 'glow_color',
          expectedValue: '#FBBF24',
          description: 'Golden glow color applied',
        },
        {
          kind: 'visual_effect',
          vfxKey: 'glowBreathing',
          expectedValue: true,
          description: 'Golden Glow effect active',
        }
      );
    }
  } else if (/(pink|gulabi|गुलाबी)/.test(low) && !/rose petal|template/.test(low)) {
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
      label: `Font set to ${nextFont}`,
      beforeValue: project.subtitleStyle.fontFamily,
      afterValue: nextFont,
    });
  }

  // 6. Alignment
  if (/\bleft\b|baayen|बाएँ/.test(low)) nextAlign = 'left';
  else if (/\bright\b|daayen|दाएँ/.test(low)) nextAlign = 'right';
  else if (/center|beech|बीच/.test(low)) nextAlign = 'center';
  if (nextAlign) {
    actions.push({ id: `act-align-${Date.now()}`, label: `Text alignment set to ${nextAlign}` });
  }

  // 7. Visual Effect Layers (Add OR Remove)
  const isRemovalIntent = /(hatao|hatado|hata do|remove|band karo|band kardo|off karo|disable|no |without|हटा)/.test(low);
  if (/light[- ]?sweep|sweep/.test(low)) {
    if (isRemovalIntent && !/(add|lagao|enable|on)/.test(low)) {
      nextVisualEffects.lightSweep = false;
      hasVisualEffectsChange = true;
      removedEffects.push('vfx:lightSweep');
      actions.push({ id: `act-vfx-sweep-off-${Date.now()}`, label: 'Removed Moving Light Sweep' });
    } else {
      nextAnimation = 'light-sweep';
      nextVisualEffects.lightSweep = true;
      hasVisualEffectsChange = true;
      addedEffects.push('vfx:lightSweep');
      actions.push({ id: `act-vfx-sweep-${Date.now()}`, label: 'Enabled Moving Light Sweep' });
    }
  }
  if (/shine|reflection/.test(low)) {
    if (isRemovalIntent && !/(add|lagao|enable|on)/.test(low)) {
      nextVisualEffects.textReflection = false;
      hasVisualEffectsChange = true;
      removedEffects.push('vfx:textReflection');
      actions.push({ id: `act-vfx-shine-off-${Date.now()}`, label: 'Removed Text Shine & Reflection' });
    } else {
      nextAnimation = 'text-shine';
      nextVisualEffects.textReflection = true;
      hasVisualEffectsChange = true;
      addedEffects.push('vfx:textReflection');
      actions.push({ id: `act-vfx-shine-${Date.now()}`, label: 'Enabled Text Shine & Reflection' });
    }
  }
  if (/lens[- ]?flare|flare/.test(low)) {
    if (isRemovalIntent && !/(add|lagao|enable|on)/.test(low)) {
      nextVisualEffects.lensFlare = false;
      hasVisualEffectsChange = true;
      removedEffects.push('vfx:lensFlare');
      if (project.particleType === 'lens-flare') nextParticle = 'none';
      actions.push({ id: `act-vfx-flare-off-${Date.now()}`, label: 'Removed Cinema Lens Flare' });
    } else {
      nextVisualEffects.lensFlare = true;
      hasVisualEffectsChange = true;
      nextParticle = 'lens-flare';
      addedEffects.push('vfx:lensFlare');
      actions.push({ id: `act-vfx-flare-${Date.now()}`, label: 'Enabled Cinema Lens Flare' });
    }
  }
  if (/light[- ]?rays|rays/.test(low)) {
    if (isRemovalIntent && !/(add|lagao|enable|on)/.test(low)) {
      nextVisualEffects.lightRays = false;
      hasVisualEffectsChange = true;
      removedEffects.push('vfx:lightRays');
      actions.push({ id: `act-vfx-rays-off-${Date.now()}`, label: 'Removed Atmospheric Light Rays' });
    } else {
      nextVisualEffects.lightRays = true;
      hasVisualEffectsChange = true;
      nextParticle = nextParticle || 'rays';
      addedEffects.push('vfx:lightRays');
      actions.push({ id: `act-vfx-rays-${Date.now()}`, label: 'Enabled Atmospheric Light Rays' });
    }
  }
  if (/glow breathing|breath/.test(low)) {
    if (isRemovalIntent && !/(add|lagao|enable|on)/.test(low)) {
      nextVisualEffects.glowBreathing = false;
      hasVisualEffectsChange = true;
      removedEffects.push('vfx:glowBreathing');
      actions.push({ id: `act-vfx-breath-off-${Date.now()}`, label: 'Disabled Glow Breathing' });
    } else {
      nextAnimation = 'glow-breathing';
      nextVisualEffects.glowBreathing = true;
      hasVisualEffectsChange = true;
      addedEffects.push('vfx:glowBreathing');
      actions.push({ id: `act-vfx-breath-${Date.now()}`, label: 'Enabled Soft Glow Breathing' });
    }
  }

  // 8. Text animation (Global OR Line-specific)
  let detectedAnimToken: TextAnimationStyle | undefined;
  if (/blur[- ]?reveal|blur/.test(low)) detectedAnimToken = 'blur-reveal';
  else if (/letter[- ]?by[- ]?letter|akshar|अक्षर-दर-अक्षर/.test(low)) detectedAnimToken = 'letter-by-letter';
  else if (/word[- ]?by[- ]?word|ek ek shabd/.test(low)) detectedAnimToken = 'word-by-word';
  else if (/typewriter|टाइपराइटर/.test(low)) detectedAnimToken = 'typewriter';
  else if (/neon|निऑन/.test(low)) detectedAnimToken = 'neon';
  else if (/\b3d\b|depth/.test(low)) detectedAnimToken = '3d-pop';
  else if (/float|फ़्लोट/.test(low)) detectedAnimToken = 'floating';
  else if (/beat[- ]sync/.test(low)) detectedAnimToken = 'beat-sync';
  else if (/particle reveal/.test(low)) {
    detectedAnimToken = 'particle-reveal';
    nextParticle = nextParticle || 'sparks';
  } else if (/cinematic zoom/.test(low)) detectedAnimToken = 'cinematic-zoom';
  else if (/\bfade\b|फ़ेड/.test(low) && !/transition/.test(low)) detectedAnimToken = 'fade';

  const targetsSpecificLine =
    /\b(is line|this line|current line|line\s*\d+|pehli line|doosri line|dusri line|teesri line|aakhiri line|last line)\b/.test(
      low
    );

  if (detectedAnimToken && targetsSpecificLine) {
    const lineRes = resolveCurrentLineIndex(project, currentTimeSec, low);
    if (lineRes.totalLines === 0) {
      failedParts.push(
        lang === 'english'
          ? 'Could not apply line animation because there is no Shayari text in the active reel yet.'
          : 'Line animation nahi lag paya kyunki active reel mein abhi koi shayari text nahi hai.'
      );
    } else if (
      lineRes.requestedExplicit !== null &&
      (lineRes.requestedExplicit < 1 || lineRes.requestedExplicit > lineRes.totalLines)
    ) {
      failedParts.push(
        lang === 'english'
          ? `Line ${lineRes.requestedExplicit} does not exist (active Shayari has ${lineRes.totalLines} lines).`
          : `Line ${lineRes.requestedExplicit} available nahi hai (aapki shayari mein sirf ${lineRes.totalLines} lines hain).`
      );
    } else {
      lineSpecificAnim = { lineIndex: lineRes.targetIndex, anim: detectedAnimToken };
      actions.push({
        id: `act-line-anim-${Date.now()}`,
        label: `Line ${lineRes.targetIndex + 1} animation set to ${detectedAnimToken}`,
      });
    }
  } else if (detectedAnimToken) {
    nextAnimation = detectedAnimToken;
    actions.push({ id: `act-anim-${Date.now()}`, label: `Text animation set to ${detectedAnimToken}` });
  }

  // 9. Explicit Particle Controls (Reduce / Remove / Add)
  const particleMentioned = /particle|petals|rose petals|rain|mist|embers|broken glass|dust|smoke|spark|fireflies|bokeh|fog/.test(low);
  if (particleMentioned) {
    if (/(hatao|hatado|hata do|remove|band|off|none|clear)/.test(low)) {
      if (project.particleType && project.particleType !== 'none') {
        removedEffects.push(`particle:${project.particleType}`);
      }
      nextParticle = 'none';
      actions.push({
        id: `act-part-none-${Date.now()}`,
        label: 'Removed particles',
        beforeValue: project.particleType || 'none',
        afterValue: 'none',
      });
    } else if (/(kam|halka|soft|reduce|less|low|कम)/.test(low)) {
      nextEffectIntensity = Math.max(20, (project.effectIntensity ?? 75) - 25);
      actions.push({
        id: `act-part-less-${Date.now()}`,
        label: `Particle & effect intensity reduced to ${nextEffectIntensity}%`,
        beforeValue: `${project.effectIntensity ?? 75}%`,
        afterValue: `${nextEffectIntensity}%`,
      });
    } else if (/dust|धूल/.test(low)) {
      nextParticle = 'dust';
      addedEffects.push('particle:dust');
      actions.push({ id: `act-part-dust-${Date.now()}`, label: 'Added Dust particles' });
    } else if (/smoke|धुआँ/.test(low)) {
      nextParticle = 'smoke';
      addedEffects.push('particle:smoke');
      actions.push({ id: `act-part-smoke-${Date.now()}`, label: 'Added Smoke particles' });
    } else if (/spark|चिंगारी/.test(low)) {
      nextParticle = 'sparks';
      addedEffects.push('particle:sparks');
      actions.push({ id: `act-part-sparks-${Date.now()}`, label: 'Added Spark particles' });
    } else if (/firefl/.test(low)) {
      nextParticle = 'fireflies';
      addedEffects.push('particle:fireflies');
      actions.push({ id: `act-part-ff-${Date.now()}`, label: 'Added Fireflies particles' });
    } else if (/bokeh/.test(low)) {
      nextParticle = 'bokeh';
      addedEffects.push('particle:bokeh');
      actions.push({ id: `act-part-bk-${Date.now()}`, label: 'Added Warm Bokeh particles' });
    } else if (/fog/.test(low)) {
      nextParticle = 'fog';
      addedEffects.push('particle:fog');
      actions.push({ id: `act-part-fog-${Date.now()}`, label: 'Added Moody Fog particles' });
    } else if (/mist/.test(low)) {
      nextParticle = 'mist';
      addedEffects.push('particle:mist');
      actions.push({ id: `act-part-mist-${Date.now()}`, label: 'Added Soft Mist particles' });
    } else if (/ember/.test(low)) {
      nextParticle = 'embers';
      addedEffects.push('particle:embers');
      actions.push({ id: `act-part-emb-${Date.now()}`, label: 'Added Slow Embers particles' });
    }
  }

  // 10. Speed, Transitions, Duration, Emojis
  if (/(slow|dheere|dhire|धीरे)/.test(low) && /(speed|text|animation)/.test(low)) {
    nextAnimSpeed = 0.75;
    actions.push({ id: `act-spd-${Date.now()}`, label: 'Animation speed slowed (0.75x)' });
  } else if (/(fast|tez|तेज़|quick)/.test(low) && /(speed|text|animation)/.test(low)) {
    nextAnimSpeed = 1.35;
    actions.push({ id: `act-spd-${Date.now()}`, label: 'Animation speed increased (1.35x)' });
  }

  if (/slide[- ]?up/.test(low)) nextTransition = 'slide-up';
  else if (/zoom[- ]?dissolve/.test(low)) nextTransition = 'zoom-dissolve';
  else if (/soft[- ]?flash/.test(low)) nextTransition = 'soft-flash';
  else if (/crossfade/.test(low)) nextTransition = 'crossfade';
  if (nextTransition) {
    actions.push({ id: `act-tr-${Date.now()}`, label: `Transition set to ${nextTransition}` });
  }

  if (/\b15\s*(s|sec|second)/.test(low)) nextDuration = 15;
  else if (/\b30\s*(s|sec|second)/.test(low)) nextDuration = 30;
  else if (/\b45\s*(s|sec|second)/.test(low)) nextDuration = 45;
  else if (/\b60\s*(s|sec|second)/.test(low)) nextDuration = 60;
  if (nextDuration) {
    actions.push({ id: `act-dur-${Date.now()}`, label: `Duration set to ${nextDuration}s` });
  }

  if (/emoji/.test(low)) {
    nextUseEmojis = !/(band|hata|no|off|remove|without|मत|हटा)/.test(low);
    actions.push({
      id: `act-em-${Date.now()}`,
      label: nextUseEmojis ? 'Enabled emotion emojis' : 'Removed emojis',
    });
  }

  // 11A. Match Built-in Templates by exact name or id
  for (const tpl of REEL_TEMPLATES) {
    const idSpaced = tpl.id.replace(/-/g, ' ');
    if (low.includes(tpl.name.toLowerCase()) || low.includes(idSpaced) || low.includes(tpl.id)) {
      nextTemplateId = tpl.id;
      nextEmotion = tpl.emotion;
      nextParticle = nextParticle ?? tpl.particleType;
      nextAnimation = nextAnimation ?? tpl.animation;
      nextFont = nextFont ?? tpl.fontFamily;
      nextGlowColor = nextGlowColor ?? tpl.glowColor;
      nextHighlightColor = nextHighlightColor ?? tpl.highlightColor;
      nextTextColor = nextTextColor ?? tpl.textColor;
      nextTransition = nextTransition ?? tpl.transition;
      triggerReplan = true;
      actions.push({
        id: `act-tpl-${Date.now()}`,
        label: `Applied "${tpl.name}" template`,
        beforeValue: project.reelTemplate || 'ai-auto',
        afterValue: tpl.id,
      });
      break;
    }
  }

  // Honest check if user named a non-existent template with "template apply karo"
  if (!nextTemplateId && /\btemplate\b/.test(low) && /(apply|lagao|use|set|chahiye)/.test(low) && !/kaunsa|which|recommend|suggest/.test(low)) {
    const sampleTpls = REEL_TEMPLATES.slice(0, 6).map((t) => t.name).join(', ');
    failedParts.push(
      lang === 'english'
        ? `Requested template was not found. Available templates include: ${sampleTpls}.`
        : `Aapka bataya hua template available nahi hai. Kuch built-in templates: ${sampleTpls}.`
    );
  }

  // 11B. Match Mood / Look Preset ("Romantic look do")
  if (!nextEmotion && !particleMentioned && !hasMusicNoun) {
    const emotionKeys: ReelEmotion[] = [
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
      'spiritual',
      'mixed',
      'friendship',
      'devotional',
      'patriotic',
      'nature',
      'suspense',
      'funny',
    ];
    for (const em of emotionKeys) {
      const matchedAlias =
        new RegExp(`\\b${em}\\b`).test(low) ||
        (em === 'motivation' && /hausla|हौसला/.test(low)) ||
        (em === 'romantic' && /rose|गुलाब|रोमांटिक|pyaar|ishq/.test(low)) ||
        (em === 'sad' && /barish|बारिश|उदास/.test(low)) ||
        (em === 'anger' && /gussa|rage|fury|ग़ुस्सा/.test(low)) ||
        (em === 'hope' && /umeed|ummeed|उम्मीद|savera/.test(low)) ||
        (em === 'peace' && /sukoon|shanti|calm|सुकून/.test(low)) ||
        (em === 'nostalgia' && /yaad|memories|पुरानी|यादें/.test(low)) ||
        (em === 'spiritual' && /rooh|soul|रूहानी/.test(low)) ||
        (em === 'devotional' && /diya|bhakti|भक्ति|दीप/.test(low)) ||
        (em === 'friendship' && /dosti|दोस्ती|यारी/.test(low)) ||
        (em === 'heartbreak' && /broken glass|toota|टूटा/.test(low)) ||
        (em === 'attitude' && /अंदाज़|एटीट्यूड|tevar/.test(low));

      if (matchedAlias) {
        nextEmotion = em;
        triggerReplan = true;
        const preset = EMOTION_PRESETS[em];
        // Also select compatible mood music when user has not uploaded a custom track
        if (project.music.source !== 'uploaded') {
          const moodMusic = searchAndSelectBestMusic({
            emotion: em,
            preferredCategory: preset.musicCategory,
            shayariText: project.shayariText,
            savedMusicTracks,
          });
          if (moodMusic.bestMatch) {
            nextMusicState = buildProjectMusicFromSelection({
              selection: moodMusic.bestMatch,
              durationSec: project.duration,
              baseMusic: project.music,
              hasVoiceover: project.voiceover.source !== 'none',
            });
          }
        }
        actions.push({
          id: `act-emstyle-${Date.now()}`,
          label: `Applied ${preset.label} look${nextMusicState ? ` with "${nextMusicState.title}"` : ''}`,
          beforeValue: project.emotion || 'romantic',
          afterValue: em,
        });
        expectations.push({
          kind: 'look_preset',
          expectedValue: em,
          description: `${preset.label} look & timeline applied`,
        });
        break;
      }
    }
  } else if (!nextEmotion && particleMentioned && !/(kam|halka|soft|reduce|less|low|hatao|remove|band|off|none)/.test(low)) {
    if (/rose petal|petal/.test(low)) {
      nextParticle = 'rose-petals';
      addedEffects.push('particle:rose-petals');
      actions.push({ id: `act-part-rose-${Date.now()}`, label: 'Added Rose Petals particles' });
      expectations.push({ kind: 'particle_type', expectedValue: 'rose-petals', description: 'Rose Petals particles' });
    } else if (/rain/.test(low)) {
      nextParticle = 'rain';
      addedEffects.push('particle:rain');
      actions.push({ id: `act-part-rain-${Date.now()}`, label: 'Added Rain Streaks particles' });
      expectations.push({ kind: 'particle_type', expectedValue: 'rain', description: 'Rain particles' });
    }
  }

  // 11C. Visual slide background change (never fires on "Background music change karo")
  if (
    !nextTemplateId &&
    !hasMusicNoun &&
    /(background|backdrop|pichhe|wallpaper|bg)\b/.test(low) &&
    /(change|badal|badlo|new|naya|doosra|dusra|update|switch|karo|kardo)/.test(low)
  ) {
    const hasCustomMedia = project.slides.some(
      (s) => s.mediaType !== 'gradient' && !s.id.startsWith('demo-') && !s.id.startsWith('tpl-')
    );
    if (hasCustomMedia) {
      failedParts.push(
        lang === 'english'
          ? 'You have custom uploaded media on your slides. Pick or upload a new background in Templates & Effects so your upload is not overwritten.'
          : 'Aapki reel mein abhi custom photo/video lagi hai — Templates & Effects tab se naya background chunein ya upload karein.'
      );
    } else {
      const targetEmotion = nextEmotion ?? project.emotion ?? 'romantic';
      const candidates = REEL_TEMPLATES.filter((t) => t.id !== project.reelTemplate);
      const emotionMatch = candidates.filter((t) => t.emotion === targetEmotion);
      const pool = emotionMatch.length > 0 ? emotionMatch : candidates;
      const chosenTpl = pool[0] || REEL_TEMPLATES[0];
      if (chosenTpl) {
        nextTemplateId = chosenTpl.id;
        triggerReplan = true;
        actions.push({
          id: `act-bg-${Date.now()}`,
          label: `Background updated to "${chosenTpl.name}"`,
          beforeValue: project.reelTemplate || 'ai-auto',
          afterValue: chosenTpl.id,
        });
        expectations.push({
          kind: 'background_slide',
          expectedValue: chosenTpl.id,
          description: `Background updated to ${chosenTpl.name}`,
        });
      }
    }
  }

  // 12. General Effect intensity boost/reduce
  if (/(effect|glow|lighting|light)/.test(low) && nextEffectIntensity === undefined) {
    if (/(strong|zyada|heavy|intense|tez|बढ़ा|enhance)/.test(low)) {
      nextEffectIntensity = Math.min(100, (project.effectIntensity ?? 75) + 15);
      actions.push({ id: `act-eff-${Date.now()}`, label: `Effect intensity set to ${nextEffectIntensity}%` });
    } else if (/(soft|halka|subtle|kam|कम|हल्का)/.test(low) && !/music/.test(low)) {
      nextEffectIntensity = Math.max(20, (project.effectIntensity ?? 75) - 20);
      actions.push({ id: `act-eff-${Date.now()}`, label: `Effect intensity softened to ${nextEffectIntensity}%` });
    }
  }

  // If zero valid editor changes were extracted
  if (actions.length === 0) {
    return {
      replyText:
        failedParts.length > 0
          ? failedParts.join('\n')
          : lang === 'english'
            ? 'Tell me what you want to tweak — for example "Lower the music", "Add golden glow", "Change the background", or "Give it a romantic look".'
            : 'Batayein kya badalna hai — jaise "Music thoda kam karo", "Golden glow lagao", "Background change karo", ya "Romantic look do".',
      actionsApplied: [],
      pendingProposals: [],
      failedParts,
    };
  }

  const projectUpdater = (prev: ReelProject): ReelProject => {
    const duration = nextDuration ?? prev.duration;
    const chosenEmotion = nextEmotion ?? prev.emotion ?? 'romantic';
    const preset = EMOTION_PRESETS[chosenEmotion] || EMOTION_PRESETS.romantic;
    const tplDef = nextTemplateId ? getBuiltInTemplateById(nextTemplateId, chosenEmotion) : null;

    let nextSlides = prev.slides;
    const hasUserMedia = prev.slides.some(
      (s) => s.mediaType !== 'gradient' && !s.id.startsWith('demo-') && !s.id.startsWith('tpl-')
    );
    if (tplDef && !hasUserMedia) {
      const slide: ReelSlide = {
        id: `tpl-${tplDef.id}`,
        name: tplDef.name,
        imageUrl: tplDef.backdropUrl || '',
        mediaType: tplDef.backdropUrl ? 'image' : 'gradient',
        gradientColors: tplDef.gradientColors,
        duration,
        zoom: 1.06,
        panX: 0,
        panY: 0,
        fitMode: 'cover',
        effect: 'zoom-in',
        transition: tplDef.transition,
      };
      nextSlides = [slide];
    } else if (nextEmotion && !hasUserMedia) {
      const moodTpl = getBuiltInTemplateById('ai-auto', chosenEmotion);
      const slide: ReelSlide = {
        id: `tpl-mood-${chosenEmotion}`,
        name: preset.backgroundLabel,
        imageUrl: moodTpl.backdropUrl || '',
        mediaType: moodTpl.backdropUrl ? 'image' : 'gradient',
        gradientColors: preset.gradientColors,
        duration,
        zoom: 1.06,
        panX: 0,
        panY: 0,
        fitMode: 'cover',
        effect: 'zoom-in',
        transition: preset.transition,
      };
      nextSlides = [slide];
    }

    const activeMusic = nextMusicState ?? prev.music;
    let updated: ReelProject = {
      ...prev,
      duration,
      emotion: chosenEmotion,
      reelTemplate: nextTemplateId ?? prev.reelTemplate,
      slides: nextSlides,
      effectIntensity:
        nextEffectIntensity ??
        (tplDef ? tplDef.effectIntensity : triggerReplan ? preset.effectIntensity : prev.effectIntensity),
      particleType:
        nextParticle ?? (tplDef ? tplDef.particleType : triggerReplan ? preset.particleType : prev.particleType),
      visualEffects: hasVisualEffectsChange
        ? { ...(prev.visualEffects || {}), ...nextVisualEffects }
        : prev.visualEffects,
      globalTransition:
        nextTransition ??
        (tplDef ? tplDef.transition : triggerReplan ? preset.transition : prev.globalTransition),
      music: {
        ...activeMusic,
        volume: nextMusicVol ?? activeMusic.volume,
        autoDuckWhenVoicePlays: nextAutoDuck ?? activeMusic.autoDuckWhenVoicePlays,
      },
      voiceover: {
        ...prev.voiceover,
        volume: nextVoiceVol ?? prev.voiceover.volume,
      },
      subtitleStyle: {
        ...prev.subtitleStyle,
        fontFamily: nextFont ?? (tplDef ? tplDef.fontFamily : triggerReplan ? preset.fontFamily : prev.subtitleStyle.fontFamily),
        fontSize: nextFontSize ?? prev.subtitleStyle.fontSize,
        textColor: nextTextColor ?? (tplDef ? tplDef.textColor : prev.subtitleStyle.textColor),
        highlightColor: nextHighlightColor ?? (tplDef ? tplDef.highlightColor : triggerReplan ? preset.highlightColor : prev.subtitleStyle.highlightColor),
        glowColor: nextGlowColor ?? (tplDef ? tplDef.glowColor : triggerReplan ? preset.glowColor : prev.subtitleStyle.glowColor),
        textAlign: nextAlign ?? prev.subtitleStyle.textAlign,
        animation: nextAnimation ?? (tplDef ? tplDef.animation : triggerReplan ? preset.animation : prev.subtitleStyle.animation),
        animationSpeed: nextAnimSpeed ?? prev.subtitleStyle.animationSpeed,
        useEmojis: nextUseEmojis ?? prev.subtitleStyle.useEmojis,
      },
    };

    if ((triggerReplan || nextTemplateId) && prev.shayariText.trim()) {
      const scenes = buildRuleBasedScenePlan({
        shayariText: prev.shayariText,
        durationSec: duration,
        overrideEmotion: chosenEmotion,
        useAutoPerLine: !nextTemplateId,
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
      const kineticPlan = buildKineticTypographyPlan({
        shayariText: prev.shayariText,
        durationSec: duration,
        overrideEmotion: chosenEmotion,
        audioAnalysis: prev.audioAnalysis,
        speechSegments: prev.voiceover.detectedSegments,
        speakingWpm: prev.voiceover.speakingWpm,
        voiceStartOffsetSec: prev.voiceover.startOffsetSec ?? 0,
      });
      updated = {
        ...updated,
        scenePlan: scenes,
        kineticPlan,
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
        slides: updated.slides.map((s) => ({ ...s, transition: nextTransition! })),
      };
    }

    // Apply line-specific animation update on kineticPlan, scenePlan, and subtitles
    if (lineSpecificAnim) {
      const { lineIndex, anim } = lineSpecificAnim;
      const baseScenes =
        updated.scenePlan && updated.scenePlan.length > 0
          ? updated.scenePlan
          : buildRuleBasedScenePlan({
              shayariText: updated.shayariText,
              durationSec: updated.duration,
              overrideEmotion: updated.emotion,
              preferences: prefs,
            });
      const baseKinetic =
        updated.kineticPlan && updated.kineticPlan.length > 0
          ? updated.kineticPlan
          : buildKineticTypographyPlan({
              shayariText: updated.shayariText,
              durationSec: updated.duration,
              overrideEmotion: updated.emotion,
            });
      const baseSubs =
        updated.subtitles && updated.subtitles.length > 0
          ? updated.subtitles
          : scenePlanToSubtitleCues(baseScenes, updated.duration);

      const targetMotion = mapAnimationToKineticMotion(anim);
      updated = {
        ...updated,
        scenePlan: baseScenes.map((s, idx) =>
          idx === lineIndex ? { ...s, animation: anim } : s
        ),
        subtitles: baseSubs.map((sub, idx) =>
          idx === lineIndex ? { ...sub, animation: anim } : sub
        ),
        kineticPlan: baseKinetic.map((kl, idx) =>
          idx === lineIndex
            ? {
                ...kl,
                words: kl.words.map((w) => ({ ...w, motionType: targetMotion, stillHold: false })),
              }
            : kl
        ),
      };
    }

    return updated;
  };

  // Natural conversational confirmation (not robotic "Done! 1 change applied")
  let replyText = '';
  if (actions.length === 1) {
    replyText =
      lang === 'english'
        ? `Updated: ${actions[0].label}.`
        : `Ho gaya — ${actions[0].label}.`;
  } else {
    replyText =
      lang === 'english'
        ? `Applied these changes to your reel:\n• ${actions.map((a) => a.label).join('\n• ')}`
        : `Yeh changes aapki reel mein apply kar diye hain:\n• ${actions.map((a) => a.label).join('\n• ')}`;
  }

  if (failedParts.length > 0) {
    replyText += `\n\n${failedParts.join('\n')}`;
  }

  return {
    replyText,
    projectUpdater,
    actionExpectations: expectations,
    actionsApplied: actions,
    pendingProposals: [],
    failedParts,
    addedEffects,
    removedEffects,
  };
}

function answerUserHistoryQuestion(
  input: string,
  ctx: CompanionContext,
  lang: UserLangStyle
): { matched: boolean; replyText: string } {
  const low = input.toLowerCase();
  const isHistoryQuery =
    /(pichli|pichle|pehle|last|previous|past|history|banaya|banayi|changes kiye|kya kiya|saved preferences|meri preferences|meri pasand|kya banaya)/.test(
      low
    );
  if (!isHistoryQuery) return { matched: false, replyText: '' };

  const userProjects = ctx.projects.filter((p) => !p.isDemo);
  const latestProject = userProjects[0] || null;
  const latestDownload = ctx.downloads[0] || null;
  const hinglish = lang !== 'english';

  // 1. "Pichli baar tumne kya changes kiye the?" / Past assistant changes
  if (/(changes|change|badla|badlaav|edit|edits|kya kiya)/.test(low)) {
    const pastApplied = ctx.history
      .filter((m) => m.role === 'assistant' && m.actionsApplied && m.actionsApplied.length > 0)
      .slice(-4)
      .flatMap((m) => m.actionsApplied!.map((a) => a.label));
    const recentLearning = ctx.individualMemory?.learningHistory?.slice(0, 4).map((h) => h.summary) || [];

    if (pastApplied.length === 0 && recentLearning.length === 0) {
      return {
        matched: true,
        replyText: hinglish
          ? 'Is account/session mein abhi pichle assistant changes ka koi record available nahi hai.'
          : 'There is no recorded history of previous assistant changes for this account yet.',
      };
    }
    const items = pastApplied.length > 0 ? pastApplied : recentLearning;
    return {
      matched: true,
      replyText: hinglish
        ? `Pichle recorded changes:\n• ${items.slice(0, 6).join('\n• ')}`
        : `Recent recorded changes:\n• ${items.slice(0, 6).join('\n• ')}`,
    };
  }

  // 2. "Meri last reel mein kaunsa music tha?"
  if (/(music|gaana|song|track|audio)/.test(low)) {
    if (latestProject && latestProject.music) {
      const m = latestProject.music;
      return {
        matched: true,
        replyText: hinglish
          ? `Aapki pichli saved reel "${latestProject.title}" mein "${m.title}" (${m.category}, ${m.volume}% volume${m.detectedBpm ? `, ${m.detectedBpm} BPM` : ''}) use hua tha.`
          : `Your last saved reel "${latestProject.title}" used "${m.title}" (${m.category}, ${m.volume}% volume${m.detectedBpm ? `, ${m.detectedBpm} BPM` : ''}).`,
      };
    }
    const lastEv = ctx.individualMemory?.recentEvents?.[0];
    if (lastEv) {
      return {
        matched: true,
        replyText: hinglish
          ? `Aapke pichle reel session mein ${lastEv.musicCategory} mood ka music (${lastEv.musicVolume}% volume par) record hua tha.`
          : `Your previous session recorded ${lastEv.musicCategory} music at ${lastEv.musicVolume}% volume.`,
      };
    }
    return {
      matched: true,
      replyText: hinglish
        ? 'Aapki pichli reel ke music ka koi saved record abhi available nahi hai.'
        : 'No saved music history is available for your previous reels yet.',
    };
  }

  // 3. "Meri saved preferences kya hain?"
  if (/(preference|pasand|defaults|memory)/.test(low)) {
    const p = ctx.preferences;
    const statusLine = p.learningEnabled
      ? hinglish
        ? 'Learning memory: Active'
        : 'Learning memory: Active'
      : hinglish
        ? 'Learning memory: Paused'
        : 'Learning memory: Paused';
    const base = hinglish
      ? `Aapki saved preferences:\n• Font: ${p.preferredFont} (${p.preferredFontSize}px)\n• Animation: ${p.preferredAnimation} · Transition: ${p.preferredTransition}\n• Music Volume: ${p.preferredMusicVolume}% · Voice Volume: ${p.preferredVoiceVolume}%\n• Duration: ${p.preferredDuration}s\n• ${statusLine}`
      : `Your saved preferences:\n• Font: ${p.preferredFont} (${p.preferredFontSize}px)\n• Animation: ${p.preferredAnimation} · Transition: ${p.preferredTransition}\n• Music Volume: ${p.preferredMusicVolume}% · Voice Volume: ${p.preferredVoiceVolume}%\n• Duration: ${p.preferredDuration}s\n• ${statusLine}`;
    return { matched: true, replyText: base };
  }

  // 4. "Maine pichli baar kaunsi shayari banayi thi?" / "Maine pehle kya banaya tha?"
  if (!latestProject && !latestDownload) {
    return {
      matched: true,
      replyText: hinglish
        ? 'Is account par abhi koi pichli saved shayari ya reel history available nahi hai. Jab aap reel Save ya Export karenge toh main usse yaad rakhunga.'
        : 'No saved reel or Shayari history is available for this account yet. Save or export a reel and I will remember it here.',
    };
  }

  if (latestProject) {
    const excerpt = latestProject.shayariText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 2)
      .join(' / ');
    const exportNote = latestDownload
      ? hinglish
        ? `\nLast export: "${latestDownload.projectTitle}" (${latestDownload.resolution})`
        : `\nLast export: "${latestDownload.projectTitle}" (${latestDownload.resolution})`
      : '';
    return {
      matched: true,
      replyText: hinglish
        ? `Aapki pichli saved reel "${latestProject.title}" thi (Mood: ${latestProject.emotion || 'custom'}, Template: ${latestProject.reelTemplate || 'ai-auto'}).\nShayari: "${excerpt || 'No text saved'}"${exportNote}`
        : `Your last saved reel was "${latestProject.title}" (Mood: ${latestProject.emotion || 'custom'}, Template: ${latestProject.reelTemplate || 'ai-auto'}).\nShayari: "${excerpt || 'No text saved'}"${exportNote}`,
    };
  }

  return {
    matched: true,
    replyText: hinglish
      ? `Aapki last exported video "${latestDownload!.projectTitle}" (${latestDownload!.resolution}) thi.`
      : `Your last exported video was "${latestDownload!.projectTitle}" (${latestDownload!.resolution}).`,
  };
}

function getMusicInstrumentsAndBpmHint(emotion: ReelEmotion): {
  instruments: string;
  bpmRange: string;
  searchQuery: string;
} {
  switch (emotion) {
    case 'sad':
    case 'heartbreak':
      return {
        instruments: 'soft minor piano, bansuri flute & gentle rain ambience',
        bpmRange: '56–68 BPM',
        searchQuery: 'emotional sad hindi shayari piano bansuri instrumental no copyright',
      };
    case 'nostalgia':
    case 'memories':
      return {
        instruments: 'warm acoustic guitar, felt piano & lo-fi vinyl texture',
        bpmRange: '64–74 BPM',
        searchQuery: 'nostalgic hindi shayari lofi acoustic piano instrumental no copyright',
      };
    case 'motivation':
    case 'motivational':
    case 'patriotic':
      return {
        instruments: 'cinematic strings, deep drums & uplifting pulse',
        bpmRange: '86–104 BPM',
        searchQuery: 'motivational hindi poetry cinematic orchestral background music no copyright',
      };
    case 'attitude':
    case 'anger':
      return {
        instruments: 'deep 808 bass, dark synth pulse & crisp trap percussion',
        bpmRange: '88–100 BPM',
        searchQuery: 'attitude shayari dark beat instrumental background music no copyright',
      };
    case 'spiritual':
    case 'devotional':
    case 'peace':
      return {
        instruments: 'meditative flute, tanpura drone & soft temple chimes',
        bpmRange: '58–70 BPM',
        searchQuery: 'peaceful spiritual bansuri meditation instrumental no copyright',
      };
    case 'romantic':
    default:
      return {
        instruments: 'warm velvet strings, felt piano & soft acoustic plucks',
        bpmRange: '66–76 BPM',
        searchQuery: 'romantic hindi shayari soft piano violin instrumental no copyright',
      };
  }
}

export function buildNewReelDraftFromShayari(params: {
  title?: string;
  lines: string;
  emotion?: ReelEmotion;
  caption?: string;
  hashtags?: string[];
  resolution: VideoResolution;
  duration: VideoDuration;
  preferences: CreativePreferencesState;
  individualMemory?: IndividualCreativeMemory | null;
  globalIntelligence?: GlobalCreativeIntelligence | null;
  savedMusicTracks?: SavedMusicTrackItem[];
  uid?: string | null;
}): ReelProject {
  const fullText = params.lines.trim();
  const blank = createBlankProject(params.resolution, params.duration);
  const detected = detectEmotionFromText(fullText, params.emotion || 'romantic');
  const chosenEmotion: ReelEmotion = params.emotion || detected.emotion;
  const emotionPreset = EMOTION_PRESETS[chosenEmotion] || EMOTION_PRESETS.romantic;

  const memoryRec = resolveMemoryAwareDirectorRecommendations({
    shayariText: fullText,
    explicitEmotion: chosenEmotion,
    learningEnabled: params.preferences.learningEnabled,
    individualMemory: params.individualMemory,
    globalIntelligence: params.globalIntelligence,
  });

  const chosenTplChoice: ReelTemplateId = memoryRec.recommendedTemplateId || 'ai-auto';
  const templateDef = getBuiltInTemplateById(chosenTplChoice, chosenEmotion);

  const chosenParticle =
    memoryRec.recommendedParticle &&
    !memoryRec.avoidEffects.includes(`particle:${memoryRec.recommendedParticle}`)
      ? memoryRec.recommendedParticle
      : templateDef.particleType;

  const chosenAnimation =
    memoryRec.recommendedAnimation &&
    !memoryRec.avoidEffects.includes(`anim:${memoryRec.recommendedAnimation}`)
      ? memoryRec.recommendedAnimation
      : params.preferences.learningEnabled
        ? params.preferences.preferredAnimation
        : templateDef.animation;

  const musicOutcome = searchAndSelectBestMusic({
    shayariText: fullText,
    emotion: chosenEmotion,
    preferredCategory: memoryRec.recommendedMusicCategory || emotionPreset.musicCategory,
    savedMusicTracks: params.savedMusicTracks,
  });
  const selectedMatch = musicOutcome.bestMatch || musicOutcome.fallbackTracks[0] || null;
  const initialMusicVolume = params.preferences.learningEnabled
    ? params.preferences.preferredMusicVolume
    : emotionPreset.suggestedMusicVolume;
  const resolvedMusic = selectedMatch
    ? buildProjectMusicFromSelection({
        selection: selectedMatch,
        durationSec: blank.duration,
        baseMusic: blank.music,
        volumeOverride: initialMusicVolume,
        hasVoiceover: false,
      })
    : blank.music;

  const scenes = buildRuleBasedScenePlan({
    shayariText: fullText,
    durationSec: blank.duration,
    overrideEmotion: chosenEmotion,
    useAutoPerLine: true,
    preferences: params.preferences,
    beatTimes: resolvedMusic.beatTimes,
  });
  const cues = scenePlanToSubtitleCues(scenes, blank.duration);
  const kineticPlan = buildKineticTypographyPlan({
    shayariText: fullText,
    durationSec: blank.duration,
    overrideEmotion: chosenEmotion,
  });

  const hasDevanagari = /[\u0900-\u097F]/.test(fullText);
  const resolvedFont: HindiSubtitleFont = hasDevanagari
    ? params.preferences.learningEnabled
      ? params.preferences.preferredFont
      : templateDef.fontFamily
    : 'Plus Jakarta Sans';

  const slide: ReelSlide = {
    id: `tpl-${templateDef.id}`,
    name: templateDef.name,
    imageUrl: templateDef.backdropUrl || '',
    mediaType: templateDef.backdropUrl ? 'image' : 'gradient',
    gradientColors: templateDef.gradientColors,
    duration: blank.duration,
    zoom: 1.06,
    panX: 0,
    panY: 0,
    fitMode: 'cover',
    effect: 'zoom-in',
    transition: memoryRec.recommendedTransition || templateDef.transition,
  };

  const firstLineTitle = splitShayariLines(fullText)[0]?.slice(0, 44) || 'AI Shayari Reel';

  return {
    ...blank,
    ownerScope: params.uid ? `uid:${params.uid}:project` : 'guest:project',
    isDemo: false,
    title: params.title?.trim() || firstLineTitle,
    shayariText: fullText,
    emotion: chosenEmotion,
    reelTemplate: chosenTplChoice,
    effectIntensity: templateDef.effectIntensity,
    particleType: chosenParticle,
    globalTransition: memoryRec.recommendedTransition || templateDef.transition,
    visualEffects: memoryRec.recommendedVisualEffects || {},
    caption: params.caption?.trim() || '',
    hashtags:
      params.hashtags && params.hashtags.length > 0
        ? params.hashtags
        : hasDevanagari
          ? ['#ReelSuno', '#HindiShayari', '#ShayariReels']
          : ['#ReelSuno', '#PoetryReels', '#Shayari'],
    slides: [slide],
    scenePlan: scenes,
    kineticPlan,
    subtitles: cues,
    music: resolvedMusic,
    subtitleStyle: {
      ...blank.subtitleStyle,
      fontFamily: resolvedFont,
      fontSize: params.preferences.learningEnabled
        ? params.preferences.preferredFontSize
        : blank.subtitleStyle.fontSize,
      textAlign: params.preferences.preferredTextAlign,
      textColor: templateDef.textColor,
      highlightColor: templateDef.highlightColor,
      glowColor: templateDef.glowColor,
      animation: chosenAnimation,
      useEmojis: params.preferences.preferredUseEmojis,
    },
  };
}

function isNewShayariRequest(low: string): boolean {
  const hasCreationVerb =
    /\b(write|compose|generate|create|give me|likh|likho|likhiye|banao|bana do|bna do|sunao|de do|nayi|new|improve my|rewrite|reshare)\b/.test(
      low
    );
  const hasPoetryNoun = /\b(shayari|poetry|sher|ghazal|poem|lines|kavita|nazm|couplet|verse)\b/.test(
    low
  );
  const isTurnExistingIntoReel =
    /(is|this|iss|ye|yeh|upar|upper|above|that)\s*(shayari|poetry|lines|poem|text)?\s*(ki|ka|se|ke|from|with|into)?\s*(reel|video)/.test(
      low
    ) ||
    /^(turn|convert|make|create)\s*(this|it)\s*(shayari)?\s*(into|as)?\s*(a\s*)?(reel|video)/.test(
      low
    );
  const isNonPoetryEdit =
    /\b(template|music|song|gaana|animation|glow|background|backdrop|volume|particles)\b/.test(
      low
    ) && !hasPoetryNoun;

  return hasCreationVerb && hasPoetryNoun && !isTurnExistingIntoReel && !isNonPoetryEdit;
}

function isCreateReelFromConversationRequest(low: string): boolean {
  return (
    /(is|this|iss|ye|yeh|upar|above|that)\s*(shayari|poetry|lines|poem|text)?\s*(ki|ka|se|par|pe|for|into|with)?\s*(ek\s*)?(reel|video)\s*(banao|bana do|banaye|bna do|create|make|generate|convert)?/.test(
      low
    ) ||
    /(reel|video)\s*(banao|bana do|create|make|generate)\s*(is|this|iss|ye|yeh)?\s*(shayari|poetry|lines|poem|text)?/.test(
      low
    ) ||
    /(turn|convert|make)\s*(this|it|is shayari|that)\s*(into|to|as)\s*(a\s*)?(reel|video)/.test(
      low
    )
  );
}

function extractShayariFromConversation(
  currentInput: string,
  history: AssistantChatMessage[]
): AssistantShayariDraft | null {
  // 1. If user pasted multi-line Shayari inside the current message alongside "iski reel banao"
  const currentLines = currentInput
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l && !isCreateReelFromConversationRequest(l.toLowerCase()));
  if (currentLines.length >= 2) {
    const joined = currentLines.join('\n');
    const detected = detectEmotionFromText(joined, 'romantic');
    return {
      title: currentLines[0].slice(0, 44),
      emotion: detected.emotion,
      lines: joined,
      providerLabel: 'Conversation',
    };
  }

  // 2. Search backwards in conversation history for generated drafts or pasted Shayari
  const prior = history.slice(0, -1);
  for (let i = prior.length - 1; i >= 0; i--) {
    const msg = prior[i];
    if (msg.shayariDraft?.lines?.trim()) {
      return msg.shayariDraft;
    }
    const text = (msg.text || '').trim();
    if (!text || msg.isError) continue;
    const msgLines = text
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (msg.role === 'user') {
      const lowMsg = text.toLowerCase();
      const looksLikeCommand =
        isNewShayariRequest(lowMsg) ||
        isCreateReelFromConversationRequest(lowMsg) ||
        /\b(music|volume|glow|template|background)\b/.test(lowMsg);
      if (!looksLikeCommand && (msgLines.length >= 2 || text.length >= 35)) {
        const detected = detectEmotionFromText(text, 'romantic');
        return {
          title: msgLines[0]?.slice(0, 44) || 'My Shayari Reel',
          emotion: detected.emotion,
          lines: text,
          providerLabel: 'Conversation',
        };
      }
    } else if (msg.role === 'assistant' && msgLines.length >= 2) {
      const lowMsg = text.toLowerCase();
      const isBoilerplate =
        /(not configured|could not|studio ready track|reelsuno|apni shayari|conversation mein)/.test(
          lowMsg
        );
      if (!isBoilerplate && msgLines.length <= 6) {
        const detected = detectEmotionFromText(text, 'romantic');
        return {
          title: msgLines[0].slice(0, 44),
          emotion: detected.emotion,
          lines: msgLines.join('\n'),
          providerLabel: 'Conversation',
        };
      }
    }
  }

  return null;
}

async function probeLiveCapabilities(
  ctx: CompanionContext
): Promise<{ reachable: boolean; aiConfigured: boolean }> {
  if (ctx.capabilities.aiProviderConfigured) {
    return { reachable: true, aiConfigured: true };
  }
  try {
    const resp = await apiFetch('/api/status', { signal: AbortSignal.timeout(12000) });
    if (!resp.ok) {
      return { reachable: false, aiConfigured: false };
    }
    const data = (await resp.json()) as Record<string, unknown>;
    const updated: ServerCapabilityStatus = {
      mp3EncoderAvailable: Boolean(data.mp3EncoderAvailable),
      ffmpegVideoAvailable: Boolean(data.ffmpegVideoAvailable),
      ffprobeAvailable: Boolean(data.ffprobeAvailable),
      maxVideoUploadMb: typeof data.maxVideoUploadMb === 'number' ? data.maxVideoUploadMb : undefined,
      imageSearchConfigured: Boolean(data.imageSearchConfigured),
      youtubeApiConfigured: Boolean(data.youtubeApiConfigured),
      aiProviderConfigured: Boolean(data.aiProviderConfigured),
      aiProviderName:
        data.aiProviderName === 'gemini' || data.aiProviderName === 'openai'
          ? data.aiProviderName
          : null,
      geminiConfigured: Boolean(data.geminiConfigured),
      openaiConfigured: Boolean(data.openaiConfigured),
      chatgptOAuthSupported: Boolean(data.chatgptOAuthSupported),
      chatgptOAuthNote:
        typeof data.chatgptOAuthNote === 'string' ? data.chatgptOAuthNote : undefined,
    };
    ctx.onCapabilitiesDetected?.(updated);
    return { reachable: true, aiConfigured: Boolean(updated.aiProviderConfigured) };
  } catch {
    return { reachable: false, aiConfigured: false };
  }
}

export async function processCompanionMessage(
  rawInput: string,
  ctx: CompanionContext
): Promise<AssistantResponse> {
  const input = rawInput.trim();
  if (!input) {
    return {
      replyText: 'Apna sawal ya editing command likhein.',
      actionsApplied: [],
      pendingProposals: [],
    };
  }

  const low = input.toLowerCase();
  const lang = detectUserLanguageStyle(input);
  const hinglish = lang !== 'english';

  // 1. Refuse illegal YouTube scraping/downloading/MP3 extraction cleanly
  if (
    /(download|rip|extract|convert|mp3).*youtube|youtube.*(download|rip|extract|convert|mp3)/.test(
      low
    )
  ) {
    return {
      replyText: hinglish
        ? 'ReelSuno YouTube videos se audio extract ya MP3 download nahi karta. Aap Music & Audio tab se YouTube Audio Library ke licensed MP3 download karke upload kar sakte hain, ya ReelSuno ke built-in Royalty-Free tracks use kar sakte hain.'
        : 'ReelSuno never extracts or downloads audio from YouTube videos. You can download licensed tracks from YouTube Audio Library and upload your MP3/WAV in Music & Audio, or select one of ReelSuno’s built-in Royalty-Free tracks.',
      actionsApplied: [],
      pendingProposals: [],
      musicLinks: [
        {
          title: 'Open YouTube Audio Library',
          url: 'https://www.youtube.com/audiolibrary',
          subtitle: 'Official licensed MP3 downloads',
          kind: 'youtube-audio-library',
        },
      ],
    };
  }

  // 2. YouTube URL pasted for metadata inspection
  const ytUrlMatch = input.match(/https?:\/\/(?:www\.|m\.|music\.)?(?:youtube\.com|youtu\.be)\/[^\s]+/i);
  if (ytUrlMatch) {
    const pastedUrl = ytUrlMatch[0];
    try {
      const resp = await apiFetch(`/api/youtube/inspect?url=${encodeURIComponent(pastedUrl)}`);
      const data = (await resp.json()) as {
        error?: string;
        videoId?: string;
        canonicalUrl?: string;
        title?: string | null;
        channelTitle?: string | null;
        configured?: boolean;
      };
      if (!resp.ok) {
        return {
          replyText: data.error || 'Could not inspect that YouTube link.',
          actionsApplied: [],
          pendingProposals: [],
        };
      }
      const metaLines: string[] = [];
      if (data.title) {
        metaLines.push(`Title: ${data.title}${data.channelTitle ? ` — ${data.channelTitle}` : ''}`);
      } else {
        metaLines.push(`Video ID: ${data.videoId}`);
        metaLines.push(
          hinglish
            ? 'Official YouTube metadata API key server par configured nahi hai (ya network offline hai), isliye title fetch nahi ho saka.'
            : 'Official YouTube Data API metadata could not be fetched (API key not configured or offline).'
        );
      }
      metaLines.push(
        hinglish
          ? 'Note: Exported MP4 reels ke liye YouTube stream extract nahi hota — sirf apna owned/licensed MP3/WAV upload ya studio library music use karein.'
          : 'Reminder: YouTube streams are never extracted into exported MP4s — upload an authorized MP3/WAV or pick a built-in studio track for export.'
      );
      return {
        replyText: metaLines.join('\n'),
        actionsApplied: [],
        pendingProposals: [],
        musicLinks: data.canonicalUrl
          ? [
              {
                title: data.title || `Watch on YouTube (${data.videoId})`,
                url: data.canonicalUrl,
                subtitle: data.channelTitle || 'YouTube Link',
                kind: 'youtube-video',
              },
            ]
          : undefined,
      };
    } catch {
      return {
        replyText: hinglish
          ? 'Network offline hone ki wajah se is YouTube link ka metadata abhi check nahi ho saka. MP4 export ke liye apna MP3/WAV upload karein ya built-in music chunein.'
          : 'Could not inspect the YouTube link while offline. For MP4 export, upload an MP3/WAV or use ReelSuno’s built-in tracks.',
        actionsApplied: [],
        pendingProposals: [],
      };
    }
  }

  // 3. History & Personal Memory questions
  const historyRes = answerUserHistoryQuestion(input, ctx, lang);
  if (historyRes.matched) {
    return {
      replyText: historyRes.replyText,
      actionsApplied: [],
      pendingProposals: [],
    };
  }

  // 4A. Turn Shayari from the conversation into a NEW reel draft directly
  if (isCreateReelFromConversationRequest(low) && !isNewShayariRequest(low)) {
    const convDraft = extractShayariFromConversation(input, ctx.history);
    if (!convDraft) {
      return {
        replyText: hinglish
          ? 'Conversation mein abhi koi Shayari nahi mili. Pehle apni Shayari yahan bhejein ya likhwayein (jaise "Hindi romantic Shayari likho"), phir main turant uski nayi reel bana dunga.'
          : 'I could not find a Shayari in our conversation yet. Paste your lines here or ask me to write one first, and I will build a new reel right away.',
        actionsApplied: [],
        pendingProposals: [],
      };
    }

    return {
      replyText: hinglish
        ? 'Is Shayari se aapki nayi reel draft तैयार karke Shayari Reel Maker mein khol di hai — ab aap background, music aur animations edit kar sakte hain.'
        : 'I created a new reel draft with that Shayari and opened it in Shayari Reel Maker — you can edit the background, music, effects, or export right away.',
      actionsApplied: [
        {
          id: `act-newreel-conv-${Date.now()}`,
          label: `Created new reel "${convDraft.title}"`,
        },
      ],
      pendingProposals: [],
      shayariDraft: convDraft,
      createNewReelDraft: convDraft,
      navigationTarget: 'maker',
    };
  }

  // 4B. AI Shayari Writing / Rewriting -> generate genuinely via server & create NEW reel draft
  const asksToWriteShayari = isNewShayariRequest(low);

  if (asksToWriteShayari) {
    const liveStatus = await probeLiveCapabilities(ctx);
    if (!liveStatus.reachable) {
      return {
        replyText: hinglish
          ? 'AI backend server abhi connect nahi ho paaya (ho sakta hai Render server wake up ho raha ho). Kuch second baad Retry dabayein.'
          : 'Could not reach the AI server right now (it may be waking up). Please tap Retry in a moment.',
        actionsApplied: [],
        pendingProposals: [],
        isError: true,
        retryText: input,
      };
    }
    if (!liveStatus.aiConfigured) {
      return {
        replyText: hinglish
          ? 'Backend server par abhi AI provider key (GEMINI_API_KEY) configured nahi hai, isliye nayi AI Shayari generate nahi ho sakti. Aap Shayari Reel Maker mein khud apni lines likh sakte hain ya local commands se reel edit kar sakte hain.'
          : 'The backend AI provider key (GEMINI_API_KEY) is not configured on the server yet, so AI Shayari generation is currently unavailable. You can still write your own lines in Shayari Reel Maker and edit reels with local commands.',
        actionsApplied: [],
        pendingProposals: [],
        isError: true,
        retryText: input,
      };
    }

    try {
      const detected = detectEmotionFromText(input, ctx.project.emotion || 'romantic');
      const idToken = ctx.uid ? await getFirebaseIdToken() : null;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (idToken) {
        headers.Authorization = `Bearer ${idToken}`;
      }

      const res = await apiFetch('/api/ai/shayari', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          prompt: input,
          mood: detected.emotion,
          existingShayari: /improve|rewrite/.test(low) ? ctx.project.shayariText : '',
        }),
      });
      const payload = (await res.json()) as {
        error?: string;
        provider?: string;
        usage?: {
          model?: string;
          inputTokens: number | null;
          outputTokens: number | null;
          totalTokens: number | null;
        };
        draft?: {
          title?: string;
          emotion?: ReelEmotion;
          lines?: string;
          caption?: string;
          hashtags?: string[];
        };
      };
      if (!res.ok || !payload.draft?.lines) {
        return {
          replyText:
            payload.error ||
            (hinglish
              ? 'Abhi Shayari generate nahi ho paayi. Dobara koshish karein.'
              : 'AI writing provider did not return a valid Shayari draft.'),
          actionsApplied: [],
          pendingProposals: [],
          isError: true,
          retryText: input,
        };
      }
      if (ctx.uid && payload.usage && payload.provider) {
        syncAiUsageSummaryToCloud(ctx.uid, {
          provider: payload.provider,
          model: payload.usage.model || (payload.provider === 'openai' ? 'gpt-4o-mini' : 'gemini-helium'),
          inputTokens: payload.usage.inputTokens,
          outputTokens: payload.usage.outputTokens,
          totalTokens: payload.usage.totalTokens,
        }).catch(() => undefined);
      }
      const providerLabel = payload.provider === 'openai' ? 'OpenAI GPT' : 'Google Gemini';
      const draft: AssistantShayariDraft = {
        title: payload.draft.title || 'AI Shayari',
        emotion: payload.draft.emotion || detected.emotion,
        lines: payload.draft.lines,
        caption: payload.draft.caption,
        hashtags: Array.isArray(payload.draft.hashtags) ? payload.draft.hashtags : undefined,
        providerLabel,
      };
      return {
        replyText: hinglish
          ? `${draft.lines}\n\nIs Shayari ke saath nayi reel draft Shayari Reel Maker mein khol di hai — ab aap preview, music aur effects edit kar sakte hain.`
          : `${draft.lines}\n\nI created a new reel draft with this Shayari and opened it in Shayari Reel Maker.`,
        actionsApplied: [
          {
            id: `act-newreel-${Date.now()}`,
            label: `Created new reel "${draft.title}"`,
          },
        ],
        pendingProposals: [],
        shayariDraft: draft,
        createNewReelDraft: draft,
        navigationTarget: 'maker',
        providerLabel,
      };
    } catch {
      return {
        replyText: hinglish
          ? 'AI provider se abhi connect nahi ho paaya (offline ya server error).'
          : 'Could not reach the AI writing provider right now.',
        actionsApplied: [],
        pendingProposals: [],
        isError: true,
        retryText: input,
      };
    }
  }

  // 5. Pure Music Advice Questions (does NOT intercept lagao / chahiye / select / change / search commands)
  const asksMusicAdviceOnly =
    /(music|gaana|song|youtube|bgm)/.test(low) &&
    /(suggest|recommend|kaunsa|which|fit|suit|batao)/.test(low) &&
    !/(lagao|laga|apply|select|choose|pick|set|chahiye|change|badlo|badal|search|find|dhund|kam karo|badhao|volume|mute|neeche)/.test(
      low
    );

  if (asksMusicAdviceOnly) {
    const outcome = searchAndSelectBestMusic({
      query: input,
      shayariText: ctx.project.shayariText,
      emotion: ctx.project.emotion,
      savedMusicTracks: ctx.savedMusicTracks,
    });
    const topMatch = outcome.bestMatch || outcome.fallbackTracks[0];
    const hint = getMusicInstrumentsAndBpmHint(ctx.project.emotion || 'romantic');

    return {
      replyText: hinglish
        ? `Aapki Shayari ke liye "${topMatch.title}" (${topMatch.category}, ${topMatch.bpm} BPM · ${hint.instruments}) achha rahega.`
        : `For your Shayari, "${topMatch.title}" (${topMatch.category}, ${topMatch.bpm} BPM · ${hint.instruments}) is a great match.`,
      actionsApplied: [],
      pendingProposals: [],
      musicSearchResults: (outcome.matches.length > 0 ? outcome.matches : outcome.fallbackTracks)
        .slice(0, 4)
        .map((m) => ({
          id: m.id,
          title: m.title,
          category: m.category,
          bpm: m.bpm,
          source: m.source,
          reason: m.reason,
        })),
    };
  }

  // 6. Execute deterministic editor, music, effect, glow, background & look commands FIRST (with verification expectations)
  const cmdRes = processCreativeAssistantCommand(
    input,
    ctx.project,
    ctx.preferences,
    ctx.currentTime,
    ctx.savedMusicTracks
  );

  if (
    cmdRes.actionsApplied.length > 0 ||
    (cmdRes.musicSearchResults && cmdRes.musicSearchResults.length > 0) ||
    (cmdRes.failedParts && cmdRes.failedParts.length > 0)
  ) {
    return cmdRes;
  }

  // 7. Pure Critique & Recommendations ("Meri shayari ke liye kya achha rahega?")
  const asksRecommendation =
    /(kya achha|kaunsa template|kaisa lag|improve|recommend|suggest|kya lagau|kya suit|best for my|review)/.test(
      low
    ) && !/apply|lagao|karo|badhao|kam karo|hatao/.test(low);

  if (asksRecommendation) {
    const shayari = ctx.project.shayariText.trim();
    if (!shayari) {
      return {
        replyText: hinglish
          ? 'Pehle Shayari Reel Maker mein apni Shayari likhein — phir main sahi look aur music suggest karunga.'
          : 'Write or paste your Shayari in Shayari Reel Maker first, and I can suggest the best look and music.',
        actionsApplied: [],
        pendingProposals: [],
      };
    }

    const detected = detectEmotionFromText(shayari, ctx.project.emotion || 'romantic');
    const preset = EMOTION_PRESETS[detected.emotion] || EMOTION_PRESETS.romantic;
    const bestTpl = getBuiltInTemplateById('ai-auto', detected.emotion);
    const musicHint = getMusicInstrumentsAndBpmHint(detected.emotion);

    return {
      replyText: hinglish
        ? `Is Shayari ke liye "${preset.label}" feel, "${bestTpl.name}" look aur ${musicHint.instruments} achha chalega. Aap chaho toh bolo "${preset.label} look do" — main turant apply kar dunga.`
        : `A "${preset.label}" look with "${bestTpl.name}" and ${musicHint.instruments} fits your Shayari well. Just say "Apply ${preset.label} look" whenever you want me to set it up.`,
      actionsApplied: [],
      pendingProposals: [],
    };
  }

  // 8. If an external AI provider (Gemini / OpenAI) is configured, run genuine backend conversational AI
  if (ctx.capabilities.aiProviderConfigured) {
    return await callBackendConversationalAssistant(input, ctx, lang);
  }

  // 9. Website & Feature Knowledge Questions
  const webAns = answerWebsiteQuestion({
    query: input,
    activeSection: ctx.activeSection,
    studioPanelMode: ctx.studioPanelMode,
    project: ctx.project,
    capabilities: ctx.capabilities,
    preferHinglish: hinglish,
  });
  if (webAns.matched) {
    return {
      replyText: webAns.replyText,
      actionsApplied: [],
      pendingProposals: [],
    };
  }

  // 10. Probe server once in case Render woke up after initial load
  const recheck = await probeLiveCapabilities(ctx);
  if (recheck.aiConfigured) {
    return await callBackendConversationalAssistant(input, ctx, lang);
  }

  // 11. Honest unavailable notice when user asks a conversational question without configured GPT/Gemini
  return {
    replyText: hinglish
      ? 'Server par AI conversation key abhi configured nahi hai, par aap seedhe editing commands de sakte hain (jaise "Music thoda kam karo", "Golden glow lagao", "Background change karo", "Romantic look do") ya "Is Shayari ki reel banao" bolkar nayi reel bana sakte hain.'
      : 'AI chat is not configured on the backend right now, though direct editing commands (like "Lower the music", "Add golden glow", "Change the background") and "Create a reel from this Shayari" work right away.',
    actionsApplied: [],
    pendingProposals: [],
  };
}

export interface BackendValidatedAction {
  type: string;
  templateId?: string;
  emotion?: ReelEmotion;
  animation?: TextAnimationStyle;
  lineIndex?: number;
  fontFamily?: HindiSubtitleFont;
  fontSize?: number;
  textColor?: string;
  highlightColor?: string;
  glowColor?: string;
  lightSweep?: boolean;
  textReflection?: boolean;
  lensFlare?: boolean;
  lightRays?: boolean;
  glowBreathing?: boolean;
  particleType?: ParticleKind;
  effectIntensity?: number;
  musicVolume?: number;
  voiceVolume?: number;
  autoDuck?: boolean;
  trackId?: string;
  duration?: VideoDuration;
  transition?: SlideTransition;
  textAlign?: TextAlignment;
  title?: string;
  lines?: string;
  caption?: string;
  hashtags?: string[];
}

export function applyStructuredActionsToProject(
  actionsList: BackendValidatedAction[],
  baseProject: ReelProject,
  prefs: CreativePreferencesState,
  options?: { allowShayariOverwrite?: boolean }
): {
  projectUpdater?: (prev: ReelProject) => ReelProject;
  actionExpectations: ActionExpectation[];
  actionsApplied: AssistantActionApplied[];
  failedParts: string[];
  addedEffects: string[];
  removedEffects: string[];
  pendingShayariDraft?: {
    title: string;
    emotion: ReelEmotion;
    lines: string;
    caption?: string;
    hashtags?: string[];
  };
} {
  if (!Array.isArray(actionsList) || actionsList.length === 0) {
    return { actionExpectations: [], actionsApplied: [], failedParts: [], addedEffects: [], removedEffects: [] };
  }

  const actionsApplied: AssistantActionApplied[] = [];
  const actionExpectations: ActionExpectation[] = [];
  const failedParts: string[] = [];
  const addedEffects: string[] = [];
  const removedEffects: string[] = [];
  let pendingShayariDraft:
    | {
        title: string;
        emotion: ReelEmotion;
        lines: string;
        caption?: string;
        hashtags?: string[];
      }
    | undefined;

  const updaters: Array<(prev: ReelProject) => ReelProject> = [];

  for (const act of actionsList) {
    switch (act.type) {
      case 'apply_template': {
        const tpl = REEL_TEMPLATES.find((t) => t.id === act.templateId);
        if (!tpl && act.templateId !== 'ai-auto') {
          failedParts.push(`Template "${act.templateId || 'unknown'}" was not found.`);
          break;
        }
        actionsApplied.push({
          id: `ai-tpl-${Date.now()}-${actionsApplied.length}`,
          label: tpl ? `Applied "${tpl.name}" template` : 'Switched to AI Auto template',
        });
        actionExpectations.push({
          kind: 'template',
          expectedValue: (act.templateId as ReelTemplateId) || 'ai-auto',
          description: tpl ? `Template "${tpl.name}"` : 'AI Auto template',
        });
        updaters.push((prev) => {
          const chosenEmotion = tpl ? tpl.emotion : prev.emotion || 'romantic';
          const resolved = getBuiltInTemplateById(act.templateId as ReelTemplateId, chosenEmotion);
          const hasUserMedia = prev.slides.some(
            (s) => s.mediaType !== 'gradient' && !s.id.startsWith('demo-') && !s.id.startsWith('tpl-')
          );
          const nextSlides: ReelSlide[] = hasUserMedia
            ? prev.slides
            : [
                {
                  id: `tpl-${resolved.id}`,
                  name: resolved.name,
                  imageUrl: resolved.backdropUrl || '',
                  mediaType: resolved.backdropUrl ? 'image' : 'gradient',
                  gradientColors: resolved.gradientColors,
                  duration: prev.duration,
                  zoom: 1.06,
                  panX: 0,
                  panY: 0,
                  fitMode: 'cover',
                  effect: 'zoom-in',
                  transition: resolved.transition,
                },
              ];
          return {
            ...prev,
            reelTemplate: (act.templateId as ReelTemplateId) || 'ai-auto',
            emotion: chosenEmotion,
            slides: nextSlides,
            particleType: resolved.particleType,
            effectIntensity: resolved.effectIntensity,
            globalTransition: resolved.transition,
            subtitleStyle: {
              ...prev.subtitleStyle,
              fontFamily: resolved.fontFamily,
              textColor: resolved.textColor,
              highlightColor: resolved.highlightColor,
              glowColor: resolved.glowColor,
              animation: resolved.animation,
            },
          };
        });
        break;
      }

      case 'set_emotion': {
        if (!act.emotion || !(act.emotion in EMOTION_PRESETS)) {
          failedParts.push('Requested mood was not recognized.');
          break;
        }
        const preset = EMOTION_PRESETS[act.emotion];
        actionsApplied.push({
          id: `ai-em-${Date.now()}-${actionsApplied.length}`,
          label: `Mood set to ${preset.label}`,
        });
        actionExpectations.push({
          kind: 'emotion',
          expectedValue: act.emotion,
          description: `Mood ${preset.label}`,
        });
        updaters.push((prev) => ({
          ...prev,
          emotion: act.emotion,
          particleType: preset.particleType,
          effectIntensity: preset.effectIntensity,
          globalTransition: preset.transition,
          subtitleStyle: {
            ...prev.subtitleStyle,
            textColor: preset.textColor,
            highlightColor: preset.highlightColor,
            glowColor: preset.glowColor,
            animation: preset.animation,
          },
        }));
        break;
      }

      case 'set_animation': {
        if (!act.animation) break;
        if (typeof act.lineIndex === 'number') {
          const lines = splitShayariLines(baseProject.shayariText || '');
          if (lines.length === 0 || act.lineIndex < 0 || act.lineIndex >= lines.length) {
            failedParts.push(
              `Could not animate line ${act.lineIndex + 1} because your Shayari has ${lines.length} line(s).`
            );
            break;
          }
          actionsApplied.push({
            id: `ai-lanim-${Date.now()}-${actionsApplied.length}`,
            label: `Line ${act.lineIndex + 1} animation set to ${act.animation}`,
          });
          actionExpectations.push({
            kind: 'timeline_sync',
            description: `Line ${act.lineIndex + 1} animation`,
          });
          const idxTarget = act.lineIndex;
          const anim = act.animation;
          const motion = mapAnimationToKineticMotion(anim);
          updaters.push((prev) => {
            const baseScenes =
              prev.scenePlan && prev.scenePlan.length > 0
                ? prev.scenePlan
                : buildRuleBasedScenePlan({
                    shayariText: prev.shayariText,
                    durationSec: prev.duration,
                    overrideEmotion: prev.emotion,
                    preferences: prefs,
                  });
            const baseKinetic =
              prev.kineticPlan && prev.kineticPlan.length > 0
                ? prev.kineticPlan
                : buildKineticTypographyPlan({
                    shayariText: prev.shayariText,
                    durationSec: prev.duration,
                    overrideEmotion: prev.emotion,
                  });
            const baseSubs =
              prev.subtitles && prev.subtitles.length > 0
                ? prev.subtitles
                : scenePlanToSubtitleCues(baseScenes, prev.duration);
            return {
              ...prev,
              scenePlan: baseScenes.map((s, idx) => (idx === idxTarget ? { ...s, animation: anim } : s)),
              subtitles: baseSubs.map((s, idx) => (idx === idxTarget ? { ...s, animation: anim } : s)),
              kineticPlan: baseKinetic.map((k, idx) =>
                idx === idxTarget
                  ? { ...k, words: k.words.map((w) => ({ ...w, motionType: motion, stillHold: false })) }
                  : k
              ),
            };
          });
        } else {
          const anim = act.animation;
          actionsApplied.push({
            id: `ai-anim-${Date.now()}-${actionsApplied.length}`,
            label: `Text animation set to ${anim}`,
          });
          actionExpectations.push({
            kind: 'text_animation',
            expectedValue: anim,
            description: `Animation ${anim}`,
          });
          updaters.push((prev) => ({
            ...prev,
            subtitleStyle: { ...prev.subtitleStyle, animation: anim },
          }));
        }
        break;
      }

      case 'set_font': {
        if (!act.fontFamily) break;
        const fnt = act.fontFamily;
        actionsApplied.push({ id: `ai-fnt-${Date.now()}-${actionsApplied.length}`, label: `Font set to ${fnt}` });
        actionExpectations.push({ kind: 'font_family', expectedValue: fnt, description: `Font ${fnt}` });
        updaters.push((prev) => ({ ...prev, subtitleStyle: { ...prev.subtitleStyle, fontFamily: fnt } }));
        break;
      }

      case 'set_font_size': {
        if (typeof act.fontSize !== 'number') break;
        const fs = act.fontSize;
        actionsApplied.push({ id: `ai-fs-${Date.now()}-${actionsApplied.length}`, label: `Text size set to ${fs}px` });
        actionExpectations.push({ kind: 'font_size', expectedValue: fs, description: `Font size ${fs}px` });
        updaters.push((prev) => ({ ...prev, subtitleStyle: { ...prev.subtitleStyle, fontSize: fs } }));
        break;
      }

      case 'set_colors': {
        actionsApplied.push({ id: `ai-col-${Date.now()}-${actionsApplied.length}`, label: 'Updated text glow & highlight colors' });
        if (act.glowColor) {
          actionExpectations.push({
            kind: 'glow_color',
            expectedValue: act.glowColor,
            description: `Glow color ${act.glowColor}`,
          });
        }
        updaters.push((prev) => ({
          ...prev,
          subtitleStyle: {
            ...prev.subtitleStyle,
            ...(act.textColor ? { textColor: act.textColor } : {}),
            ...(act.highlightColor ? { highlightColor: act.highlightColor } : {}),
            ...(act.glowColor ? { glowColor: act.glowColor } : {}),
          },
        }));
        break;
      }

      case 'set_visual_effects': {
        actionsApplied.push({ id: `ai-vfx-${Date.now()}-${actionsApplied.length}`, label: 'Updated visual effects' });
        for (const k of ['lightSweep', 'textReflection', 'lensFlare', 'lightRays', 'glowBreathing'] as const) {
          if (act[k] === true) {
            addedEffects.push(`vfx:${k}`);
            actionExpectations.push({
              kind: 'visual_effect',
              vfxKey: k,
              expectedValue: true,
              description: `Enable ${k}`,
            });
          }
          if (act[k] === false) {
            removedEffects.push(`vfx:${k}`);
            actionExpectations.push({
              kind: 'visual_effect',
              vfxKey: k,
              expectedValue: false,
              description: `Disable ${k}`,
            });
          }
        }
        if (act.particleType) {
          addedEffects.push(`particle:${act.particleType}`);
          actionExpectations.push({
            kind: 'particle_type',
            expectedValue: act.particleType,
            description: `Particles ${act.particleType}`,
          });
        }
        updaters.push((prev) => ({
          ...prev,
          ...(act.particleType ? { particleType: act.particleType } : {}),
          ...(typeof act.effectIntensity === 'number' ? { effectIntensity: act.effectIntensity } : {}),
          visualEffects: {
            ...(prev.visualEffects || {}),
            ...(typeof act.lightSweep === 'boolean' ? { lightSweep: act.lightSweep } : {}),
            ...(typeof act.textReflection === 'boolean' ? { textReflection: act.textReflection } : {}),
            ...(typeof act.lensFlare === 'boolean' ? { lensFlare: act.lensFlare } : {}),
            ...(typeof act.lightRays === 'boolean' ? { lightRays: act.lightRays } : {}),
            ...(typeof act.glowBreathing === 'boolean' ? { glowBreathing: act.glowBreathing } : {}),
          },
        }));
        break;
      }

      case 'set_audio_mix': {
        if (act.trackId) {
          const track = ROYALTY_FREE_LIBRARY.find((t) => t.id === act.trackId);
          if (!track) {
            failedParts.push(`Audio track "${act.trackId}" was not found in the built-in library.`);
          } else {
            actionsApplied.push({
              id: `ai-trk-${Date.now()}-${actionsApplied.length}`,
              label: `Music set to ${track.title}`,
            });
            actionExpectations.push({
              kind: 'music_track',
              expectedValue: track.id,
              description: `Track "${track.title}"`,
            });
            updaters.push((prev) => {
              const builtMusic = buildProjectMusicFromSelection({
                selection: {
                  source: 'library',
                  id: track.id,
                  title: track.title,
                  category: track.category,
                  bpm: track.bpm,
                  score: 100,
                  reason: track.description,
                  libraryTrack: track,
                },
                baseMusic: prev.music,
                durationSec: prev.duration,
                hasVoiceover: prev.voiceover.source !== 'none' && Boolean(prev.voiceover.audioDataUrl),
              });
              return {
                ...prev,
                music: builtMusic,
              };
            });
          }
        }
        if (typeof act.musicVolume === 'number') {
          if (baseProject.music.source === 'none' && !act.trackId) {
            failedParts.push('No background music track is selected yet.');
          } else {
            actionsApplied.push({
              id: `ai-mvol-${Date.now()}-${actionsApplied.length}`,
              label: `Music volume set to ${act.musicVolume}%`,
            });
            actionExpectations.push({
              kind: 'music_volume',
              expectedValue: act.musicVolume,
              description: `Music volume ${act.musicVolume}%`,
            });
            const mv = act.musicVolume;
            updaters.push((prev) => ({ ...prev, music: { ...prev.music, volume: mv } }));
          }
        }
        if (typeof act.voiceVolume === 'number' || typeof act.autoDuck === 'boolean') {
          if (baseProject.voiceover.source === 'none') {
            failedParts.push('No voice recording is attached yet — upload a voice file to adjust voice balance.');
          } else {
            if (typeof act.voiceVolume === 'number') {
              actionsApplied.push({
                id: `ai-vvol-${Date.now()}-${actionsApplied.length}`,
                label: `Voice volume set to ${act.voiceVolume}%`,
              });
              actionExpectations.push({
                kind: 'voice_volume',
                expectedValue: act.voiceVolume,
                description: `Voice volume ${act.voiceVolume}%`,
              });
              const vv = act.voiceVolume;
              updaters.push((prev) => ({ ...prev, voiceover: { ...prev.voiceover, volume: vv } }));
            }
            if (typeof act.autoDuck === 'boolean') {
              actionsApplied.push({
                id: `ai-duck-${Date.now()}-${actionsApplied.length}`,
                label: act.autoDuck ? 'Auto-ducking enabled' : 'Auto-ducking disabled',
              });
              actionExpectations.push({
                kind: 'auto_duck',
                expectedValue: act.autoDuck,
                description: 'Auto-duck setting',
              });
              const duck = act.autoDuck;
              updaters.push((prev) => ({ ...prev, music: { ...prev.music, autoDuckWhenVoicePlays: duck } }));
            }
          }
        }
        break;
      }

      case 'set_duration': {
        if (!act.duration) break;
        const dur = act.duration;
        actionsApplied.push({ id: `ai-dur-${Date.now()}-${actionsApplied.length}`, label: `Duration set to ${dur}s` });
        actionExpectations.push({ kind: 'duration', expectedValue: dur, description: `Duration ${dur}s` });
        updaters.push((prev) => {
          if (!prev.shayariText.trim()) return { ...prev, duration: dur };
          const scenes = buildRuleBasedScenePlan({
            shayariText: prev.shayariText,
            durationSec: dur,
            overrideEmotion: prev.emotion,
            preferences: prefs,
          });
          return {
            ...prev,
            duration: dur,
            scenePlan: scenes,
            subtitles: scenePlanToSubtitleCues(scenes, dur),
          };
        });
        break;
      }

      case 'set_transition': {
        if (!act.transition) break;
        const tr = act.transition;
        actionsApplied.push({ id: `ai-tr-${Date.now()}-${actionsApplied.length}`, label: `Transition set to ${tr}` });
        actionExpectations.push({ kind: 'transition', expectedValue: tr, description: `Transition ${tr}` });
        updaters.push((prev) => ({
          ...prev,
          globalTransition: tr,
          slides: prev.slides.map((s) => ({ ...s, transition: tr })),
        }));
        break;
      }

      case 'set_text_align': {
        if (!act.textAlign) break;
        const al = act.textAlign;
        actionsApplied.push({ id: `ai-al-${Date.now()}-${actionsApplied.length}`, label: `Alignment set to ${al}` });
        actionExpectations.push({ kind: 'text_align', expectedValue: al, description: `Alignment ${al}` });
        updaters.push((prev) => ({ ...prev, subtitleStyle: { ...prev.subtitleStyle, textAlign: al } }));
        break;
      }

      case 'set_shayari': {
        if (!act.lines) break;
        const hasExistingShayari = baseProject.shayariText.trim().length > 0;
        if (hasExistingShayari && !options?.allowShayariOverwrite) {
          pendingShayariDraft = {
            title: act.title || baseProject.title || 'New Shayari',
            emotion: act.emotion || baseProject.emotion || 'romantic',
            lines: act.lines,
            caption: act.caption,
            hashtags: act.hashtags,
          };
          break;
        }
        actionsApplied.push({ id: `ai-sh-${Date.now()}-${actionsApplied.length}`, label: 'Updated active reel Shayari' });
        actionExpectations.push({ kind: 'timeline_sync', description: 'Shayari timeline sync' });
        updaters.push((prev) => {
          const nextText = act.lines!;
          const scenes = buildRuleBasedScenePlan({
            shayariText: nextText,
            durationSec: prev.duration,
            overrideEmotion: act.emotion || prev.emotion,
            preferences: prefs,
          });
          const kineticPlan = buildKineticTypographyPlan({
            shayariText: nextText,
            durationSec: prev.duration,
            overrideEmotion: act.emotion || prev.emotion,
            audioAnalysis: prev.audioAnalysis,
            speechSegments: prev.voiceover.detectedSegments,
          });
          return {
            ...prev,
            ...(act.title ? { title: act.title } : {}),
            shayariText: nextText,
            ...(act.emotion ? { emotion: act.emotion } : {}),
            ...(act.caption ? { caption: act.caption } : {}),
            ...(act.hashtags?.length ? { hashtags: act.hashtags } : {}),
            scenePlan: scenes,
            kineticPlan,
            subtitles: scenePlanToSubtitleCues(scenes, prev.duration, '', prev.voiceover.detectedSegments),
          };
        });
        break;
      }
    }
  }

  if (updaters.length === 0) {
    return { actionExpectations: [], actionsApplied: [], failedParts, addedEffects, removedEffects, pendingShayariDraft };
  }

  const projectUpdater = (prev: ReelProject): ReelProject => {
    let curr = prev;
    for (const fn of updaters) {
      curr = fn(curr);
    }
    return curr;
  };

  return {
    projectUpdater,
    actionExpectations,
    actionsApplied,
    failedParts,
    addedEffects,
    removedEffects,
    pendingShayariDraft,
  };
}

function buildSanitizedStudioSummary(ctx: CompanionContext): string {
  const p = ctx.project;
  const userProjects = ctx.projects.filter((pr) => !pr.isDemo).slice(0, 5);
  const voiceSummary =
    p.voiceover.source === 'none'
      ? 'none attached'
      : `${p.voiceover.label || 'voice'} (${Math.round(p.voiceover.durationSec || 0)}s, vol ${p.voiceover.volume}%)`;
  const musicSummary =
    p.music.source === 'none'
      ? 'muted/none'
      : `${p.music.title} (${p.music.category}, vol ${p.music.volume}%)`;

  return [
    `Active reel title: "${p.title || 'Untitled'}"`,
    `Active Shayari:\n${(p.shayariText || '(empty)').slice(0, 1200)}`,
    `Mood: ${p.emotion || 'romantic'} | Template: ${p.reelTemplate || 'ai-auto'} | Duration: ${p.duration}s | Resolution: ${p.resolution}`,
    `Text style: font ${p.subtitleStyle.fontFamily}, size ${p.subtitleStyle.fontSize}px, animation ${p.subtitleStyle.animation || 'glow'}, particles ${p.particleType || 'none'}`,
    `Audio: music ${musicSummary} | voice ${voiceSummary}`,
    userProjects.length > 0
      ? `Recent saved projects: ${userProjects.map((pr) => `"${pr.title}" (${pr.emotion || 'custom'})`).join(', ')}`
      : 'Saved projects: none yet',
  ].join('\n');
}

async function callBackendConversationalAssistant(
  input: string,
  ctx: CompanionContext,
  lang: UserLangStyle
): Promise<AssistantResponse> {
  const hinglish = lang !== 'english';
  try {
    const idToken = ctx.uid ? await getFirebaseIdToken() : null;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (idToken) {
      headers.Authorization = `Bearer ${idToken}`;
    }

    const resp = await apiFetch('/api/ai/assistant', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        conversationId: ctx.conversationId || 'default',
        message: input,
        history: ctx.history.slice(-10).map((m) => ({ role: m.role, text: m.text })),
        studioSummary: buildSanitizedStudioSummary(ctx),
        preferredProvider: 'auto',
      }),
    });

    const data = (await resp.json()) as {
      ok?: boolean;
      provider?: 'gemini' | 'openai';
      model?: string;
      error?: string;
      code?: string;
      usage?: {
        inputTokens: number | null;
        outputTokens: number | null;
        totalTokens: number | null;
      };
      output?: {
        replyText?: string;
        actions?: BackendValidatedAction[];
        shayariDraft?: {
          title: string;
          emotion: ReelEmotion;
          lines: string;
          caption?: string;
          hashtags?: string[];
        } | null;
        navigationTarget?: DashboardSection | null;
      };
    };

    if (!resp.ok || !data.ok || !data.output?.replyText) {
      return {
        replyText:
          data.error ||
          (hinglish
            ? 'Abhi assistant se jawab nahi mil paaya. Kripya thodi der baad dobara koshish karein.'
            : 'The assistant could not complete that request right now. Please try again in a moment.'),
        actionsApplied: [],
        pendingProposals: [],
        isError: true,
        retryText: input,
      };
    }

    const explicitConfirm = /(confirm|replace|yes|haan|ha\b|badal do|overwrite)/.test(
      input.toLowerCase()
    );
    const applied = applyStructuredActionsToProject(
      data.output.actions || [],
      ctx.project,
      ctx.preferences,
      { allowShayariOverwrite: explicitConfirm }
    );

    if (ctx.uid && data.usage && data.provider && data.model) {
      syncAiUsageSummaryToCloud(ctx.uid, {
        provider: data.provider,
        model: data.model,
        inputTokens: data.usage.inputTokens,
        outputTokens: data.usage.outputTokens,
        totalTokens: data.usage.totalTokens,
      }).catch(() => undefined);
    }

    const providerLabel = data.provider === 'openai' ? 'OpenAI GPT' : 'Google Gemini';
    let replyText = data.output.replyText;
    if (applied.pendingShayariDraft && !data.output.shayariDraft) {
      replyText += hinglish
        ? '\n\nAapki reel mein pehle se Shayari likhi hai. Kya main use is nayi Shayari se replace kar doon?'
        : '\n\nYour reel already has Shayari text. Would you like me to replace it with this draft?';
    }
    if (applied.failedParts.length > 0) {
      replyText = `${replyText}\n\n${applied.failedParts.join('\n')}`;
    }

    const effectiveDraft = data.output.shayariDraft || applied.pendingShayariDraft || null;

    return {
      replyText,
      projectUpdater: applied.projectUpdater,
      actionExpectations: applied.actionExpectations,
      actionsApplied: applied.actionsApplied,
      pendingProposals: [],
      failedParts: applied.failedParts,
      addedEffects: applied.addedEffects,
      removedEffects: applied.removedEffects,
      shayariDraft: effectiveDraft
        ? {
            title: effectiveDraft.title,
            emotion: effectiveDraft.emotion,
            lines: effectiveDraft.lines,
            caption: effectiveDraft.caption,
            hashtags: effectiveDraft.hashtags,
            providerLabel,
          }
        : undefined,
      navigationTarget: data.output.navigationTarget || undefined,
      providerLabel,
    };
  } catch {
    return {
      replyText: hinglish
        ? 'Network ya server issue ki wajah se assistant abhi connect nahi ho paaya. Dobara try karein.'
        : 'Could not reach the assistant right now. Please check your connection and try again.',
      actionsApplied: [],
      pendingProposals: [],
      isError: true,
      retryText: input,
    };
  }
}
