import type {
  AudioAnalysisResult,
  CreativePreferencesState,
  GlobalCreativeIntelligence,
  IndividualCreativeMemory,
  MemoryDirectorRecommendation,
  ReelEmotion,
  ReelProject,
  ReelTemplateId,
} from '../types/reel';
import {
  EMOTION_PRESETS,
  buildRuleBasedScenePlan,
  detectEmotionFromText,
  getBuiltInTemplateById,
  scenePlanToSubtitleCues,
  splitShayariLines,
} from './creativeDirector';
import { buildKineticTypographyPlan } from './kineticDirector';
import { analyzeMusicBuffer } from './audioAnalyzer';
import { ROYALTY_FREE_LIBRARY, synthesizeLibraryMusicBuffer } from './musicEngine';
import { resolveMemoryAwareDirectorRecommendations } from './learningEngine';

export interface CombinedDirectorOutput {
  updatedProject: ReelProject;
  detectedEmotion: ReelEmotion;
  templateName: string;
  voiceAlignedLines: number;
  beatCount: number;
  bpm: number;
  reasons: string[];
  memoryRecommendation?: MemoryDirectorRecommendation;
}

/**
 * Coordinates:
 * 1) Learned Individual + Global Creative Memory rules (when confident & enabled)
 * 2) Shayari line emotion & important anchor words
 * 3) Voice speech segments, speaking WPM & start offset (text NEVER starts before speech)
 * 4) Music beat detection, BPM & energy sections (built-in or uploaded track)
 * 5) Audio balance with voice clarity above music (auto-ducking enabled when voice exists)
 */
export async function runCombinedAIDirector(params: {
  project: ReelProject;
  preferences?: CreativePreferencesState;
  individualMemory?: IndividualCreativeMemory | null;
  globalIntelligence?: GlobalCreativeIntelligence | null;
  overrideEmotion?: ReelEmotion;
  templateId?: ReelTemplateId;
  skipMusicSynth?: boolean;
}): Promise<CombinedDirectorOutput> {
  const { project, preferences, individualMemory, globalIntelligence } = params;
  const text = project.shayariText.trim();
  const detected = detectEmotionFromText(
    text,
    params.overrideEmotion || project.emotion || 'romantic'
  );
  const activeEmotion: ReelEmotion = params.overrideEmotion || detected.emotion;
  const preset = EMOTION_PRESETS[activeEmotion] || EMOTION_PRESETS.romantic;

  const requestedTemplateId = params.templateId ?? project.reelTemplate ?? 'ai-auto';
  const memoryRecommendation = resolveMemoryAwareDirectorRecommendations({
    shayariText: text,
    explicitEmotion: activeEmotion,
    explicitTemplateId: requestedTemplateId,
    learningEnabled: preferences?.learningEnabled !== false,
    individualMemory,
    globalIntelligence,
  });

  const chosenTemplateId: ReelTemplateId =
    requestedTemplateId === 'ai-auto' && memoryRecommendation.recommendedTemplateId
      ? memoryRecommendation.recommendedTemplateId
      : requestedTemplateId;
  const tpl = getBuiltInTemplateById(chosenTemplateId, activeEmotion);

  const chosenParticle =
    memoryRecommendation.recommendedParticle &&
    !memoryRecommendation.avoidEffects.includes(`particle:${memoryRecommendation.recommendedParticle}`)
      ? memoryRecommendation.recommendedParticle
      : memoryRecommendation.avoidEffects.includes(`particle:${tpl.particleType}`)
        ? preset.particleType
        : tpl.particleType;

  const chosenAnimation =
    memoryRecommendation.recommendedAnimation &&
    !memoryRecommendation.avoidEffects.includes(`anim:${memoryRecommendation.recommendedAnimation}`)
      ? memoryRecommendation.recommendedAnimation
      : tpl.animation;

  const chosenTransition = memoryRecommendation.recommendedTransition || tpl.transition;

  const mergedVisualEffects = {
    ...(project.visualEffects || {}),
    ...(memoryRecommendation.recommendedVisualEffects || {}),
  };
  for (const avoided of memoryRecommendation.avoidEffects) {
    if (avoided === 'vfx:lightSweep') mergedVisualEffects.lightSweep = false;
    if (avoided === 'vfx:textReflection') mergedVisualEffects.textReflection = false;
    if (avoided === 'vfx:lensFlare') mergedVisualEffects.lensFlare = false;
    if (avoided === 'vfx:lightRays') mergedVisualEffects.lightRays = false;
    if (avoided === 'vfx:glowBreathing') mergedVisualEffects.glowBreathing = false;
  }

  // Ensure music beat analysis exists even for built-in library tracks
  let audioAnalysis: AudioAnalysisResult | undefined = project.audioAnalysis;
  let beatTimes = project.music.beatTimes || audioAnalysis?.beatTimes || [];
  let detectedBpm = project.music.detectedBpm || audioAnalysis?.estimatedBpm || 72;

  const preferredMusicCat =
    memoryRecommendation.recommendedMusicCategory || preset.musicCategory;

  if (
    !params.skipMusicSynth &&
    project.music.source === 'library' &&
    (!audioAnalysis || beatTimes.length === 0) &&
    typeof OfflineAudioContext !== 'undefined'
  ) {
    const libTrack =
      ROYALTY_FREE_LIBRARY.find((t) => t.id === project.music.trackId) ||
      ROYALTY_FREE_LIBRARY.find((t) => t.category === preferredMusicCat) ||
      ROYALTY_FREE_LIBRARY[0];
    if (libTrack) {
      try {
        const buf = await synthesizeLibraryMusicBuffer(libTrack, project.duration);
        audioAnalysis = analyzeMusicBuffer(buf);
        beatTimes = audioAnalysis.beatTimes;
        detectedBpm = audioAnalysis.estimatedBpm || libTrack.bpm;
      } catch {
        const step = 60 / libTrack.bpm;
        beatTimes = Array.from(
          { length: Math.floor(project.duration / step) },
          (_, i) => Number((0.4 + i * step).toFixed(2))
        );
        detectedBpm = libTrack.bpm;
      }
    }
  } else if (beatTimes.length === 0 && project.music.source !== 'none') {
    const fallbackBpm = detectedBpm || 72;
    const step = 60 / fallbackBpm;
    beatTimes = Array.from(
      { length: Math.floor(project.duration / step) },
      (_, i) => Number((0.4 + i * step).toFixed(2))
    );
    detectedBpm = fallbackBpm;
  }

  const hasVoice =
    project.voiceover.source !== 'none' && Boolean(project.voiceover.audioDataUrl);
  const voiceOffset = Math.max(
    0,
    project.voiceover.startOffsetSec ?? memoryRecommendation.recommendedVoiceOffsetSec ?? 0.25
  );
  const speechSegments =
    hasVoice &&
    project.voiceover.detectedSegments &&
    project.voiceover.detectedSegments.length > 0
      ? project.voiceover.detectedSegments
      : undefined;

  const offsetSpeechSegments = speechSegments?.map((seg) => ({
    ...seg,
    startSec: Number((voiceOffset + seg.startSec).toFixed(2)),
    endSec: Number((voiceOffset + seg.endSec).toFixed(2)),
  }));

  const scenePlan = buildRuleBasedScenePlan({
    shayariText: project.shayariText,
    durationSec: project.duration,
    overrideEmotion: activeEmotion,
    useAutoPerLine: true,
    preferences,
    beatTimes,
    pauses: audioAnalysis?.pauses,
    speechSegments: offsetSpeechSegments,
  });

  const kineticPlan = buildKineticTypographyPlan({
    shayariText: project.shayariText,
    durationSec: project.duration,
    overrideEmotion: activeEmotion,
    audioAnalysis,
    speechSegments,
    speakingWpm: project.voiceover.speakingWpm,
    voiceStartOffsetSec: voiceOffset,
  });

  const subtitles = scenePlanToSubtitleCues(
    scenePlan,
    project.duration,
    project.keywords.join(', '),
    offsetSpeechSegments
  );

  // Balance Voice vs Music clarity automatically (incorporating learned voice timing preferences)
  const balancedVoiceVol = hasVoice
    ? Math.max(105, memoryRecommendation.recommendedVoiceVolume || project.voiceover.volume || 105)
    : project.voiceover.volume;
  const balancedMusicVol = hasVoice
    ? Math.min(38, memoryRecommendation.recommendedMusicVolume || project.music.volume || 36)
    : preferences?.learningEnabled
      ? preferences.preferredMusicVolume
      : memoryRecommendation.recommendedMusicVolume ?? preset.suggestedMusicVolume;

  const linesCount = splitShayariLines(project.shayariText).length;
  const reasons: string[] = [
    ...memoryRecommendation.explanations,
    `Detected overall mood: ${preset.label} (${preset.labelHindi})${
      detected.matchedKeywords.length > 0 ? ` from keywords (${detected.matchedKeywords.join(', ')})` : ''
    }.`,
    `Applied template "${tpl.name}" with ${tpl.lighting}, ${chosenAnimation} text & ${chosenParticle.replace('-', ' ')} particles.`,
    `Choreographed ${linesCount} line(s) with distinct animations so consecutive lines never look identical.`,
  ];

  if (hasVoice && speechSegments) {
    reasons.push(
      `Voice synced (${speechSegments.length} spoken phrase(s)): words start strictly after spoken onset (${voiceOffset}s offset), with auto-ducking & voice at ${balancedVoiceVol}% over ${balancedMusicVol}% music.`
    );
  } else {
    reasons.push(
      `Music beat-synced at ${detectedBpm} BPM (${beatTimes.length} detected beats) with ${balancedMusicVol}% balanced level.`
    );
  }

  const hasUserMedia = project.slides.some(
    (s) => s.mediaType !== 'gradient' && !s.id.startsWith('demo-') && !s.id.startsWith('tpl-')
  );
  const nextSlides = hasUserMedia
    ? project.slides
    : [
        {
          id: `tpl-${tpl.id}`,
          name: tpl.name,
          imageUrl: tpl.backdropUrl || '',
          mediaType: (tpl.backdropUrl ? 'image' : 'gradient') as 'image' | 'gradient',
          gradientColors: tpl.gradientColors,
          duration: project.duration,
          zoom: 1.06,
          panX: 0,
          panY: 0,
          fitMode: 'cover' as const,
          effect: 'zoom-in' as const,
          transition: chosenTransition,
        },
      ];

  const updatedProject: ReelProject = {
    ...project,
    emotion: activeEmotion,
    reelTemplate: chosenTemplateId,
    particleType: chosenParticle,
    effectIntensity: tpl.effectIntensity,
    globalTransition: chosenTransition,
    visualEffects: mergedVisualEffects,
    slides: nextSlides,
    audioAnalysis,
    scenePlan,
    kineticPlan,
    subtitles,
    voiceover: {
      ...project.voiceover,
      startOffsetSec: voiceOffset,
      volume: balancedVoiceVol,
    },
    music: {
      ...project.music,
      category:
        project.music.source === 'library' ? preferredMusicCat : project.music.category,
      volume: balancedMusicVol,
      autoDuckWhenVoicePlays: hasVoice ? true : project.music.autoDuckWhenVoicePlays,
      detectedBpm,
      beatTimes,
      moodEstimate: audioAnalysis?.moodEstimate || `${preset.label} (${detectedBpm} BPM)`,
    },
    subtitleStyle: {
      ...project.subtitleStyle,
      fontFamily: preferences?.learningEnabled ? preferences.preferredFont : tpl.fontFamily,
      textColor: tpl.textColor,
      highlightColor: tpl.highlightColor,
      glowColor: tpl.glowColor,
      animation: chosenAnimation,
    },
  };

  return {
    updatedProject,
    detectedEmotion: activeEmotion,
    templateName: tpl.name,
    voiceAlignedLines: offsetSpeechSegments ? Math.min(linesCount, offsetSpeechSegments.length) : 0,
    beatCount: beatTimes.length,
    bpm: detectedBpm,
    reasons,
    memoryRecommendation,
  };
}

