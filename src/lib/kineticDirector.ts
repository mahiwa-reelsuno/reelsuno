import type {
  AudioAnalysisResult,
  KineticExitType,
  KineticMotionPath,
  KineticMotionType,
  KineticWordImportance,
  LineKineticPlan,
  ReelEmotion,
  SlideTransition,
  SpeechSegment,
  VideoDuration,
  WordKineticPlan,
} from '../types/reel';
import { EMOTION_PRESETS, detectEmotionFromText, splitShayariLines } from './creativeDirector';

export const KINETIC_MOTION_OPTIONS: Array<{
  id: KineticMotionType;
  label: string;
  desc: string;
}> = [
  { id: 'soft-reveal', label: 'Soft Reveal', desc: 'Gentle vertical & opacity cinematic entrance.' },
  { id: 'flowing-drift', label: 'Flowing Drift', desc: 'Graceful gliding ribbon motion for poetic words.' },
  { id: 'float', label: 'Float', desc: 'Buoyant suspended breathing drift.' },
  { id: 'fall', label: 'Fall', desc: 'Heavy emotional drop settling softly (tears/sadness).' },
  { id: 'break', label: 'Break / Fracture', desc: 'Subtle split-shard reveal for heartbreak words.' },
  { id: 'fade', label: 'Pure Fade', desc: 'Calm stillness fading gently in.' },
  { id: 'zoom-in', label: 'Zoom In', desc: 'Draws viewer focus inward toward impactful words.' },
  { id: 'zoom-out', label: 'Zoom Out', desc: 'Settles back from close-up for dramatic weight.' },
  { id: 'slide-up', label: 'Slide Up', desc: 'Crisp rising entrance with restraint.' },
  { id: 'slide-left', label: 'Slide Left', desc: 'Enters gracefully from the right edge.' },
  { id: 'slide-right', label: 'Slide Right', desc: 'Enters gracefully from the left edge.' },
  { id: 'sway', label: 'Gentle Sway', desc: 'Subtle pendulum drift for romantic or nature lines.' },
  { id: 'type-reveal', label: 'Ink Wipe', desc: 'Left-to-right mask wipe preserving Hindi matras.' },
  { id: 'blur-focus', label: 'Blur Focus', desc: 'Pulls smoothly from soft blur into sharp clarity.' },
  { id: 'vanish', label: 'Whisper Vanish', desc: 'Barely-there appearance that lingers briefly.' },
  { id: 'beat-pulse', label: 'Beat Pulse', desc: 'Syncs a restrained scale breath to detected beats.' },
  { id: 'still', label: 'Still Hold', desc: 'Intentional stillness so surrounding motion breathes.' },
];

export const KINETIC_EXIT_OPTIONS: Array<{ id: KineticExitType; label: string }> = [
  { id: 'fade', label: 'Soft Fade' },
  { id: 'float-up', label: 'Float Up' },
  { id: 'sink', label: 'Gentle Sink' },
  { id: 'drift-out', label: 'Drift Away' },
  { id: 'blur-out', label: 'Blur Out' },
  { id: 'shatter', label: 'Scatter / Shatter' },
  { id: 'shrink', label: 'Recede / Shrink' },
  { id: 'hold', label: 'Hold Until Cut' },
];

export const KINETIC_PATH_OPTIONS: Array<{ id: KineticMotionPath; label: string }> = [
  { id: 'linear', label: 'Linear' },
  { id: 'arc-up', label: 'Arc Up' },
  { id: 'arc-down', label: 'Arc Down' },
  { id: 'wave', label: 'Wave' },
  { id: 'spiral-soft', label: 'Soft Spiral' },
];

// Function words (Hindi, Hinglish, English) that should breathe quietly instead of jumping
const WHISPER_STOP_WORDS = new Set([
  'वो', 'वह', 'यह', 'ये', 'जो', 'जिसे', 'जिन्हें', 'जिसने', 'जिसकी', 'जिसके',
  'है', 'हैं', 'था', 'थे', 'थी', 'हो', 'होगा', 'होगी', 'होंगे', 'हुआ', 'हुई',
  'मैं', 'तू', 'तुम', 'हम', 'आप', 'उस', 'इस', 'उन', 'इन',
  'के', 'की', 'का', 'को', 'से', 'में', 'पर', 'ने', 'तक', 'भी', 'ही', 'तो', 'या', 'और', 'फिर', 'न', 'ना', 'नहीं',
  'wo', 'woh', 'ye', 'yeh', 'jo', 'jise', 'hai', 'hain', 'tha', 'thi', 'the', 'hoga', 'hogi',
  'ke', 'ki', 'ka', 'ko', 'se', 'me', 'mein', 'par', 'ne', 'bhi', 'hi', 'toh', 'to', 'aur', 'na', 'nahi',
  'a', 'an', 'the', 'is', 'are', 'was', 'of', 'in', 'to', 'for', 'with', 'and', 'or', 'that', 'this',
]);

// High-impact word emotion lexicon (preserves exact Devanagari tokens; matching strips punctuation only)
const WORD_LEXICON: Array<{
  emotion: ReelEmotion;
  words: string[];
  motion: KineticMotionType;
  exit: KineticExitType;
  path: KineticMotionPath;
}> = [
  {
    emotion: 'heartbreak',
    words: ['टूटा', 'टूटे', 'टूट', 'दर्द', 'ज़ख़्म', 'जख्म', 'बेवफ़ा', 'धोखा', 'जुदा', 'जुदाई', 'अलविदा', 'बिछड़', 'ख़त्म', 'तोड़', 'toota', 'tuta', 'tut', 'dard', 'zakhm', 'bewafa', 'dhoka', 'juda', 'judai', 'alvida', 'broken', 'shatter'],
    motion: 'break',
    exit: 'shatter',
    path: 'arc-down',
  },
  {
    emotion: 'sad',
    words: ['आँसू', 'आंसू', 'बारिश', 'रोया', 'उदास', 'तन्हा', 'तन्हाई', 'खामोश', 'खामोशी', 'ग़म', 'अकेला', 'सूना', 'बिखर', 'गिर', 'aansu', 'ansoo', 'barish', 'tanha', 'tanhai', 'khamosh', 'udaas', 'gham', 'akela', 'rain', 'tear', 'alone', 'fall'],
    motion: 'fall',
    exit: 'sink',
    path: 'arc-down',
  },
  {
    emotion: 'romantic',
    words: ['खुशनसीब', 'ख़ुशनसीब', 'नसीब', 'प्यार', 'इश्क़', 'मोहब्बत', 'दिल', 'जान', 'चाँद', 'चाँदनी', 'मुस्कान', 'आँखें', 'मिलोगी', 'मिलोगे', 'साँस', 'धड़कन', 'ख़्वाब', 'दुआ', 'khushnaseeb', 'khush', 'naseeb', 'pyaar', 'pyar', 'ishq', 'mohabbat', 'dil', 'jaan', 'chaand', 'muskaan', 'aankhein', 'milogi', 'love', 'heart'],
    motion: 'flowing-drift',
    exit: 'float-up',
    path: 'arc-up',
  },
  {
    emotion: 'memories',
    words: ['याद', 'यादें', 'लम्हा', 'लम्हे', 'पुरानी', 'पन्ने', 'डायरी', 'चिट्ठी', 'तस्वीर', 'बचपन', 'गुज़रा', 'बीता', 'कल', 'yaad', 'yaadein', 'lamhe', 'lamha', 'purani', 'panne', 'diary', 'chitthi', 'tasveer', 'memory', 'memories'],
    motion: 'blur-focus',
    exit: 'drift-out',
    path: 'wave',
  },
  {
    emotion: 'motivational',
    words: ['मंज़िल', 'उड़ान', 'हौसला', 'मेहनत', 'जीत', 'सपना', 'सपने', 'कोशिश', 'ज़िद', 'हिम्मत', 'जुनून', 'रोशनी', 'सुबह', 'तक़दीर', 'manzil', 'udaan', 'hausla', 'mehnat', 'jeet', 'sapne', 'junoon', 'himmat', 'rise', 'win', 'dream'],
    motion: 'zoom-in',
    exit: 'float-up',
    path: 'linear',
  },
  {
    emotion: 'attitude',
    words: ['शेर', 'राजा', 'नाम', 'पहचान', 'अंदाज़', 'उसूल', 'ग़ुरूर', 'तेवर', 'शोर', 'आग', 'दम', 'औकात', 'sher', 'raja', 'naam', 'pehchan', 'usool', 'tevar', 'attitude', 'king', 'boss', 'fire', 'swag'],
    motion: 'beat-pulse',
    exit: 'shrink',
    path: 'linear',
  },
  {
    emotion: 'nature',
    words: ['हवा', 'फूल', 'सागर', 'आसमान', 'तारे', 'सुबह', 'शाम', 'बादल', 'धूप', 'छाँव', 'जंगल', 'नदी', 'hawa', 'phool', 'aasman', 'taare', 'shaam', 'baadal', 'breeze', 'sky', 'stars'],
    motion: 'sway',
    exit: 'drift-out',
    path: 'wave',
  },
  {
    emotion: 'suspense',
    words: ['साया', 'अँधेरा', 'राज़', 'रहस्य', 'खतरा', 'आहट', 'धुआँ', 'खोया', 'गायब', 'saaya', 'andhera', 'raaz', 'mystery', 'shadow', 'secret', 'dark'],
    motion: 'blur-focus',
    exit: 'blur-out',
    path: 'spiral-soft',
  },
  {
    emotion: 'devotional',
    words: ['दीप', 'प्रार्थना', 'ईश्वर', 'रब', 'ख़ुदा', 'भगवान', 'मंदिर', 'भक्ति', 'सुकून', 'श्रद्धा', 'duaa', 'rab', 'khuda', 'bhagwan', 'bhakti', 'peace', 'soul'],
    motion: 'float',
    exit: 'float-up',
    path: 'arc-up',
  },
  {
    emotion: 'friendship',
    words: ['दोस्त', 'दोस्ती', 'यार', 'यारी', 'महफ़िल', 'साथ', 'हँसी', 'वादा', 'dost', 'dosti', 'yaar', 'yaari', 'saath', 'friend', 'laugh'],
    motion: 'slide-up',
    exit: 'fade',
    path: 'arc-up',
  },
  {
    emotion: 'patriotic',
    words: ['वतन', 'तिरंगा', 'भारत', 'हिंद', 'शहीद', 'मिट्टी', 'आज़ादी', 'देश', 'तिरंगे', 'watan', 'tiranga', 'bharat', 'azadi', 'desh', 'india'],
    motion: 'zoom-in',
    exit: 'hold',
    path: 'linear',
  },
  {
    emotion: 'funny',
    words: ['हँसी', 'मज़ाक', 'पागल', 'चाय', 'दोस्ती', 'बिल', 'सोना', 'मूड', 'funny', 'chai', 'laugh', 'mood', 'joke'],
    motion: 'slide-right',
    exit: 'drift-out',
    path: 'wave',
  },
];

function stripPunct(word: string): string {
  return word.replace(/[।,.;:!?"'()[\]—–-]/g, '').trim().toLowerCase();
}

function nearestBeat(beats: number[] | undefined, targetTime: number, maxDist = 0.28): number | null {
  if (!beats || beats.length === 0) return null;
  let best: number | null = null;
  let bestDiff = maxDist;
  for (const b of beats) {
    const diff = Math.abs(b - targetTime);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = b;
    }
  }
  return best;
}

function getEnergyAt(analysis: AudioAnalysisResult | undefined, timeSec: number): number {
  if (!analysis || analysis.energyEnvelope.length === 0 || analysis.durationSec <= 0) return 0.45;
  const idx = Math.max(
    0,
    Math.min(
      analysis.energyEnvelope.length - 1,
      Math.floor((timeSec / analysis.durationSec) * analysis.energyEnvelope.length)
    )
  );
  return analysis.energyEnvelope[idx];
}

// Guaranteed varied line choreography palettes so consecutive lines never repeat the exact same style
const LINE_CHOREOGRAPHY_VARIANTS: Array<{
  primaryMotion: KineticMotionType;
  supportMotion: KineticMotionType;
  exitType: KineticExitType;
  motionPath: KineticMotionPath;
  zoomFrom: number;
  zoomTo: number;
  panX: number;
  panY: number;
  transition: SlideTransition;
}> = [
  { primaryMotion: 'flowing-drift', supportMotion: 'soft-reveal', exitType: 'fade', motionPath: 'arc-up', zoomFrom: 1.0, zoomTo: 1.08, panX: -12, panY: 0, transition: 'crossfade' },
  { primaryMotion: 'blur-focus', supportMotion: 'fade', exitType: 'float-up', motionPath: 'wave', zoomFrom: 1.09, zoomTo: 1.0, panX: 14, panY: -8, transition: 'zoom-dissolve' },
  { primaryMotion: 'slide-up', supportMotion: 'type-reveal', exitType: 'drift-out', motionPath: 'linear', zoomFrom: 1.0, zoomTo: 1.05, panX: 0, panY: -12, transition: 'slide-up' },
  { primaryMotion: 'float', supportMotion: 'still', exitType: 'blur-out', motionPath: 'spiral-soft', zoomFrom: 1.06, zoomTo: 1.12, panX: -16, panY: 6, transition: 'crossfade' },
  { primaryMotion: 'zoom-in', supportMotion: 'soft-reveal', exitType: 'sink', motionPath: 'arc-down', zoomFrom: 1.0, zoomTo: 1.1, panX: 10, panY: 8, transition: 'soft-flash' },
];

export function buildKineticTypographyPlan(params: {
  shayariText: string;
  durationSec: VideoDuration;
  overrideEmotion?: ReelEmotion;
  audioAnalysis?: AudioAnalysisResult;
  speechSegments?: SpeechSegment[];
  speakingWpm?: number;
}): LineKineticPlan[] {
  const lines = splitShayariLines(params.shayariText);
  if (lines.length === 0) return [];

  const audio = params.audioAnalysis;
  const beats = audio?.beatTimes || [];
  const totalDur = params.durationSec;

  // Compute line spans using uploaded voice segments if available, otherwise evenly with musical pause awareness
  const spans: Array<{ start: number; end: number }> = [];
  if (params.speechSegments && params.speechSegments.length >= lines.length) {
    for (let i = 0; i < lines.length; i++) {
      const seg = params.speechSegments[i];
      const start = Math.max(0.25, Math.min(totalDur - 1.5, Number(seg.startSec.toFixed(2))));
      const nextSegStart =
        i < lines.length - 1 ? params.speechSegments[i + 1].startSec - 0.12 : totalDur - 0.35;
      const end = Math.max(start + 1.2, Math.min(totalDur - 0.25, Math.max(seg.endSec + 0.35, nextSegStart)));
      spans.push({ start, end: Number(end.toFixed(2)) });
    }
  } else {
    const usableStart = audio && audio.pauses.length > 0 && audio.pauses[0].startSec < 0.8 ? audio.pauses[0].endSec : 0.45;
    const usableEnd = Math.max(usableStart + 3, totalDur - 0.65);
    const perLine = (usableEnd - usableStart) / lines.length;

    for (let i = 0; i < lines.length; i++) {
      let start = usableStart + i * perLine;
      let end = start + perLine - 0.22;
      // Gently snap line entrance to an actual musical beat if within 0.28s
      const snappedBeat = nearestBeat(beats, start, 0.28);
      if (snappedBeat !== null && snappedBeat >= 0.2 && snappedBeat < end - 1.2) {
        start = snappedBeat;
      }
      spans.push({
        start: Number(start.toFixed(2)),
        end: Number(Math.max(start + 1.4, Math.min(totalDur - 0.35, end)).toFixed(2)),
      });
    }
  }

  let prevVariantIndex = -1;

  return lines.map((lineText, lineIdx) => {
    const detectedLine = detectEmotionFromText(lineText, params.overrideEmotion || 'romantic');
    const lineEmotion: ReelEmotion = detectedLine.emotion;
    const preset = EMOTION_PRESETS[lineEmotion] || EMOTION_PRESETS.romantic;

    // Pick a choreography variant different from previous line
    let variantIdx = (lineIdx + lineText.length) % LINE_CHOREOGRAPHY_VARIANTS.length;
    if (variantIdx === prevVariantIndex) {
      variantIdx = (variantIdx + 1) % LINE_CHOREOGRAPHY_VARIANTS.length;
    }
    prevVariantIndex = variantIdx;
    const variant = LINE_CHOREOGRAPHY_VARIANTS[variantIdx];

    const span = spans[lineIdx];
    const lineEnergy = getEnergyAt(audio, (span.start + span.end) / 2);
    const isCalmPassage = lineEnergy < 0.36;
    const isPowerfulBeat = lineEnergy > 0.62;

    // Emotional visual silence before important / calm lines
    const visualSilenceBefore = isCalmPassage ? 0.32 : lineIdx === 0 ? 0.22 : 0.14;
    const visualSilenceAfter = isCalmPassage ? 0.38 : 0.18;

    const rawWords = lineText.split(/\s+/).filter(Boolean);
    const activeStart = Math.min(span.end - 0.8, span.start + visualSilenceBefore);
    const activeEnd = Math.max(activeStart + 0.9, span.end - visualSilenceAfter);
    const activeSpan = activeEnd - activeStart;

    // Adjust entrance tempo based on uploaded voice WPM or music energy
    const tempoFactor = params.speakingWpm
      ? Math.max(0.75, Math.min(1.3, params.speakingWpm / 115))
      : isPowerfulBeat
        ? 1.2
        : isCalmPassage
          ? 0.82
          : 1.0;

    // Build word-level acting plan preserving full Devanagari words verbatim
    const words: WordKineticPlan[] = [];
    let anchorCount = 0;

    const perWordSlot = activeSpan / Math.max(1, rawWords.length);

    rawWords.forEach((rawWord, wIdx) => {
      const cleaned = stripPunct(rawWord);
      const isWhisper = WHISPER_STOP_WORDS.has(cleaned) || cleaned.length <= 2;
      const lexHit = WORD_LEXICON.find((entry) =>
        entry.words.some((w) => cleaned === w.toLowerCase() || (w.length >= 4 && cleaned.includes(w.toLowerCase())))
      );

      let importance: KineticWordImportance = 'support';
      let motionType: KineticMotionType = variant.supportMotion;
      let exitType: KineticExitType = variant.exitType;
      let motionPath: KineticMotionPath = variant.motionPath;
      let roleReason = 'Carries the line rhythm calmly.';
      let wordEmotion: ReelEmotion = lineEmotion;
      let scaleFrom = 0.94;
      let scaleTo = 1.0;
      let rotationDeg = 0;
      let blurFromPx = 0;
      let depthZ = 0;
      let opacityPeak = 0.98;
      let stillHold = false;
      let fontScale = 1.0;
      let colorOverride: string | undefined;

      if (lexHit) {
        importance = 'anchor';
        anchorCount++;
        wordEmotion = lexHit.emotion;
        motionType = lexHit.motion;
        exitType = lexHit.exit;
        motionPath = lexHit.path;
        roleReason = `Emotional anchor word matched "${lexHit.emotion}" tone — given signature ${lexHit.motion.replace('-', ' ')} acting.`;
        fontScale = 1.12;
        colorOverride = EMOTION_PRESETS[lexHit.emotion]?.highlightColor || preset.highlightColor;
        if (motionType === 'break') {
          rotationDeg = wIdx % 2 === 0 ? -4 : 4;
          scaleFrom = 1.18;
          depthZ = 0.45;
        } else if (motionType === 'fall') {
          scaleFrom = 1.05;
          depthZ = -0.2;
        } else if (motionType === 'flowing-drift') {
          scaleFrom = 0.88;
          depthZ = 0.3;
        } else if (motionType === 'zoom-in') {
          scaleFrom = 0.72;
          scaleTo = 1.04;
          depthZ = 0.55;
        } else if (motionType === 'blur-focus') {
          blurFromPx = 11;
          scaleFrom = 1.08;
        } else if (motionType === 'beat-pulse') {
          scaleFrom = 1.14;
          scaleTo = 1.04;
        }
      } else if (isWhisper) {
        importance = 'whisper';
        // Alternate calm reveal and intentional stillness so not every word moves
        if (wIdx > 0 && wIdx < rawWords.length - 1 && wIdx % 2 === 1) {
          motionType = 'still';
          stillHold = true;
          roleReason = 'Connector word held still so emotional anchor words stand out.';
        } else {
          motionType = 'fade';
          roleReason = 'Subtle connector word with a soft, unhurried reveal.';
        }
        exitType = 'fade';
        motionPath = 'linear';
        opacityPeak = 0.84;
        fontScale = 0.94;
      } else if (wIdx === 0 || (wIdx === rawWords.length - 1 && anchorCount === 0)) {
        importance = 'lead';
        motionType = variant.primaryMotion;
        exitType = variant.exitType;
        motionPath = variant.motionPath;
        roleReason =
          wIdx === 0
            ? 'Opening word sets the visual direction and tone of this line.'
            : 'Closing word leaves a lingering emotional resonance.';
        scaleFrom = motionType === 'zoom-in' ? 0.8 : 0.92;
        blurFromPx = motionType === 'blur-focus' ? 9 : 0;
        fontScale = 1.04;
      } else {
        importance = 'support';
        motionType = isPowerfulBeat ? 'slide-up' : variant.supportMotion;
        if (motionType === 'blur-focus') blurFromPx = 6;
        roleReason = isPowerfulBeat
          ? 'Aligned to stronger music section with crisp entrance.'
          : 'Smooth supporting reveal matching line flow.';
        opacityPeak = 0.95;
      }

      // Calculate exact per-word timing, gently snapping anchor words to musical beats when nearby
      const rawWordStart = activeStart + wIdx * (perWordSlot * 0.72);
      const beatSnap =
        importance === 'anchor' || importance === 'lead'
          ? nearestBeat(beats, rawWordStart, 0.24)
          : null;
      const wordStart = Number(
        Math.max(activeStart, Math.min(activeEnd - 0.5, beatSnap ?? rawWordStart)).toFixed(2)
      );
      const pauseAfter = importance === 'anchor' || /[।,;:—]/.test(rawWord) ? 0.22 : 0.06;
      const baseAnimDur =
        motionType === 'still'
          ? 0.25
          : importance === 'anchor'
            ? 0.82 / tempoFactor
            : 0.56 / tempoFactor;
      const animDuration = Number(Math.max(0.22, Math.min(1.3, baseAnimDur)).toFixed(2));

      words.push({
        id: `w-${lineIdx + 1}-${wIdx + 1}`,
        word: rawWord,
        wordIndex: wIdx,
        emotion: wordEmotion,
        importance,
        roleReason,
        motionType,
        exitType,
        motionPath,
        startTime: wordStart,
        endTime: Number(activeEnd.toFixed(2)),
        animDuration,
        delay: 0,
        pauseAfter,
        offsetX: motionType === 'slide-left' ? 42 : motionType === 'slide-right' ? -42 : 0,
        offsetY:
          motionType === 'fall'
            ? -36
            : motionType === 'slide-up' || motionType === 'soft-reveal'
              ? 24
              : motionType === 'float'
                ? 14
                : 0,
        rotationDeg,
        scaleFrom,
        scaleTo,
        blurFromPx,
        depthZ,
        opacityPeak,
        stillHold,
        ...(colorOverride ? { colorOverride } : {}),
        fontScale,
        beatSynced: beatSnap !== null,
      });
    });

    const moodHint = audio
      ? isPowerfulBeat
        ? 'High-energy section — stronger camera zoom & crisp motion.'
        : isCalmPassage
          ? 'Soft/pause passage — slower acting & extra visual breathing space.'
          : 'Balanced musical flow — graceful word staggering.'
      : 'No song analyzed yet — timed gracefully across the selected reel duration.';

    return {
      id: `kline-${lineIdx + 1}`,
      lineIndex: lineIdx,
      text: lineText,
      emotion: lineEmotion,
      visualSilenceBefore: Number(visualSilenceBefore.toFixed(2)),
      visualSilenceAfter: Number(visualSilenceAfter.toFixed(2)),
      cameraZoomFrom: isPowerfulBeat ? variant.zoomFrom + 0.02 : variant.zoomFrom,
      cameraZoomTo: isPowerfulBeat ? variant.zoomTo + 0.05 : variant.zoomTo,
      cameraPanX: variant.panX,
      cameraPanY: variant.panY,
      sceneTransition: variant.transition,
      lightingColor: preset.lightingColor,
      particleType: preset.particleType,
      effectIntensity: isPowerfulBeat
        ? Math.min(100, preset.effectIntensity + 12)
        : isCalmPassage
          ? Math.max(25, preset.effectIntensity - 18)
          : preset.effectIntensity,
      musicMoodHint: moodHint,
      reason: `Line ${lineIdx + 1} directed as ${preset.label} (${preset.labelHindi}) with unique "${variant.primaryMotion}" choreography, ${anchorCount} highlighted emotional anchor word(s), and ${visualSilenceBefore}s silence buffer. ${moodHint}`,
      startTime: span.start,
      endTime: span.end,
      words,
    };
  });
}
