import type {
  DetectedCreativeProblem,
  EffectPerformanceStat,
  EmotionMappingRule,
  GlobalCreativeIntelligence,
  HindiSubtitleFont,
  IndividualCreativeMemory,
  LearnedCreativeRule,
  LearningEventType,
  LearningHistoryEntry,
  LearningSessionEvent,
  MemoryDirectorRecommendation,
  MusicCategory,
  MusicPreferenceStat,
  ParticleKind,
  ReelEmotion,
  ReelProject,
  ReelTemplateId,
  SlideTransition,
  SuggestedTemplateOrEffect,
  TemplatePerformanceStat,
  TextAnimationRule,
  TextAnimationStyle,
  VideoDuration,
  VisualEffectsConfig,
  VoiceTimingLesson,
} from '../types/reel';
import {
  EMOTION_PRESETS,
  REEL_TEMPLATES,
  detectEmotionFromText,
  getBuiltInTemplateById,
} from './creativeDirector';

export const ASSISTANT_RULE_VERSION = 'reelsuno-learning-v1.0.0';
export const REELSUNO_OWNER_EMAIL = 'mahiwa.co@gmail.com';

export const MIN_INDIVIDUAL_SAMPLES = 2;
export const MIN_INDIVIDUAL_CONFIDENCE = 0.58;
export const MIN_GLOBAL_SAMPLES = 5;
export const MIN_GLOBAL_CONFIDENCE = 0.65;

export function isVerifiedOwnerAccount(
  email?: string | null,
  emailVerified?: boolean | null
): boolean {
  return (
    Boolean(emailVerified) &&
    typeof email === 'string' &&
    email.trim().toLowerCase() === REELSUNO_OWNER_EMAIL
  );
}

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function computeConfidence(netScore: number, totalSamples: number): number {
  if (totalSamples <= 0) return 0;
  // Smooth Bayesian-like confidence: blends positive ratio with sample volume
  const avgSignal = clamp((netScore / Math.max(1, totalSamples) + 2) / 5, 0.05, 0.99);
  const volumeWeight = totalSamples / (totalSamples + 2.5);
  return Number(clamp(avgSignal * 0.72 + volumeWeight * 0.28, 0.1, 0.98).toFixed(2));
}

function humanizeEffectKey(effectKey: string): {
  label: string;
  category: EffectPerformanceStat['category'];
} {
  if (effectKey.startsWith('particle:')) {
    const raw = effectKey.slice('particle:'.length);
    return {
      label: `${raw.replace(/-/g, ' ')} particles`,
      category: 'particle',
    };
  }
  if (effectKey.startsWith('vfx:')) {
    const raw = effectKey.slice('vfx:'.length);
    const map: Record<string, string> = {
      lightSweep: 'Moving Light Sweep',
      textReflection: 'Text Shine & Reflection',
      lensFlare: 'Lens Flare',
      lightRays: 'Light Rays',
      glowBreathing: 'Soft Glow Breathing',
    };
    return {
      label: map[raw] || raw,
      category: 'visual-effect',
    };
  }
  if (effectKey.startsWith('anim:')) {
    const raw = effectKey.slice('anim:'.length);
    return {
      label: `${raw.replace(/-/g, ' ')} animation`,
      category: 'animation',
    };
  }
  if (effectKey.startsWith('transition:')) {
    const raw = effectKey.slice('transition:'.length);
    return {
      label: `${raw.replace(/-/g, ' ')} transition`,
      category: 'transition',
    };
  }
  return {
    label: effectKey,
    category: 'visual-effect',
  };
}

export function extractAppliedEffectsFromProject(project: ReelProject): string[] {
  const effects: string[] = [];
  if (project.particleType && project.particleType !== 'none') {
    effects.push(`particle:${project.particleType}`);
  }
  if (project.subtitleStyle?.animation) {
    effects.push(`anim:${project.subtitleStyle.animation}`);
  }
  if (project.globalTransition) {
    effects.push(`transition:${project.globalTransition}`);
  }
  const vfx = project.visualEffects;
  if (vfx?.lightSweep) effects.push('vfx:lightSweep');
  if (vfx?.textReflection) effects.push('vfx:textReflection');
  if (vfx?.lensFlare) effects.push('vfx:lensFlare');
  if (vfx?.lightRays) effects.push('vfx:lightRays');
  if (vfx?.glowBreathing) effects.push('vfx:glowBreathing');
  return Array.from(new Set(effects)).slice(0, 16);
}

export function createEmptyVoiceTimingLesson(): VoiceTimingLesson {
  return {
    sampleCount: 0,
    avgStartOffsetSec: 0.25,
    preferredVoiceVolume: 108,
    preferredMusicVolumeWithVoice: 34,
    autoDuckRate: 1,
    confidence: 0,
    note: 'Text enters smoothly after spoken voice onset with auto-ducked music.',
    updatedAt: new Date().toISOString(),
  };
}

export function createDefaultIndividualMemory(uidScope: string): IndividualCreativeMemory {
  return {
    uidScope: uidScope || 'guest',
    assistantVersion: ASSISTANT_RULE_VERSION,
    totalEvents: 0,
    creativeRules: [],
    templatePerformance: {},
    effectPerformance: {},
    musicPreferences: {},
    emotionMapping: {},
    textAnimationRules: {},
    voiceTimingLessons: createEmptyVoiceTimingLesson(),
    moodCounts: {},
    improvementRequestCounts: {},
    recentEvents: [],
    learningHistory: [],
    updatedAt: new Date().toISOString(),
  };
}

export function createDefaultGlobalIntelligence(): GlobalCreativeIntelligence {
  return {
    id: 'aggregate',
    assistantVersion: ASSISTANT_RULE_VERSION,
    totalEvents: 0,
    contributorCount: 0,
    minSampleThreshold: MIN_GLOBAL_SAMPLES,
    minConfidenceThreshold: MIN_GLOBAL_CONFIDENCE,
    creativeRules: [],
    templatePerformance: {},
    effectPerformance: {},
    musicPreferences: {},
    emotionMapping: {},
    textAnimationRules: {},
    voiceTimingLessons: createEmptyVoiceTimingLesson(),
    moodCounts: {},
    improvementRequestCounts: {},
    detectedProblems: [],
    suggestedAdditions: [],
    learningHistory: [],
    source: 'reelsuno-aggregate',
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Strictly strips all personal content (no Shayari text, no photos, no audio blobs, no emails).
 */
export function buildLearningEventFromProject(params: {
  project: ReelProject;
  sessionId: string;
  eventType: LearningEventType;
  removedEffects?: string[];
  addedEffects?: string[];
  regeneratedCount?: number;
  explicitRating?: 'love' | 'good' | 'adjust';
  feedbackTags?: string[];
  source: string;
}): LearningSessionEvent {
  const { project } = params;
  const detected = detectEmotionFromText(
    project.shayariText || '',
    project.emotion || 'romantic'
  );
  const emotion: ReelEmotion = project.emotion || detected.emotion || 'romantic';
  const preset = EMOTION_PRESETS[emotion] || EMOTION_PRESETS.romantic;
  const appliedEffects = extractAppliedEffectsFromProject(project);
  const kineticMotionsUsed = Array.from(
    new Set(
      (project.kineticPlan || [])
        .flatMap((line) => line.words.map((w) => w.motionType))
        .filter(Boolean)
    )
  ).slice(0, 14);

  const hasVoice =
    project.voiceover?.source !== 'none' && Boolean(project.voiceover?.audioDataUrl);

  const resolvedTemplate =
    project.reelTemplate && project.reelTemplate !== 'ai-auto'
      ? project.reelTemplate
      : getBuiltInTemplateById('ai-auto', emotion).id;

  return {
    id: `le-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    sessionId: params.sessionId.slice(0, 64),
    eventType: params.eventType,
    templateId: String(resolvedTemplate).slice(0, 50),
    emotion,
    appliedEffects,
    removedEffects: (params.removedEffects || []).slice(0, 12),
    addedEffects: (params.addedEffects || []).slice(0, 12),
    musicCategory: project.music?.category || preset.musicCategory,
    musicVolume: clamp(Math.round(project.music?.volume ?? 45), 0, 100),
    hasVoice,
    voiceStartOffsetSec: clamp(Number(project.voiceover?.startOffsetSec ?? 0.25), 0, 10),
    voiceVolume: clamp(Math.round(project.voiceover?.volume ?? 100), 0, 150),
    animationStyle: project.subtitleStyle?.animation || preset.animation,
    kineticMotionsUsed,
    transition: project.globalTransition || preset.transition,
    duration: ([15, 30, 45, 60].includes(project.duration) ? project.duration : 30) as VideoDuration,
    regeneratedCount: Math.max(0, Math.min(50, params.regeneratedCount || 0)),
    ...(params.explicitRating ? { explicitRating: params.explicitRating } : {}),
    ...(params.feedbackTags && params.feedbackTags.length > 0
      ? { feedbackTags: params.feedbackTags.map((t) => String(t).slice(0, 40)).slice(0, 10) }
      : {}),
    source: params.source.slice(0, 48),
    assistantVersion: ASSISTANT_RULE_VERSION,
    createdAt: new Date().toISOString(),
  };
}

function getEventSignalWeight(event: LearningSessionEvent): number {
  if (event.explicitRating === 'love') return 3.2;
  if (event.explicitRating === 'adjust') return -2.8;
  if (event.explicitRating === 'good') return 1.5;

  switch (event.eventType) {
    case 'saved_project':
      return 2.0;
    case 'ai_suggestion_accepted':
      return 1.6;
    case 'ai_suggestion_rejected':
      return -2.2;
    case 'regenerated':
      return -1.5;
    case 'manual_edit':
      return event.removedEffects.length > event.addedEffects.length ? -0.6 : 0.9;
    case 'downloaded':
      // Raw download is weighted gently below explicit satisfaction & saves
      return event.regeneratedCount > 0 ? 0.25 : 0.7;
    case 'reel_generated':
    default:
      return 0.6;
  }
}

function pruneRecordByScore<T extends { netScore?: number; confidence?: number; uses?: number; appliedCount?: number }>(
  rec: Record<string, T>,
  maxEntries: number
): Record<string, T> {
  const entries = Object.entries(rec);
  if (entries.length <= maxEntries) return rec;
  entries.sort((a, b) => {
    const volA = (a[1].uses ?? a[1].appliedCount ?? 0) + Math.abs(a[1].netScore ?? 0);
    const volB = (b[1].uses ?? b[1].appliedCount ?? 0) + Math.abs(b[1].netScore ?? 0);
    return volB - volA;
  });
  return Object.fromEntries(entries.slice(0, maxEntries));
}

function mergeEventIntoCoreStats(
  state: {
    totalEvents: number;
    templatePerformance: Record<string, TemplatePerformanceStat>;
    effectPerformance: Record<string, EffectPerformanceStat>;
    musicPreferences: Record<string, MusicPreferenceStat>;
    emotionMapping: Partial<Record<ReelEmotion, EmotionMappingRule>>;
    textAnimationRules: Record<string, TextAnimationRule>;
    voiceTimingLessons: VoiceTimingLesson;
    moodCounts: Partial<Record<ReelEmotion, number>>;
    improvementRequestCounts: Record<string, number>;
    creativeRules: LearnedCreativeRule[];
    learningHistory: LearningHistoryEntry[];
  },
  event: LearningSessionEvent,
  scope: 'individual' | 'global',
  minSamples: number,
  minConfidence: number,
  allowHistoryAppend = true
): { changedRuleSummaries: string[] } {
  const signal = getEventSignalWeight(event);
  const now = event.createdAt || new Date().toISOString();

  state.totalEvents = Math.max(0, state.totalEvents) + 1;
  state.moodCounts[event.emotion] = (state.moodCounts[event.emotion] || 0) + 1;

  // 1. Template Performance
  const tplKey = event.templateId;
  const prevTpl = state.templatePerformance[tplKey] || {
    templateId: tplKey,
    uses: 0,
    saves: 0,
    downloads: 0,
    loveCount: 0,
    adjustCount: 0,
    regenerateCount: 0,
    rejectionCount: 0,
    netScore: 0,
    confidence: 0,
    lastUsedAt: now,
  };
  const nextUses = prevTpl.uses + (event.eventType === 'reel_generated' || prevTpl.uses === 0 ? 1 : 0);
  const nextTplNet = Number((prevTpl.netScore + signal).toFixed(2));
  const totalTplSamples =
    nextUses +
    prevTpl.saves +
    prevTpl.loveCount +
    prevTpl.adjustCount +
    prevTpl.rejectionCount +
    (event.eventType === 'saved_project' ? 1 : 0);
  state.templatePerformance[tplKey] = {
    ...prevTpl,
    uses: nextUses,
    saves: prevTpl.saves + (event.eventType === 'saved_project' ? 1 : 0),
    downloads: prevTpl.downloads + (event.eventType === 'downloaded' ? 1 : 0),
    loveCount: prevTpl.loveCount + (event.explicitRating === 'love' ? 1 : 0),
    adjustCount: prevTpl.adjustCount + (event.explicitRating === 'adjust' ? 1 : 0),
    regenerateCount: prevTpl.regenerateCount + (event.eventType === 'regenerated' ? 1 : 0),
    rejectionCount: prevTpl.rejectionCount + (event.eventType === 'ai_suggestion_rejected' ? 1 : 0),
    netScore: nextTplNet,
    confidence: computeConfidence(nextTplNet, Math.max(1, totalTplSamples)),
    lastUsedAt: now,
  };
  state.templatePerformance = pruneRecordByScore(state.templatePerformance, 45);

  // 2. Effect Performance (applied, kept, manually added, manually removed)
  for (const effKey of event.appliedEffects) {
    const meta = humanizeEffectKey(effKey);
    const prevEff = state.effectPerformance[effKey] || {
      effectKey: effKey,
      label: meta.label,
      category: meta.category,
      appliedCount: 0,
      keptCount: 0,
      manualAddCount: 0,
      manualRemoveCount: 0,
      loveCount: 0,
      adjustCount: 0,
      netScore: 0,
      confidence: 0,
    };
    const isKeepEvent =
      event.eventType === 'saved_project' ||
      event.eventType === 'ai_suggestion_accepted' ||
      event.explicitRating === 'love' ||
      event.explicitRating === 'good';
    const effDelta =
      event.explicitRating === 'love'
        ? 2.2
        : event.explicitRating === 'adjust'
          ? -1.6
          : event.eventType === 'saved_project'
            ? 1.4
            : event.eventType === 'ai_suggestion_rejected'
              ? -1.8
              : event.eventType === 'downloaded'
                ? 0.45
                : 0.35;
    const nextEffNet = Number((prevEff.netScore + effDelta).toFixed(2));
    const samples = prevEff.appliedCount + 1 + prevEff.manualRemoveCount + prevEff.manualAddCount;
    state.effectPerformance[effKey] = {
      ...prevEff,
      appliedCount: prevEff.appliedCount + 1,
      keptCount: prevEff.keptCount + (isKeepEvent ? 1 : 0),
      loveCount: prevEff.loveCount + (event.explicitRating === 'love' ? 1 : 0),
      adjustCount: prevEff.adjustCount + (event.explicitRating === 'adjust' ? 1 : 0),
      netScore: nextEffNet,
      confidence: computeConfidence(nextEffNet, samples),
    };
  }

  for (const remKey of event.removedEffects) {
    const meta = humanizeEffectKey(remKey);
    const prevEff = state.effectPerformance[remKey] || {
      effectKey: remKey,
      label: meta.label,
      category: meta.category,
      appliedCount: 1,
      keptCount: 0,
      manualAddCount: 0,
      manualRemoveCount: 0,
      loveCount: 0,
      adjustCount: 0,
      netScore: 0,
      confidence: 0,
    };
    const nextEffNet = Number((prevEff.netScore - 2.1).toFixed(2));
    const samples = prevEff.appliedCount + prevEff.manualRemoveCount + 1;
    state.effectPerformance[remKey] = {
      ...prevEff,
      manualRemoveCount: prevEff.manualRemoveCount + 1,
      netScore: nextEffNet,
      confidence: computeConfidence(nextEffNet, samples),
    };
    const reqKey = `Reduce/avoid ${meta.label}`;
    state.improvementRequestCounts[reqKey] = (state.improvementRequestCounts[reqKey] || 0) + 1;
  }

  for (const addKey of event.addedEffects) {
    const meta = humanizeEffectKey(addKey);
    const prevEff = state.effectPerformance[addKey] || {
      effectKey: addKey,
      label: meta.label,
      category: meta.category,
      appliedCount: 0,
      keptCount: 0,
      manualAddCount: 0,
      manualRemoveCount: 0,
      loveCount: 0,
      adjustCount: 0,
      netScore: 0,
      confidence: 0,
    };
    const nextEffNet = Number((prevEff.netScore + 1.4).toFixed(2));
    const samples = prevEff.appliedCount + prevEff.manualAddCount + 1;
    state.effectPerformance[addKey] = {
      ...prevEff,
      appliedCount: prevEff.appliedCount + 1,
      manualAddCount: prevEff.manualAddCount + 1,
      keptCount: prevEff.keptCount + 1,
      netScore: nextEffNet,
      confidence: computeConfidence(nextEffNet, samples),
    };
  }
  state.effectPerformance = pruneRecordByScore(state.effectPerformance, 50);

  // 3. Music Preferences
  const musicKey = `${event.emotion}::${event.musicCategory}`;
  const prevMusic = state.musicPreferences[musicKey] || {
    key: musicKey,
    emotion: event.emotion,
    category: event.musicCategory,
    uses: 0,
    keeps: 0,
    switchesAway: 0,
    avgVolume: event.musicVolume,
    netScore: 0,
    confidence: 0,
  };
  const musicUses = prevMusic.uses + 1;
  const musicDelta = signal >= 0 ? Math.max(0.5, signal * 0.7) : signal * 0.7;
  const nextMusicNet = Number((prevMusic.netScore + musicDelta).toFixed(2));
  state.musicPreferences[musicKey] = {
    ...prevMusic,
    uses: musicUses,
    keeps: prevMusic.keeps + (signal > 0.5 ? 1 : 0),
    switchesAway: prevMusic.switchesAway + (event.eventType === 'regenerated' || event.explicitRating === 'adjust' ? 1 : 0),
    avgVolume: Math.round((prevMusic.avgVolume * prevMusic.uses + event.musicVolume) / musicUses),
    netScore: nextMusicNet,
    confidence: computeConfidence(nextMusicNet, musicUses),
  };
  state.musicPreferences = pruneRecordByScore(state.musicPreferences, 45);

  // 4. Text Animation Rules
  const animKeys = Array.from(
    new Set([event.animationStyle, ...event.kineticMotionsUsed.slice(0, 4)])
  );
  for (const aKey of animKeys) {
    const prevAnim = state.textAnimationRules[aKey] || {
      animation: aKey,
      uses: 0,
      keeps: 0,
      manualChanges: 0,
      loveCount: 0,
      adjustCount: 0,
      successScore: 0,
      confidence: 0,
    };
    const nextAnimUses = prevAnim.uses + 1;
    const nextScore = Number((prevAnim.successScore + signal * 0.75).toFixed(2));
    state.textAnimationRules[aKey] = {
      ...prevAnim,
      uses: nextAnimUses,
      keeps: prevAnim.keeps + (signal >= 1 ? 1 : 0),
      manualChanges: prevAnim.manualChanges + (event.eventType === 'manual_edit' ? 1 : 0),
      loveCount: prevAnim.loveCount + (event.explicitRating === 'love' ? 1 : 0),
      adjustCount: prevAnim.adjustCount + (event.explicitRating === 'adjust' ? 1 : 0),
      successScore: nextScore,
      confidence: computeConfidence(nextScore, nextAnimUses),
    };
  }

  // 5. Voice Timing Lessons
  if (event.hasVoice) {
    const prevV = state.voiceTimingLessons;
    const n = prevV.sampleCount + 1;
    const avgOffset = Number(
      ((prevV.avgStartOffsetSec * prevV.sampleCount + event.voiceStartOffsetSec) / n).toFixed(2)
    );
    const prefVoiceVol = Math.round(
      (prevV.preferredVoiceVolume * prevV.sampleCount + event.voiceVolume) / n
    );
    const prefMusicWithVoice = Math.round(
      (prevV.preferredMusicVolumeWithVoice * prevV.sampleCount + event.musicVolume) / n
    );
    state.voiceTimingLessons = {
      sampleCount: n,
      avgStartOffsetSec: avgOffset,
      preferredVoiceVolume: prefVoiceVol,
      preferredMusicVolumeWithVoice: prefMusicWithVoice,
      autoDuckRate: 1,
      confidence: computeConfidence(n * 1.4, n),
      note: `Voice clips perform best with ${avgOffset}s onset buffer, ${prefVoiceVol}% voice level & ${prefMusicWithVoice}% ducked music.`,
      updatedAt: now,
    };
  }

  // 6. Improvement tags from explicit feedback
  if (event.feedbackTags && event.feedbackTags.length > 0) {
    for (const tag of event.feedbackTags) {
      if (tag === 'needs-tweak' || tag === 'adjust' || event.explicitRating === 'adjust') {
        const key = `${EMOTION_PRESETS[event.emotion]?.label || event.emotion}: pacing / effect polish`;
        state.improvementRequestCounts[key] = (state.improvementRequestCounts[key] || 0) + 1;
      } else if (tag !== 'loved-style') {
        state.improvementRequestCounts[tag] = (state.improvementRequestCounts[tag] || 0) + 1;
      }
    }
  }

  // 7. Re-evaluate Confidence-Gated Emotion Mappings & Creative Rules for the touched emotion
  const changedRuleSummaries: string[] = [];
  const moodSampleCount = state.moodCounts[event.emotion] || 0;

  if (moodSampleCount >= minSamples) {
    // Best template scoring well in general / last used for this emotion
    const topTpl = Object.values(state.templatePerformance)
      .filter((t) => t.uses + t.saves >= minSamples)
      .sort((a, b) => b.netScore * b.confidence - a.netScore * a.confidence)[0];

    const bestParticle = Object.values(state.effectPerformance)
      .filter(
        (e) =>
          e.category === 'particle' &&
          e.appliedCount >= minSamples &&
          e.manualRemoveCount < e.keptCount + e.manualAddCount + 1
      )
      .sort((a, b) => b.netScore - a.netScore)[0];

    const bestAnim = Object.values(state.effectPerformance)
      .filter((e) => e.category === 'animation' && e.appliedCount >= minSamples)
      .sort((a, b) => b.netScore - a.netScore)[0];

    const bestTransition = Object.values(state.effectPerformance)
      .filter((e) => e.category === 'transition' && e.appliedCount >= minSamples)
      .sort((a, b) => b.netScore - a.netScore)[0];

    const bestMusicForMood = Object.values(state.musicPreferences)
      .filter((m) => m.emotion === event.emotion && m.uses >= minSamples)
      .sort((a, b) => b.netScore - a.netScore)[0];

    const bestVisualLayers = Object.values(state.effectPerformance)
      .filter(
        (e) =>
          e.category === 'visual-effect' &&
          e.netScore > 0.8 &&
          e.manualRemoveCount <= e.manualAddCount
      )
      .sort((a, b) => b.netScore - a.netScore)
      .slice(0, 3)
      .map((e) => e.effectKey.replace('vfx:', ''));

    const preset = EMOTION_PRESETS[event.emotion] || EMOTION_PRESETS.romantic;
    const candidateTpl =
      topTpl && topTpl.netScore > 0
        ? topTpl.templateId
        : getBuiltInTemplateById('ai-auto', event.emotion).id;
    const candidateParticle = (
      bestParticle && bestParticle.netScore > 0
        ? bestParticle.effectKey.replace('particle:', '')
        : preset.particleType
    ) as ParticleKind;
    const candidateAnim = (
      bestAnim && bestAnim.netScore > 0
        ? bestAnim.effectKey.replace('anim:', '')
        : preset.animation
    ) as TextAnimationStyle;
    const candidateTrans = (
      bestTransition && bestTransition.netScore > 0
        ? bestTransition.effectKey.replace('transition:', '')
        : preset.transition
    ) as SlideTransition;
    const candidateMusic = bestMusicForMood?.category || preset.musicCategory;

    const aggregateRuleConfidence = Number(
      clamp(
        Math.max(
          topTpl?.confidence || 0,
          bestMusicForMood?.confidence || 0,
          computeConfidence(Math.max(1, signal + moodSampleCount * 0.9), moodSampleCount)
        ),
        0,
        0.97
      ).toFixed(2)
    );

    if (aggregateRuleConfidence >= minConfidence) {
      const ruleId = `${scope}-rule-${event.emotion}`;
      const prevRule = state.creativeRules.find((r) => r.id === ruleId);
      const nextRule: LearnedCreativeRule = {
        id: ruleId,
        scope,
        emotion: event.emotion,
        recommendedTemplateId: candidateTpl,
        recommendedParticle: candidateParticle,
        recommendedAnimation: candidateAnim,
        recommendedTransition: candidateTrans,
        recommendedMusicCategory: candidateMusic,
        recommendedVisualEffects: bestVisualLayers,
        confidence: aggregateRuleConfidence,
        sampleCount: moodSampleCount,
        positiveScore: Number(((topTpl?.netScore || 1) + (bestMusicForMood?.netScore || 1)).toFixed(2)),
        reason: `Learned across ${moodSampleCount} ${preset.label} sessions (${Math.round(
          aggregateRuleConfidence * 100
        )}% confidence).`,
        updatedAt: now,
      };

      state.emotionMapping[event.emotion] = {
        emotion: event.emotion,
        preferredTemplateId: candidateTpl,
        preferredParticle: candidateParticle,
        preferredAnimation: candidateAnim,
        preferredTransition: candidateTrans,
        preferredMusicCategory: candidateMusic,
        sampleCount: moodSampleCount,
        confidence: aggregateRuleConfidence,
        updatedAt: now,
      };

      const filtered = state.creativeRules.filter((r) => r.id !== ruleId);
      state.creativeRules = [nextRule, ...filtered].slice(0, 24);

      const ruleChanged =
        !prevRule ||
        prevRule.recommendedTemplateId !== nextRule.recommendedTemplateId ||
        prevRule.recommendedAnimation !== nextRule.recommendedAnimation ||
        prevRule.recommendedParticle !== nextRule.recommendedParticle ||
        Math.abs(prevRule.confidence - nextRule.confidence) >= 0.08;

      if (ruleChanged && allowHistoryAppend) {
        const tplName =
          REEL_TEMPLATES.find((t) => t.id === candidateTpl)?.name || candidateTpl;
        const summary = `${preset.label} rule updated → "${tplName}", ${candidateAnim}, ${candidateMusic} music (${Math.round(
          aggregateRuleConfidence * 100
        )}% conf · ${moodSampleCount} samples)`;
        changedRuleSummaries.push(summary);
        state.learningHistory = [
          {
            id: `lh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            timestamp: now,
            scope,
            source: event.source,
            summary,
            ruleVersion: ASSISTANT_RULE_VERSION,
            confidence: aggregateRuleConfidence,
          },
          ...state.learningHistory,
        ].slice(0, 40);
      }
    }
  }

  return { changedRuleSummaries };
}

export function applyLearningEventToIndividualMemory(
  memory: IndividualCreativeMemory,
  event: LearningSessionEvent
): IndividualCreativeMemory {
  const safeBase = validateAndNormalizeIndividualMemory(memory, memory.uidScope);
  const clone: IndividualCreativeMemory = JSON.parse(JSON.stringify(safeBase));

  mergeEventIntoCoreStats(
    clone,
    event,
    'individual',
    MIN_INDIVIDUAL_SAMPLES,
    MIN_INDIVIDUAL_CONFIDENCE,
    true
  );

  clone.assistantVersion = ASSISTANT_RULE_VERSION;
  clone.recentEvents = [event, ...clone.recentEvents].slice(0, 30);
  clone.updatedAt = event.createdAt || new Date().toISOString();
  return clone;
}

export function deriveGlobalProblemsAndSuggestions(
  globalMem: GlobalCreativeIntelligence
): {
  detectedProblems: DetectedCreativeProblem[];
  suggestedAdditions: SuggestedTemplateOrEffect[];
} {
  const problems: DetectedCreativeProblem[] = [];
  const suggestions: SuggestedTemplateOrEffect[] = [];

  // 1. Frequently removed or low-confidence effects -> Problem report
  const rejectedEffects = Object.values(globalMem.effectPerformance)
    .filter((e) => e.manualRemoveCount >= 2 || (e.adjustCount >= 2 && e.netScore < 0))
    .sort((a, b) => b.manualRemoveCount - a.manualRemoveCount)
    .slice(0, 5);

  for (const eff of rejectedEffects) {
    const evidence = eff.manualRemoveCount + eff.adjustCount;
    const conf = computeConfidence(evidence * 1.4, evidence + 1);
    problems.push({
      id: `prob-eff-${eff.effectKey}`,
      area: 'effect',
      title: `Users frequently remove or adjust "${eff.label}"`,
      evidenceCount: evidence,
      confidence: conf,
      recommendation: `Reduce default intensity or stop auto-enabling "${eff.label}" unless explicitly requested.`,
    });
  }

  // 2. High-regeneration templates -> Problem report
  const strugglingTpls = Object.values(globalMem.templatePerformance)
    .filter((t) => t.regenerateCount + t.adjustCount >= 2 && t.netScore <= 0)
    .sort((a, b) => b.regenerateCount - a.regenerateCount)
    .slice(0, 3);

  for (const tpl of strugglingTpls) {
    const tplName = REEL_TEMPLATES.find((r) => r.id === tpl.templateId)?.name || tpl.templateId;
    const evidence = tpl.regenerateCount + tpl.adjustCount;
    problems.push({
      id: `prob-tpl-${tpl.templateId}`,
      area: 'template',
      title: `"${tplName}" triggers higher regeneration or tweak requests`,
      evidenceCount: evidence,
      confidence: computeConfidence(evidence * 1.2, evidence + 2),
      recommendation: `Pair "${tplName}" with softer contrast or refine its default word timing pacing.`,
    });
  }

  // 3. AI-Generated Suggestions based on trending mood + effect wins
  const topMoods = Object.entries(globalMem.moodCounts)
    .filter(([, count]) => (count || 0) >= 3)
    .sort((a, b) => (b[1] || 0) - (a[1] || 0))
    .slice(0, 3);

  const topManualAdds = Object.values(globalMem.effectPerformance)
    .filter((e) => e.manualAddCount >= 2 && e.netScore > 0)
    .sort((a, b) => b.manualAddCount - a.manualAddCount)
    .slice(0, 3);

  for (const [moodKey, count] of topMoods) {
    const mood = moodKey as ReelEmotion;
    const preset = EMOTION_PRESETS[mood];
    if (!preset) continue;
    const topAdd = topManualAdds[0];
    suggestions.push({
      id: `sug-tpl-${mood}`,
      kind: 'template',
      title: topAdd
        ? `New "${preset.label} + ${topAdd.label}" Signature Preset`
        : `Expanded "${preset.label}" Variation Pack`,
      basedOnMood: mood,
      supportCount: count || 0,
      confidence: computeConfidence((count || 0) * 1.3, (count || 0) + 2),
      rationale: `${preset.label} accounts for ${count} creative sessions${
        topAdd ? ` and creators manually add ${topAdd.label} (${topAdd.manualAddCount} times)` : ''
      }.`,
    });
  }

  for (const add of topManualAdds) {
    suggestions.push({
      id: `sug-eff-${add.effectKey}`,
      kind: 'effect',
      title: `Promote "${add.label}" in Quick AI Director`,
      basedOnMood: (topMoods[0]?.[0] as ReelEmotion) || 'romantic',
      supportCount: add.manualAddCount,
      confidence: add.confidence,
      rationale: `Manually enabled ${add.manualAddCount} times with positive save/keep outcomes.`,
    });
  }

  return {
    detectedProblems: problems.slice(0, 6),
    suggestedAdditions: suggestions.slice(0, 6),
  };
}

export function applyLearningEventToGlobalIntelligence(
  globalMem: GlobalCreativeIntelligence,
  event: LearningSessionEvent,
  options?: { isNewContributor?: boolean }
): GlobalCreativeIntelligence {
  const safeBase = validateAndNormalizeGlobalIntelligence(globalMem);
  const clone: GlobalCreativeIntelligence = JSON.parse(JSON.stringify(safeBase));

  if (options?.isNewContributor) {
    clone.contributorCount = Math.max(1, clone.contributorCount + 1);
  } else if (clone.contributorCount === 0) {
    clone.contributorCount = 1;
  }

  mergeEventIntoCoreStats(
    clone,
    event,
    'global',
    MIN_GLOBAL_SAMPLES,
    MIN_GLOBAL_CONFIDENCE,
    true
  );

  const insights = deriveGlobalProblemsAndSuggestions(clone);
  clone.detectedProblems = insights.detectedProblems;
  clone.suggestedAdditions = insights.suggestedAdditions;
  clone.assistantVersion = ASSISTANT_RULE_VERSION;
  clone.source = event.source || 'reelsuno-aggregate';
  clone.updatedAt = event.createdAt || new Date().toISOString();
  return clone;
}

/**
 * Memory-Aware Creative Director Resolver.
 * Combines Individual UID Memory (highest priority when confident) + Global Intelligence
 * (minimum-sample gated) to personalize template, mood, particles, animation, VFX, music & timing.
 */
export function resolveMemoryAwareDirectorRecommendations(params: {
  shayariText: string;
  explicitEmotion?: ReelEmotion;
  explicitTemplateId?: ReelTemplateId;
  learningEnabled: boolean;
  individualMemory?: IndividualCreativeMemory | null;
  globalIntelligence?: GlobalCreativeIntelligence | null;
}): MemoryDirectorRecommendation {
  const detected = detectEmotionFromText(
    params.shayariText || '',
    params.explicitEmotion || 'romantic'
  );
  const targetEmotion: ReelEmotion = params.explicitEmotion || detected.emotion || 'romantic';
  const preset = EMOTION_PRESETS[targetEmotion] || EMOTION_PRESETS.romantic;

  const indMem = params.learningEnabled ? params.individualMemory : null;
  const globMem = params.globalIntelligence;

  const indRule = indMem?.creativeRules.find(
    (r) =>
      r.emotion === targetEmotion &&
      r.sampleCount >= MIN_INDIVIDUAL_SAMPLES &&
      r.confidence >= MIN_INDIVIDUAL_CONFIDENCE
  );
  const globRule = globMem?.creativeRules.find(
    (r) =>
      r.emotion === targetEmotion &&
      r.sampleCount >= MIN_GLOBAL_SAMPLES &&
      r.confidence >= MIN_GLOBAL_CONFIDENCE
  );

  // Collect effects to avoid (individually removed >= 2 times, or globally strongly rejected)
  const avoidEffects = new Set<string>();
  if (indMem) {
    for (const eff of Object.values(indMem.effectPerformance)) {
      if (eff.manualRemoveCount >= 2 && eff.netScore < 0) {
        avoidEffects.add(eff.effectKey);
      }
    }
  }
  if (globMem) {
    for (const eff of Object.values(globMem.effectPerformance)) {
      if (
        eff.manualRemoveCount >= MIN_GLOBAL_SAMPLES &&
        eff.netScore <= -3 &&
        eff.confidence >= MIN_GLOBAL_CONFIDENCE
      ) {
        avoidEffects.add(eff.effectKey);
      }
    }
  }

  // Determine best individual template even across moods if user strongly favors a specific template >= 2 times
  const strongIndividualTemplate = indMem
    ? Object.values(indMem.templatePerformance)
        .filter(
          (t) =>
            t.uses + t.saves >= MIN_INDIVIDUAL_SAMPLES &&
            t.netScore >= 2.4 &&
            t.confidence >= MIN_INDIVIDUAL_CONFIDENCE
        )
        .sort((a, b) => b.netScore * b.confidence - a.netScore * a.confidence)[0]
    : undefined;

  const chosenRule = indRule || globRule;
  const explanations: string[] = [];
  let appliedRuleSource: MemoryDirectorRecommendation['appliedRuleSource'] = 'default';

  let recommendedTemplateId: ReelTemplateId | undefined = params.explicitTemplateId;
  if (!recommendedTemplateId || recommendedTemplateId === 'ai-auto') {
    if (indRule) {
      recommendedTemplateId = indRule.recommendedTemplateId as ReelTemplateId;
      appliedRuleSource = globRule ? 'blended' : 'individual';
    } else if (strongIndividualTemplate) {
      recommendedTemplateId = strongIndividualTemplate.templateId as ReelTemplateId;
      appliedRuleSource = 'individual';
    } else if (globRule) {
      recommendedTemplateId = globRule.recommendedTemplateId as ReelTemplateId;
      appliedRuleSource = 'global';
    }
  }

  if (indRule) {
    const tplName =
      REEL_TEMPLATES.find((t) => t.id === indRule.recommendedTemplateId)?.name ||
      indRule.recommendedTemplateId;
    explanations.push(
      `Personal memory (${indRule.sampleCount} ${preset.label} sessions · ${Math.round(
        indRule.confidence * 100
      )}% confidence) recommended "${tplName}" + ${indRule.recommendedAnimation} & ${indRule.recommendedMusicCategory} music.`
    );
  } else if (strongIndividualTemplate) {
    const tplName =
      REEL_TEMPLATES.find((t) => t.id === strongIndividualTemplate.templateId)?.name ||
      strongIndividualTemplate.templateId;
    explanations.push(
      `Personal creative pattern (${strongIndividualTemplate.uses + strongIndividualTemplate.saves} saves/uses · ${Math.round(
        strongIndividualTemplate.confidence * 100
      )}% confidence) favors "${tplName}".`
    );
  } else if (globRule) {
    const tplName =
      REEL_TEMPLATES.find((t) => t.id === globRule.recommendedTemplateId)?.name ||
      globRule.recommendedTemplateId;
    explanations.push(
      `Global creative intelligence (${globRule.sampleCount} verified sessions · ${Math.round(
        globRule.confidence * 100
      )}% confidence) selected "${tplName}" for ${preset.label}.`
    );
  }

  const recommendedVisualEffects: Partial<VisualEffectsConfig> = {};
  const vfxList = chosenRule?.recommendedVisualEffects || [];
  for (const vfxKey of vfxList) {
    if (!avoidEffects.has(`vfx:${vfxKey}`)) {
      if (vfxKey === 'lightSweep') recommendedVisualEffects.lightSweep = true;
      if (vfxKey === 'textReflection') recommendedVisualEffects.textReflection = true;
      if (vfxKey === 'lensFlare') recommendedVisualEffects.lensFlare = true;
      if (vfxKey === 'lightRays') recommendedVisualEffects.lightRays = true;
      if (vfxKey === 'glowBreathing') recommendedVisualEffects.glowBreathing = true;
    }
  }

  // Fallback check if individually added VFX is strongly preferred
  if (indMem && Object.keys(recommendedVisualEffects).length === 0) {
    for (const eff of Object.values(indMem.effectPerformance)) {
      if (
        eff.category === 'visual-effect' &&
        eff.manualAddCount >= MIN_INDIVIDUAL_SAMPLES &&
        eff.netScore > 1.5 &&
        !avoidEffects.has(eff.effectKey)
      ) {
        const key = eff.effectKey.replace('vfx:', '') as keyof VisualEffectsConfig;
        recommendedVisualEffects[key] = true;
        explanations.push(
          `Auto-enabled ${eff.label} based on ${eff.manualAddCount} previous manual selections.`
        );
      }
    }
  }

  if (avoidEffects.size > 0) {
    const avoidedLabels = Array.from(avoidEffects)
      .slice(0, 2)
      .map((k) => humanizeEffectKey(k).label);
    explanations.push(`Skipped ${avoidedLabels.join(', ')} based on past removals.`);
  }

  let recommendedParticle = chosenRule?.recommendedParticle;
  if (recommendedParticle && avoidEffects.has(`particle:${recommendedParticle}`)) {
    recommendedParticle = preset.particleType;
  }

  let recommendedAnimation = chosenRule?.recommendedAnimation;
  if (recommendedAnimation && avoidEffects.has(`anim:${recommendedAnimation}`)) {
    recommendedAnimation = preset.animation;
  }

  const voiceLesson =
    indMem?.voiceTimingLessons && indMem.voiceTimingLessons.sampleCount >= 2
      ? indMem.voiceTimingLessons
      : globMem?.voiceTimingLessons && globMem.voiceTimingLessons.sampleCount >= MIN_GLOBAL_SAMPLES
        ? globMem.voiceTimingLessons
        : undefined;

  if (voiceLesson) {
    explanations.push(
      `Applied learned voice timing (${voiceLesson.avgStartOffsetSec}s onset offset, ${voiceLesson.preferredMusicVolumeWithVoice}% ducked music).`
    );
  }

  // Music preference lookup for target emotion
  const bestMusic =
    (indMem &&
      Object.values(indMem.musicPreferences)
        .filter((m) => m.emotion === targetEmotion && m.uses >= MIN_INDIVIDUAL_SAMPLES && m.netScore > 0)
        .sort((a, b) => b.netScore - a.netScore)[0]) ||
    (globMem &&
      Object.values(globMem.musicPreferences)
        .filter((m) => m.emotion === targetEmotion && m.uses >= MIN_GLOBAL_SAMPLES && m.netScore > 0)
        .sort((a, b) => b.netScore - a.netScore)[0]);

  return {
    recommendedTemplateId,
    recommendedEmotion: targetEmotion,
    recommendedParticle,
    recommendedAnimation,
    recommendedTransition: chosenRule?.recommendedTransition,
    recommendedMusicCategory: bestMusic?.category || chosenRule?.recommendedMusicCategory,
    recommendedVisualEffects:
      Object.keys(recommendedVisualEffects).length > 0 ? recommendedVisualEffects : undefined,
    recommendedVoiceOffsetSec: voiceLesson?.avgStartOffsetSec,
    recommendedVoiceVolume: voiceLesson?.preferredVoiceVolume,
    recommendedMusicVolume: voiceLesson?.preferredMusicVolumeWithVoice ?? bestMusic?.avgVolume,
    avoidEffects: Array.from(avoidEffects),
    explanations,
    appliedRuleSource,
    topConfidence: chosenRule?.confidence || strongIndividualTemplate?.confidence || 0,
  };
}

/**
 * Validates & sanitizes IndividualCreativeMemory before persistence so empty/corrupt objects
 * never overwrite valid stored memory.
 */
export function validateAndNormalizeIndividualMemory(
  raw: unknown,
  uidScope: string
): IndividualCreativeMemory {
  const base = createDefaultIndividualMemory(uidScope);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const obj = raw as Partial<IndividualCreativeMemory>;

  return {
    uidScope: uidScope || (typeof obj.uidScope === 'string' ? obj.uidScope.slice(0, 128) : 'guest'),
    assistantVersion:
      typeof obj.assistantVersion === 'string' && obj.assistantVersion.length > 0
        ? obj.assistantVersion.slice(0, 40)
        : ASSISTANT_RULE_VERSION,
    totalEvents:
      typeof obj.totalEvents === 'number' && Number.isFinite(obj.totalEvents) && obj.totalEvents >= 0
        ? Math.round(obj.totalEvents)
        : 0,
    creativeRules: Array.isArray(obj.creativeRules) ? obj.creativeRules.slice(0, 24) : [],
    templatePerformance:
      obj.templatePerformance && typeof obj.templatePerformance === 'object' && !Array.isArray(obj.templatePerformance)
        ? obj.templatePerformance
        : {},
    effectPerformance:
      obj.effectPerformance && typeof obj.effectPerformance === 'object' && !Array.isArray(obj.effectPerformance)
        ? obj.effectPerformance
        : {},
    musicPreferences:
      obj.musicPreferences && typeof obj.musicPreferences === 'object' && !Array.isArray(obj.musicPreferences)
        ? obj.musicPreferences
        : {},
    emotionMapping:
      obj.emotionMapping && typeof obj.emotionMapping === 'object' && !Array.isArray(obj.emotionMapping)
        ? obj.emotionMapping
        : {},
    textAnimationRules:
      obj.textAnimationRules && typeof obj.textAnimationRules === 'object' && !Array.isArray(obj.textAnimationRules)
        ? obj.textAnimationRules
        : {},
    voiceTimingLessons:
      obj.voiceTimingLessons && typeof obj.voiceTimingLessons === 'object'
        ? { ...base.voiceTimingLessons, ...obj.voiceTimingLessons }
        : base.voiceTimingLessons,
    moodCounts:
      obj.moodCounts && typeof obj.moodCounts === 'object' && !Array.isArray(obj.moodCounts)
        ? obj.moodCounts
        : {},
    improvementRequestCounts:
      obj.improvementRequestCounts &&
      typeof obj.improvementRequestCounts === 'object' &&
      !Array.isArray(obj.improvementRequestCounts)
        ? obj.improvementRequestCounts
        : {},
    recentEvents: Array.isArray(obj.recentEvents) ? obj.recentEvents.slice(0, 30) : [],
    learningHistory: Array.isArray(obj.learningHistory) ? obj.learningHistory.slice(0, 40) : [],
    updatedAt:
      typeof obj.updatedAt === 'string' && obj.updatedAt.length > 0
        ? obj.updatedAt.slice(0, 64)
        : base.updatedAt,
  };
}

export function validateAndNormalizeGlobalIntelligence(
  raw: unknown
): GlobalCreativeIntelligence {
  const base = createDefaultGlobalIntelligence();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const obj = raw as Partial<GlobalCreativeIntelligence>;

  const normalized: GlobalCreativeIntelligence = {
    id: 'aggregate',
    assistantVersion:
      typeof obj.assistantVersion === 'string' && obj.assistantVersion.length > 0
        ? obj.assistantVersion.slice(0, 40)
        : ASSISTANT_RULE_VERSION,
    totalEvents:
      typeof obj.totalEvents === 'number' && Number.isFinite(obj.totalEvents) && obj.totalEvents >= 0
        ? Math.round(obj.totalEvents)
        : 0,
    contributorCount:
      typeof obj.contributorCount === 'number' &&
      Number.isFinite(obj.contributorCount) &&
      obj.contributorCount >= 0
        ? Math.round(obj.contributorCount)
        : 0,
    minSampleThreshold: MIN_GLOBAL_SAMPLES,
    minConfidenceThreshold: MIN_GLOBAL_CONFIDENCE,
    creativeRules: Array.isArray(obj.creativeRules) ? obj.creativeRules.slice(0, 24) : [],
    templatePerformance:
      obj.templatePerformance && typeof obj.templatePerformance === 'object' && !Array.isArray(obj.templatePerformance)
        ? obj.templatePerformance
        : {},
    effectPerformance:
      obj.effectPerformance && typeof obj.effectPerformance === 'object' && !Array.isArray(obj.effectPerformance)
        ? obj.effectPerformance
        : {},
    musicPreferences:
      obj.musicPreferences && typeof obj.musicPreferences === 'object' && !Array.isArray(obj.musicPreferences)
        ? obj.musicPreferences
        : {},
    emotionMapping:
      obj.emotionMapping && typeof obj.emotionMapping === 'object' && !Array.isArray(obj.emotionMapping)
        ? obj.emotionMapping
        : {},
    textAnimationRules:
      obj.textAnimationRules && typeof obj.textAnimationRules === 'object' && !Array.isArray(obj.textAnimationRules)
        ? obj.textAnimationRules
        : {},
    voiceTimingLessons:
      obj.voiceTimingLessons && typeof obj.voiceTimingLessons === 'object'
        ? { ...base.voiceTimingLessons, ...obj.voiceTimingLessons }
        : base.voiceTimingLessons,
    moodCounts:
      obj.moodCounts && typeof obj.moodCounts === 'object' && !Array.isArray(obj.moodCounts)
        ? obj.moodCounts
        : {},
    improvementRequestCounts:
      obj.improvementRequestCounts &&
      typeof obj.improvementRequestCounts === 'object' &&
      !Array.isArray(obj.improvementRequestCounts)
        ? obj.improvementRequestCounts
        : {},
    detectedProblems: Array.isArray(obj.detectedProblems) ? obj.detectedProblems.slice(0, 6) : [],
    suggestedAdditions: Array.isArray(obj.suggestedAdditions) ? obj.suggestedAdditions.slice(0, 6) : [],
    learningHistory: Array.isArray(obj.learningHistory) ? obj.learningHistory.slice(0, 40) : [],
    source: typeof obj.source === 'string' && obj.source ? obj.source.slice(0, 48) : 'reelsuno-aggregate',
    updatedAt:
      typeof obj.updatedAt === 'string' && obj.updatedAt.length > 0
        ? obj.updatedAt.slice(0, 64)
        : base.updatedAt,
  };

  const insights = deriveGlobalProblemsAndSuggestions(normalized);
  if (normalized.detectedProblems.length === 0) normalized.detectedProblems = insights.detectedProblems;
  if (normalized.suggestedAdditions.length === 0) normalized.suggestedAdditions = insights.suggestedAdditions;
  return normalized;
}

export function getTopTemplateRanking(
  perf: Record<string, TemplatePerformanceStat>
): Array<TemplatePerformanceStat & { name: string }> {
  return Object.values(perf)
    .map((stat) => ({
      ...stat,
      name: REEL_TEMPLATES.find((t) => t.id === stat.templateId)?.name || stat.templateId,
    }))
    .sort((a, b) => b.uses + b.saves * 1.5 + b.loveCount * 2 - (a.uses + a.saves * 1.5 + a.loveCount * 2));
}

export function getTopSuccessfulEffects(
  perf: Record<string, EffectPerformanceStat>
): EffectPerformanceStat[] {
  return Object.values(perf)
    .filter((e) => e.netScore > 0)
    .sort((a, b) => b.netScore - a.netScore);
}

export function getCommonlyRejectedEffects(
  perf: Record<string, EffectPerformanceStat>
): EffectPerformanceStat[] {
  return Object.values(perf)
    .filter((e) => e.manualRemoveCount > 0 || e.adjustCount > 0 || e.netScore < 0)
    .sort(
      (a, b) =>
        b.manualRemoveCount * 2 + b.adjustCount - (a.manualRemoveCount * 2 + a.adjustCount)
    );
}

export function getTopMusicPreferences(
  prefs: Record<string, MusicPreferenceStat>
): Array<{ category: MusicCategory; uses: number; keeps: number; netScore: number; confidence: number }> {
  const byCat = new Map<
    MusicCategory,
    { category: MusicCategory; uses: number; keeps: number; netScore: number; confidenceSum: number; count: number }
  >();
  for (const stat of Object.values(prefs)) {
    const cur = byCat.get(stat.category) || {
      category: stat.category,
      uses: 0,
      keeps: 0,
      netScore: 0,
      confidenceSum: 0,
      count: 0,
    };
    cur.uses += stat.uses;
    cur.keeps += stat.keeps;
    cur.netScore = Number((cur.netScore + stat.netScore).toFixed(2));
    cur.confidenceSum += stat.confidence;
    cur.count += 1;
    byCat.set(stat.category, cur);
  }
  return Array.from(byCat.values())
    .map((c) => ({
      category: c.category,
      uses: c.uses,
      keeps: c.keeps,
      netScore: c.netScore,
      confidence: Number((c.confidenceSum / Math.max(1, c.count)).toFixed(2)),
    }))
    .sort((a, b) => b.uses + b.netScore - (a.uses + a.netScore));
}

// Keep unused-type import cleanly typed if extended
export type { HindiSubtitleFont };
