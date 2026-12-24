import type {
  AudioAnalysisResult,
  CreativePreferencesState,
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

export interface CombinedDirectorOutput {
  updatedProject: ReelProject;
  detectedEmotion: ReelEmotion;
  templateName: string;
  voiceAlignedLines: number;
  beatCount: number;
  bpm: number;
  reasons: string[];
}

/**
 * Coordinates:
 * 1) Shayari line emotion & important anchor words
 * 2) Voice speech segments, speaking WPM & start offset (text NEVER starts before speech)
 * 3) Music beat detection, BPM & energy sections (built-in or uploaded track)
 * 4) Audio balance with voice clarity above music (auto-ducking enabled when voice exists)
 */
export async function runCombinedAIDirector(params: {
  project: ReelProject;
  preferences?: CreativePreferencesState;
  overrideEmotion?: ReelEmotion;
  templateId?: ReelTemplateId;
  skipMusicSynth?: boolean;
}): Promise<CombinedDirectorOutput> {
  const { project, preferences } = params;
  const text = project.shayariText.trim();
  const detected = detectEmotionFromText(
    text,
    params.overrideEmotion || project.emotion || 'romantic'
  );
  const activeEmotion: ReelEmotion = params.overrideEmotion || detected.emotion;
  const preset = EMOTION_PRESETS[activeEmotion] || EMOTION_PRESETS.romantic;

  const chosenTemplateId = params.templateId ?? project.reelTemplate ?? 'ai-auto';
  const tpl = getBuiltInTemplateById(chosenTemplateId, activeEmotion);

  // Ensure music beat analysis exists even for built-in library tracks
  let audioAnalysis: AudioAnalysisResult | undefined = project.audioAnalysis;
  let beatTimes = project.music.beatTimes || audioAnalysis?.beatTimes || [];
  let detectedBpm = project.music.detectedBpm || audioAnalysis?.estimatedBpm || 72;

  if (
    !params.skipMusicSynth &&
    project.music.source === 'library' &&
    (!audioAnalysis || beatTimes.length === 0) &&
    typeof OfflineAudioContext !== 'undefined'
  ) {
    const libTrack =
      ROYALTY_FREE_LIBRARY.find((t) => t.id === project.music.trackId) ||
      ROYALTY_FREE_LIBRARY.find((t) => t.category === preset.musicCategory) ||
      ROYALTY_FREE_LIBRARY[0];
    if (libTrack) {
      try {
        const buf = await synthesizeLibraryMusicBuffer(libTrack, project.duration);
        audioAnalysis = analyzeMusicBuffer(buf);
        beatTimes = audioAnalysis.beatTimes;
        detectedBpm = audioAnalysis.estimatedBpm || libTrack.bpm;
      } catch {
        // Fallback to rhythmic beat grid derived from BPM if OfflineAudioContext unavailable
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
  const voiceOffset = Math.max(0, project.voiceover.startOffsetSec ?? 0.25);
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

  // Balance Voice vs Music clarity automatically
  const balancedVoiceVol = hasVoice ? Math.max(105, project.voiceover.volume || 105) : project.voiceover.volume;
  const balancedMusicVol = hasVoice
    ? Math.min(38, project.music.volume || 36)
    : preferences?.learningEnabled
      ? preferences.preferredMusicVolume
      : preset.suggestedMusicVolume;

  const linesCount = splitShayariLines(project.shayariText).length;
  const reasons: string[] = [
    `Detected overall mood: ${preset.label} (${preset.labelHindi})${
      detected.matchedKeywords.length > 0 ? ` from keywords (${detected.matchedKeywords.join(', ')})` : ''
    }.`,
    `Applied template "${tpl.name}" with ${tpl.lighting} & ${tpl.particleType.replace('-', ' ')} particles.`,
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

  const updatedProject: ReelProject = {
    ...project,
    emotion: activeEmotion,
    reelTemplate: chosenTemplateId,
    particleType: tpl.particleType,
    effectIntensity: tpl.effectIntensity,
    globalTransition: tpl.transition,
    audioAnalysis,
    scenePlan,
    kineticPlan,
    subtitles,
    voiceover: {
      ...project.voiceover,
      volume: balancedVoiceVol,
    },
    music: {
      ...project.music,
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
      animation: tpl.animation,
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
  };
}
