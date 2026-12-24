import type {
  AudioAnalysisResult,
  AudioSection,
  MusicSuggestion,
  SpeechSegment,
  VoiceAnalysisResult,
} from '../types/reel';

export async function decodeAudioFileToBuffer(file: File): Promise<{
  audioBuffer: AudioBuffer;
  dataUrl: string;
}> {
  const arrayBuffer = await file.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  let audioBuffer: AudioBuffer;
  try {
    audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
  } finally {
    await ctx.close().catch(() => undefined);
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read uploaded audio file.'));
    reader.readAsDataURL(file);
  });

  return { audioBuffer, dataUrl };
}

function computeWaveformPeaks(buffer: AudioBuffer, bars = 120): number[] {
  const channel = buffer.getChannelData(0);
  const blockSize = Math.max(1, Math.floor(channel.length / bars));
  const peaks: number[] = [];
  let maxPeak = 0.0001;

  for (let i = 0; i < bars; i++) {
    const start = i * blockSize;
    const end = Math.min(channel.length, start + blockSize);
    let sumAbs = 0;
    let peak = 0;
    for (let j = start; j < end; j++) {
      const v = Math.abs(channel[j]);
      if (v > peak) peak = v;
      sumAbs += v;
    }
    const val = (peak * 0.65 + (sumAbs / Math.max(1, end - start)) * 0.35);
    peaks.push(val);
    if (val > maxPeak) maxPeak = val;
  }

  return peaks.map((p) => Number((p / maxPeak).toFixed(3)));
}

function computeRmsEnvelope(buffer: AudioBuffer, windowSec = 0.2): number[] {
  const channel = buffer.getChannelData(0);
  const winLen = Math.max(1, Math.floor(buffer.sampleRate * windowSec));
  const count = Math.ceil(channel.length / winLen);
  const env: number[] = [];
  let maxRms = 0.0001;

  for (let i = 0; i < count; i++) {
    const start = i * winLen;
    const end = Math.min(channel.length, start + winLen);
    let sumSq = 0;
    for (let j = start; j < end; j++) {
      sumSq += channel[j] * channel[j];
    }
    const rms = Math.sqrt(sumSq / Math.max(1, end - start));
    env.push(rms);
    if (rms > maxRms) maxRms = rms;
  }

  return env.map((v) => Number((v / maxRms).toFixed(3)));
}

export function analyzeMusicBuffer(buffer: AudioBuffer): AudioAnalysisResult {
  const durationSec = Number(buffer.duration.toFixed(2));
  const waveformPeaks = computeWaveformPeaks(buffer, 140);
  const windowSec = 0.12;
  const energyEnvelope = computeRmsEnvelope(buffer, windowSec);

  // Energy-onset beat estimation
  const onsets: number[] = [];
  let lastOnset = -0.3;
  for (let i = 2; i < energyEnvelope.length - 1; i++) {
    const diff = energyEnvelope[i] - energyEnvelope[i - 2];
    const t = i * windowSec;
    if (diff > 0.16 && energyEnvelope[i] > 0.34 && t - lastOnset >= 0.32) {
      onsets.push(Number(t.toFixed(2)));
      lastOnset = t;
    }
  }

  // Estimate BPM from median onset interval
  let estimatedBpm = 90;
  if (onsets.length >= 4) {
    const intervals: number[] = [];
    for (let i = 1; i < onsets.length; i++) {
      const gap = onsets[i] - onsets[i - 1];
      if (gap >= 0.3 && gap <= 1.2) intervals.push(gap);
    }
    if (intervals.length >= 2) {
      intervals.sort((a, b) => a - b);
      const median = intervals[Math.floor(intervals.length / 2)];
      const rawBpm = Math.round(60 / median);
      estimatedBpm = Math.max(60, Math.min(180, rawBpm));
    }
  }

  // Detect pauses / quiet sections (< 0.10 normalized energy for >= 0.55s)
  const pauses: Array<{ startSec: number; endSec: number }> = [];
  let pauseStart: number | null = null;
  for (let i = 0; i < energyEnvelope.length; i++) {
    const t = i * windowSec;
    if (energyEnvelope[i] < 0.10) {
      if (pauseStart === null) pauseStart = t;
    } else if (pauseStart !== null) {
      if (t - pauseStart >= 0.55) {
        pauses.push({ startSec: Number(pauseStart.toFixed(2)), endSec: Number(t.toFixed(2)) });
      }
      pauseStart = null;
    }
  }
  if (pauseStart !== null && durationSec - pauseStart >= 0.55) {
    pauses.push({ startSec: Number(pauseStart.toFixed(2)), endSec: durationSec });
  }

  // Classify coarse sections (~20% chunks)
  const sections: AudioSection[] = [];
  const chunkCount = Math.min(8, Math.max(3, Math.round(durationSec / 6)));
  const chunkLen = durationSec / chunkCount;
  for (let c = 0; c < chunkCount; c++) {
    const startSec = Number((c * chunkLen).toFixed(2));
    const endSec = Number(Math.min(durationSec, (c + 1) * chunkLen).toFixed(2));
    const sIdx = Math.floor(startSec / windowSec);
    const eIdx = Math.min(energyEnvelope.length, Math.ceil(endSec / windowSec));
    let sum = 0;
    for (let k = sIdx; k < eIdx; k++) sum += energyEnvelope[k];
    const avg = sum / Math.max(1, eIdx - sIdx);

    let label: AudioSection['label'] = 'soft';
    if (c === 0 && avg < 0.45) label = 'intro';
    else if (c === chunkCount - 1 && avg < 0.45) label = 'outro';
    else if (avg < 0.14) label = 'pause';
    else if (avg >= 0.65) label = 'peak';
    else if (avg >= 0.42) label = 'build';

    sections.push({ startSec, endSec, label, energy: Number(avg.toFixed(2)) });
  }

  const avgEnergy =
    energyEnvelope.reduce((acc, v) => acc + v, 0) / Math.max(1, energyEnvelope.length);
  let moodEstimate = 'Calm / Soft Emotional';
  if (avgEnergy > 0.55 && estimatedBpm >= 112) {
    moodEstimate = 'Energetic / Motivational or Attitude';
  } else if (avgEnergy > 0.42 && estimatedBpm >= 92) {
    moodEstimate = 'Balanced / Romantic or Groovy';
  } else if (avgEnergy < 0.30 || estimatedBpm < 82) {
    moodEstimate = 'Slow / Sad, Romantic or Peaceful';
  }

  const suggestions: MusicSuggestion[] = [];
  sections.forEach((sec, idx) => {
    if (idx === 0) {
      suggestions.push({
        timeSec: Math.min(durationSec, sec.startSec + 0.5),
        type: 'text-in',
        label: 'Reveal opening Shayari line cleanly after intro settles.',
      });
    }
    if (sec.label === 'peak') {
      suggestions.push({
        timeSec: sec.startSec,
        type: 'effect-strong',
        label: 'Increase particle & glow intensity for this higher-energy section.',
      });
      suggestions.push({
        timeSec: sec.startSec,
        type: 'transition',
        label: 'Good moment for a zoom-dissolve or slide-up scene change.',
      });
    } else if (sec.label === 'soft') {
      suggestions.push({
        timeSec: sec.startSec,
        type: 'effect-soft',
        label: 'Use softer lighting & slower fade text so emotion stands out.',
      });
    } else if (sec.label === 'pause') {
      suggestions.push({
        timeSec: sec.startSec,
        type: 'pause',
        label: 'Natural quiet pause — let your key Shayari line breathe here.',
      });
    }
  });

  if (pauses.length > 0) {
    suggestions.push({
      timeSec: pauses[0].startSec,
      type: 'music-softer',
      label: 'Dip background music gently around pauses for dramatic clarity.',
    });
  }

  return {
    durationSec,
    sampleRate: buffer.sampleRate,
    channels: buffer.numberOfChannels,
    waveformPeaks,
    energyEnvelope,
    estimatedBpm,
    beatTimes: onsets.slice(0, 120),
    pauses,
    sections,
    moodEstimate,
    moodNote:
      'Estimate computed locally from browser waveform energy & tempo. Always verify and adjust manually to match the true feeling of your song.',
    suggestions: suggestions.slice(0, 10),
  };
}

export function analyzeVoiceBuffer(buffer: AudioBuffer, manualWordCount = 0): VoiceAnalysisResult {
  const durationSec = Number(buffer.duration.toFixed(2));
  const waveformPeaks = computeWaveformPeaks(buffer, 140);
  const windowSec = 0.08;
  const env = computeRmsEnvelope(buffer, windowSec);
  const threshold = 0.11;

  const speechSegments: SpeechSegment[] = [];
  const pauses: Array<{ startSec: number; endSec: number }> = [];

  let inSpeech = false;
  let segStart = 0;
  let segEnergySum = 0;
  let segFrames = 0;
  let pauseStart: number | null = 0;

  for (let i = 0; i < env.length; i++) {
    const t = i * windowSec;
    const active = env[i] >= threshold;
    if (active) {
      if (!inSpeech) {
        if (pauseStart !== null && t - pauseStart >= 0.35) {
          pauses.push({ startSec: Number(pauseStart.toFixed(2)), endSec: Number(t.toFixed(2)) });
        }
        inSpeech = true;
        segStart = t;
        segEnergySum = 0;
        segFrames = 0;
        pauseStart = null;
      }
      segEnergySum += env[i];
      segFrames++;
    } else if (inSpeech) {
      // Allow short gaps inside a single line
      const lookAheadActive = env.slice(i + 1, i + 5).some((v) => v >= threshold);
      if (!lookAheadActive) {
        if (t - segStart >= 0.35) {
          speechSegments.push({
            startSec: Number(segStart.toFixed(2)),
            endSec: Number(t.toFixed(2)),
            durationSec: Number((t - segStart).toFixed(2)),
            avgEnergy: Number((segEnergySum / Math.max(1, segFrames)).toFixed(2)),
          });
        }
        inSpeech = false;
        pauseStart = t;
      }
    }
  }

  if (inSpeech && durationSec - segStart >= 0.35) {
    speechSegments.push({
      startSec: Number(segStart.toFixed(2)),
      endSec: durationSec,
      durationSec: Number((durationSec - segStart).toFixed(2)),
      avgEnergy: Number((segEnergySum / Math.max(1, segFrames)).toFixed(2)),
    });
  }

  const speechDurationSec = Number(
    speechSegments.reduce((acc, s) => acc + s.durationSec, 0).toFixed(2)
  );
  const silenceRatio = Number(
    Math.max(0, Math.min(1, 1 - speechDurationSec / Math.max(0.1, durationSec))).toFixed(2)
  );

  // Use manual word count if provided; otherwise approximate ~2.1 Hindi/Hinglish words per active speech second
  const estimatedWords = manualWordCount > 0 ? manualWordCount : Math.round(speechDurationSec * 2.1);
  const estimatedWpm =
    speechDurationSec > 0.5 ? Math.round((estimatedWords / speechDurationSec) * 60) : 0;

  return {
    durationSec,
    waveformPeaks,
    speechSegments,
    pauses,
    speechDurationSec,
    silenceRatio,
    estimatedWpm,
  };
}
