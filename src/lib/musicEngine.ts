import type {
  LibraryMusicTrack,
  MusicCategory,
  ReelEmotion,
  ReelProject,
  SavedMusicTrackItem,
} from '../types/reel';

export const MUSIC_CATEGORIES: Array<{
  category: MusicCategory;
  labelHindi: string;
}> = [
  { category: 'Romantic', labelHindi: 'रोमांटिक' },
  { category: 'Sad', labelHindi: 'दर्द / उदास' },
  { category: 'Emotional', labelHindi: 'जज़्बाती' },
  { category: 'Motivational', labelHindi: 'प्रेरणादायक' },
  { category: 'Royal', labelHindi: 'शाही / राजसी' },
  { category: 'Cinematic', labelHindi: 'सिनेमैटिक' },
  { category: 'Ambient', labelHindi: 'एम्बिएंट सुकून' },
  { category: 'Devotional', labelHindi: 'भक्ति / आध्यात्मिक' },
  { category: 'Attitude', labelHindi: 'अंदाज़ / एटीट्यूड' },
  { category: 'Piano', labelHindi: 'पियानो' },
  { category: 'Lo-fi', labelHindi: 'लो-फ़ाई' },
];

export const ROYALTY_FREE_LIBRARY: LibraryMusicTrack[] = [
  {
    id: 'romantic-raat-piano',
    title: 'Midnight Felt Piano',
    titleHindi: 'चाँदनी पियानो',
    category: 'Romantic',
    bpm: 68,
    durationSec: 30,
    description: 'Warm nocturnal felt piano arpeggios with soft ambient shimmer.',
    sourceLabel: 'ReelSuno Built-in Synth Studio',
    licenseInfo: 'Royalty-Free Built-in Studio Audio (Safe for Reels & Commercial Use)',
    attribution: 'ReelSuno Studio Procedural Engine',
    rootHz: 261.63,
    scaleIntervals: [0, 2, 4, 7, 9, 11, 12],
    chordProgression: [
      [0, 4, 7, 11],
      [-3, 0, 4, 7],
      [-7, -3, 0, 4],
      [-5, -1, 2, 7],
    ],
    timbre: 'piano',
  },
  {
    id: 'romantic-ishq-strings',
    title: 'Ishq Velvet Strings',
    titleHindi: 'इश्क़ सरगम',
    category: 'Romantic',
    bpm: 72,
    durationSec: 30,
    description: 'Gentle acoustic chord swells and tender melodic plucks for love Shayari.',
    sourceLabel: 'ReelSuno Built-in Synth Studio',
    licenseInfo: 'Royalty-Free Built-in Studio Audio (Safe for Reels & Commercial Use)',
    attribution: 'ReelSuno Studio Procedural Engine',
    rootHz: 293.66,
    scaleIntervals: [0, 2, 4, 7, 9, 12, 14],
    chordProgression: [
      [0, 4, 7, 11],
      [-5, -1, 2, 6],
      [-3, 0, 4, 7],
      [-2, 2, 5, 9],
    ],
    timbre: 'warm-strings',
  },
  {
    id: 'sad-monsoon-bansuri',
    title: 'Monsoon Nocturne',
    titleHindi: 'बारिश की बाँसुरी',
    category: 'Sad',
    bpm: 60,
    durationSec: 30,
    description: 'Breath-infused bansuri flute intervals over minor ambient chords.',
    sourceLabel: 'ReelSuno Built-in Synth Studio',
    licenseInfo: 'Royalty-Free Built-in Studio Audio (Safe for Reels & Commercial Use)',
    attribution: 'ReelSuno Studio Procedural Engine',
    rootHz: 220.0,
    scaleIntervals: [0, 2, 3, 7, 8, 12],
    chordProgression: [
      [0, 3, 7],
      [-4, 0, 3],
      [-2, 2, 5],
      [-5, -1, 4],
    ],
    timbre: 'bansuri-pad',
  },
  {
    id: 'sad-khamoshi-keys',
    title: 'Khamoshi Echoes',
    titleHindi: 'खामोशी की गूँज',
    category: 'Sad',
    bpm: 58,
    durationSec: 30,
    description: 'Slow reflective minor keys with deep twilight reverberation.',
    sourceLabel: 'ReelSuno Built-in Synth Studio',
    licenseInfo: 'Royalty-Free Built-in Studio Audio (Safe for Reels & Commercial Use)',
    attribution: 'ReelSuno Studio Procedural Engine',
    rootHz: 246.94,
    scaleIntervals: [0, 2, 3, 5, 7, 10, 12],
    chordProgression: [
      [0, 3, 7, 10],
      [-5, -2, 2, 5],
      [-4, 0, 3, 7],
      [-2, 2, 5, 9],
    ],
    timbre: 'piano',
  },
  {
    id: 'emotional-ehsaas-theme',
    title: 'Dil Ki Dastaan',
    titleHindi: 'दिल की दास्तान',
    category: 'Emotional',
    bpm: 64,
    durationSec: 30,
    description: 'Heartfelt harmonic swells tailored for deep emotional spoken poetry.',
    sourceLabel: 'ReelSuno Built-in Synth Studio',
    licenseInfo: 'Royalty-Free Built-in Studio Audio (Safe for Reels & Commercial Use)',
    attribution: 'ReelSuno Studio Procedural Engine',
    rootHz: 261.63,
    scaleIntervals: [0, 2, 3, 7, 8, 10, 12],
    chordProgression: [
      [0, 3, 7],
      [-4, 0, 3, 7],
      [-7, -3, 0, 3],
      [-5, -2, 2, 7],
    ],
    timbre: 'warm-strings',
  },
  {
    id: 'emotional-yaadein-flute',
    title: 'Twilight Yaadein',
    titleHindi: 'शाम की यादें',
    category: 'Emotional',
    bpm: 62,
    durationSec: 30,
    description: 'Poetic wooden flute over soft sustained drone and gentle plucks.',
    sourceLabel: 'ReelSuno Built-in Synth Studio',
    licenseInfo: 'Royalty-Free Built-in Studio Audio (Safe for Reels & Commercial Use)',
    attribution: 'ReelSuno Studio Procedural Engine',
    rootHz: 196.0,
    scaleIntervals: [0, 2, 3, 7, 9, 10, 12],
    chordProgression: [
      [0, 3, 7],
      [-2, 2, 5],
      [-4, 0, 3],
      [0, 3, 7],
    ],
    timbre: 'bansuri-pad',
  },
  {
    id: 'motivational-udaan-rise',
    title: 'Udaan Horizon',
    titleHindi: 'हौसले की उड़ान',
    category: 'Motivational',
    bpm: 92,
    durationSec: 30,
    description: 'Uplifting rhythmic pulse and ascending heroic chord progression.',
    sourceLabel: 'ReelSuno Built-in Synth Studio',
    licenseInfo: 'Royalty-Free Built-in Studio Audio (Safe for Reels & Commercial Use)',
    attribution: 'ReelSuno Studio Procedural Engine',
    rootHz: 261.63,
    scaleIntervals: [0, 2, 4, 7, 9, 12, 14],
    chordProgression: [
      [-3, 0, 4],
      [-7, -3, 0],
      [0, 4, 7],
      [-5, -1, 2],
    ],
    timbre: 'cinematic-pulse',
  },
  {
    id: 'motivational-manzil-drive',
    title: 'Manzil Resolve',
    titleHindi: 'मंज़िल का सफ़र',
    category: 'Motivational',
    bpm: 98,
    durationSec: 30,
    description: 'Focused cinematic piano pulse for determination and ambition.',
    sourceLabel: 'ReelSuno Built-in Synth Studio',
    licenseInfo: 'Royalty-Free Built-in Studio Audio (Safe for Reels & Commercial Use)',
    attribution: 'ReelSuno Studio Procedural Engine',
    rootHz: 293.66,
    scaleIntervals: [0, 2, 3, 7, 10, 12],
    chordProgression: [
      [0, 3, 7],
      [-4, 0, 3],
      [-2, 2, 5],
      [-5, -2, 2],
    ],
    timbre: 'cinematic-pulse',
  },
  {
    id: 'royal-darbar-sitar',
    title: 'Shahi Darbar Gold',
    titleHindi: 'शाही दरबार',
    category: 'Royal',
    bpm: 78,
    durationSec: 30,
    description: 'Majestic golden string resonance & royal palace march pulse.',
    sourceLabel: 'ReelSuno Built-in Synth Studio',
    licenseInfo: 'Royalty-Free Built-in Studio Audio (Safe for Reels & Commercial Use)',
    attribution: 'ReelSuno Studio Procedural Engine',
    rootHz: 246.94,
    scaleIntervals: [0, 1, 4, 5, 7, 8, 11, 12],
    chordProgression: [
      [0, 4, 7],
      [-5, -1, 4],
      [-7, -4, 0],
      [-5, -1, 2],
    ],
    timbre: 'warm-strings',
  },
  {
    id: 'cinematic-epicsky',
    title: 'Aasmaan Cinema Pulse',
    titleHindi: 'आसमान सिनेमैटिक',
    category: 'Cinematic',
    bpm: 84,
    durationSec: 30,
    description: 'Wide widescreen atmospheric pads with deep bass drama & hits.',
    sourceLabel: 'ReelSuno Built-in Synth Studio',
    licenseInfo: 'Royalty-Free Built-in Studio Audio (Safe for Reels & Commercial Use)',
    attribution: 'ReelSuno Studio Procedural Engine',
    rootHz: 220.0,
    scaleIntervals: [0, 2, 3, 7, 8, 12, 14],
    chordProgression: [
      [0, 3, 7, 10],
      [-4, 0, 3, 7],
      [-7, -4, 0, 3],
      [-5, -2, 2, 5],
    ],
    timbre: 'cinematic-pulse',
  },
  {
    id: 'ambient-sukoon-sky',
    title: 'Sitaaron Ki Khamoshi',
    titleHindi: 'सितारों की खामोशी',
    category: 'Ambient',
    bpm: 56,
    durationSec: 30,
    description: 'Weightless moonlight pad & airy bell overtones leaving space for voice.',
    sourceLabel: 'ReelSuno Built-in Synth Studio',
    licenseInfo: 'Royalty-Free Built-in Studio Audio (Safe for Reels & Commercial Use)',
    attribution: 'ReelSuno Studio Procedural Engine',
    rootHz: 261.63,
    scaleIntervals: [0, 2, 4, 7, 9, 12],
    chordProgression: [
      [0, 7, 11],
      [-3, 4, 7],
      [-7, 0, 4],
      [-5, 2, 7],
    ],
    timbre: 'bansuri-pad',
  },
  {
    id: 'devotional-ghat-diya',
    title: 'Sandhya Ghat Aarti',
    titleHindi: 'संध्या घाट आरती',
    category: 'Devotional',
    bpm: 64,
    durationSec: 30,
    description: 'Serene meditative drone & sacred flute intervals for spiritual verses.',
    sourceLabel: 'ReelSuno Built-in Synth Studio',
    licenseInfo: 'Royalty-Free Built-in Studio Audio (Safe for Reels & Commercial Use)',
    attribution: 'ReelSuno Studio Procedural Engine',
    rootHz: 220.0,
    scaleIntervals: [0, 2, 4, 5, 7, 9, 11, 12],
    chordProgression: [
      [0, 4, 7],
      [-5, 0, 4],
      [-7, -3, 0],
      [-5, -1, 4],
    ],
    timbre: 'bansuri-pad',
  },
  {
    id: 'attitude-sher-beat',
    title: 'Tevar Obsidian Beat',
    titleHindi: 'तेवर एटीट्यूड बीट',
    category: 'Attitude',
    bpm: 104,
    durationSec: 30,
    description: 'Bold punchy low-end kick pulse and dramatic dark minor tension.',
    sourceLabel: 'ReelSuno Built-in Synth Studio',
    licenseInfo: 'Royalty-Free Built-in Studio Audio (Safe for Reels & Commercial Use)',
    attribution: 'ReelSuno Studio Procedural Engine',
    rootHz: 196.0,
    scaleIntervals: [0, 1, 3, 5, 7, 8, 10, 12],
    chordProgression: [
      [0, 3, 7],
      [-4, 0, 3],
      [-5, -1, 3],
      [-2, 1, 5],
    ],
    timbre: 'cinematic-pulse',
  },
  {
    id: 'piano-solo-sargam',
    title: 'Nocturne Grand Solo',
    titleHindi: 'रात का पियानो',
    category: 'Piano',
    bpm: 66,
    durationSec: 30,
    description: 'Pure expressive intimate piano notes leaving crystal space for voiceover.',
    sourceLabel: 'ReelSuno Built-in Synth Studio',
    licenseInfo: 'Royalty-Free Built-in Studio Audio (Safe for Reels & Commercial Use)',
    attribution: 'ReelSuno Studio Procedural Engine',
    rootHz: 220.0,
    scaleIntervals: [0, 2, 4, 7, 9, 12, 16],
    chordProgression: [
      [0, 4, 7, 11],
      [-5, -1, 2, 6],
      [-3, 0, 4, 7],
      [-7, -3, 0, 4],
    ],
    timbre: 'piano',
  },
  {
    id: 'lofi-chai-sukoon',
    title: 'Chai & Sukoon Lo-fi',
    titleHindi: 'चाय और सुकून',
    category: 'Lo-fi',
    bpm: 76,
    durationSec: 30,
    description: 'Mellow tape-warm electric keys with soft brushed lo-fi beat.',
    sourceLabel: 'ReelSuno Built-in Synth Studio',
    licenseInfo: 'Royalty-Free Built-in Studio Audio (Safe for Reels & Commercial Use)',
    attribution: 'ReelSuno Studio Procedural Engine',
    rootHz: 261.63,
    scaleIntervals: [0, 2, 4, 7, 9, 11, 14],
    chordProgression: [
      [0, 4, 7, 11],
      [-3, 0, 4, 7],
      [-10, -5, -1, 2],
      [-5, -1, 2, 5],
    ],
    timbre: 'lofi-keys',
  },
];

const renderedBufferCache = new Map<string, AudioBuffer>();

function semitoneToHz(rootHz: number, semitones: number): number {
  return rootHz * Math.pow(2, semitones / 12);
}

export async function synthesizeLibraryMusicBuffer(
  track: LibraryMusicTrack,
  durationSec: number,
  sampleRate = 44100
): Promise<AudioBuffer> {
  const cacheKey = `${track.id}:${durationSec}:${sampleRate}`;
  const cached = renderedBufferCache.get(cacheKey);
  if (cached) return cached;

  const totalFrames = Math.ceil(durationSec * sampleRate);
  const ctx = new OfflineAudioContext(2, totalFrames, sampleRate);

  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0.001, 0);
  masterGain.gain.linearRampToValueAtTime(0.72, 0.8);
  masterGain.gain.setValueAtTime(0.72, Math.max(0.9, durationSec - 1.5));
  masterGain.gain.linearRampToValueAtTime(0.0001, durationSec);

  const warmthFilter = ctx.createBiquadFilter();
  warmthFilter.type = 'lowpass';
  warmthFilter.frequency.setValueAtTime(track.timbre === 'lofi-keys' ? 2300 : 3800, 0);
  warmthFilter.Q.setValueAtTime(0.7, 0);

  const delayL = ctx.createDelay(1.0);
  delayL.delayTime.setValueAtTime(0.27, 0);
  const delayR = ctx.createDelay(1.0);
  delayR.delayTime.setValueAtTime(0.39, 0);
  const feedbackGain = ctx.createGain();
  feedbackGain.gain.setValueAtTime(0.28, 0);
  const merger = ctx.createChannelMerger(2);

  warmthFilter.connect(masterGain);
  warmthFilter.connect(delayL);
  warmthFilter.connect(delayR);
  delayL.connect(feedbackGain);
  feedbackGain.connect(delayR);
  delayL.connect(merger, 0, 0);
  delayR.connect(merger, 0, 1);

  const wetGain = ctx.createGain();
  wetGain.gain.setValueAtTime(0.24, 0);
  merger.connect(wetGain);
  wetGain.connect(masterGain);
  masterGain.connect(ctx.destination);

  const beatDur = 60 / track.bpm;
  const barDur = beatDur * 4;
  const totalBars = Math.ceil(durationSec / barDur);

  for (let bar = 0; bar < totalBars; bar++) {
    const barStart = bar * barDur;
    if (barStart >= durationSec) break;
    const chord = track.chordProgression[bar % track.chordProgression.length];

    const bassFreq = semitoneToHz(track.rootHz, chord[0] - 12);
    const bassOsc = ctx.createOscillator();
    const bassGain = ctx.createGain();
    bassOsc.type = 'sine';
    bassOsc.frequency.setValueAtTime(bassFreq, barStart);

    const bassEnd = Math.min(durationSec, barStart + barDur * 0.96);
    bassGain.gain.setValueAtTime(0.0001, barStart);
    bassGain.gain.linearRampToValueAtTime(0.16, Math.min(durationSec, barStart + 0.14));
    bassGain.gain.exponentialRampToValueAtTime(0.001, bassEnd);

    bassOsc.connect(bassGain);
    bassGain.connect(warmthFilter);
    bassOsc.start(barStart);
    bassOsc.stop(bassEnd);

    chord.forEach((semi, noteIdx) => {
      const freq = semitoneToHz(track.rootHz, semi);
      const startOffset =
        track.timbre === 'piano' || track.timbre === 'lofi-keys' ? noteIdx * (beatDur * 0.25) : 0.03 * noteIdx;
      const noteStart = barStart + startOffset;
      if (noteStart >= durationSec - 0.1) return;

      const noteEnd = Math.min(durationSec, barStart + barDur * 0.95);
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const noteGain = ctx.createGain();
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(((noteIdx % 3) - 1) * 0.3, noteStart);

      if (track.timbre === 'warm-strings' || track.timbre === 'bansuri-pad') {
        osc1.type = 'triangle';
        osc2.type = 'sine';
        osc2.detune.setValueAtTime(6, noteStart);
        noteGain.gain.setValueAtTime(0.0001, noteStart);
        noteGain.gain.linearRampToValueAtTime(0.055, Math.min(noteEnd, noteStart + 0.45));
        noteGain.gain.linearRampToValueAtTime(0.0008, noteEnd);
      } else {
        osc1.type = 'triangle';
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(freq * 2, noteStart);
        noteGain.gain.setValueAtTime(0.0001, noteStart);
        noteGain.gain.linearRampToValueAtTime(0.085, Math.min(noteEnd, noteStart + 0.025));
        noteGain.gain.exponentialRampToValueAtTime(0.001, noteEnd);
      }

      osc1.frequency.setValueAtTime(freq, noteStart);
      if (track.timbre === 'warm-strings' || track.timbre === 'bansuri-pad') {
        osc2.frequency.setValueAtTime(freq, noteStart);
      }

      osc1.connect(noteGain);
      osc2.connect(noteGain);
      noteGain.connect(panner);
      panner.connect(warmthFilter);

      osc1.start(noteStart);
      osc2.start(noteStart);
      osc1.stop(noteEnd);
      osc2.stop(noteEnd);
    });

    for (let step = 0; step < 4; step++) {
      const stepTime = barStart + step * beatDur;
      if (stepTime >= durationSec - 0.15) break;
      if ((bar + step) % 3 === 1 && track.timbre !== 'cinematic-pulse') continue;

      const scaleIdx = (bar * 3 + step * 2) % track.scaleIntervals.length;
      const melodySemi = track.scaleIntervals[scaleIdx] + 12;
      const melodyFreq = semitoneToHz(track.rootHz, melodySemi);
      const noteLen = track.timbre === 'bansuri-pad' ? beatDur * 1.45 : beatDur * 0.85;
      const melEnd = Math.min(durationSec, stepTime + noteLen);

      const melOsc = ctx.createOscillator();
      const melGain = ctx.createGain();
      melOsc.type = track.timbre === 'bansuri-pad' ? 'sine' : 'triangle';
      melOsc.frequency.setValueAtTime(melodyFreq, stepTime);

      if (track.timbre === 'bansuri-pad') {
        const vibrato = ctx.createOscillator();
        const vibGain = ctx.createGain();
        vibrato.frequency.setValueAtTime(4.8, stepTime);
        vibGain.gain.setValueAtTime(3.2, stepTime);
        vibrato.connect(vibGain);
        vibGain.connect(melOsc.frequency);
        vibrato.start(stepTime);
        vibrato.stop(melEnd);

        melGain.gain.setValueAtTime(0.0001, stepTime);
        melGain.gain.linearRampToValueAtTime(0.075, Math.min(melEnd, stepTime + 0.18));
        melGain.gain.linearRampToValueAtTime(0.0008, melEnd);
      } else {
        melGain.gain.setValueAtTime(0.0001, stepTime);
        melGain.gain.linearRampToValueAtTime(0.06, Math.min(melEnd, stepTime + 0.02));
        melGain.gain.exponentialRampToValueAtTime(0.0008, melEnd);
      }

      melOsc.connect(melGain);
      melGain.connect(warmthFilter);
      melOsc.start(stepTime);
      melOsc.stop(melEnd);
    }

    if (track.timbre === 'lofi-keys' || track.timbre === 'cinematic-pulse') {
      for (let beat = 0; beat < 4; beat++) {
        const hitTime = barStart + beat * beatDur;
        if (hitTime >= durationSec - 0.1) break;

        if (beat === 0 || beat === 2) {
          const kickOsc = ctx.createOscillator();
          const kickGain = ctx.createGain();
          kickOsc.type = 'sine';
          kickOsc.frequency.setValueAtTime(115, hitTime);
          kickOsc.frequency.exponentialRampToValueAtTime(44, hitTime + 0.11);
          kickGain.gain.setValueAtTime(0.14, hitTime);
          kickGain.gain.exponentialRampToValueAtTime(0.001, hitTime + 0.14);
          kickOsc.connect(kickGain);
          kickGain.connect(warmthFilter);
          kickOsc.start(hitTime);
          kickOsc.stop(Math.min(durationSec, hitTime + 0.15));
        } else {
          const tickOsc = ctx.createOscillator();
          const tickGain = ctx.createGain();
          tickOsc.type = 'triangle';
          tickOsc.frequency.setValueAtTime(520, hitTime);
          tickOsc.frequency.exponentialRampToValueAtTime(160, hitTime + 0.045);
          tickGain.gain.setValueAtTime(0.035, hitTime);
          tickGain.gain.exponentialRampToValueAtTime(0.0008, hitTime + 0.05);
          tickOsc.connect(tickGain);
          tickGain.connect(warmthFilter);
          tickOsc.start(hitTime);
          tickOsc.stop(Math.min(durationSec, hitTime + 0.06));
        }
      }
    }
  }

  const rendered = await ctx.startRendering();
  renderedBufferCache.set(cacheKey, rendered);
  return rendered;
}

export function audioBufferToWavBytes(buffer: AudioBuffer): Uint8Array {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = numFrames * blockAlign;
  const totalSize = 44 + dataSize;

  const arrayBuffer = new ArrayBuffer(totalSize);
  const view = new DataView(arrayBuffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Uint8Array(arrayBuffer);
}

export async function getLibraryTrackPreviewBlobUrl(
  track: LibraryMusicTrack,
  previewDurationSec = 18
): Promise<string> {
  const buf = await synthesizeLibraryMusicBuffer(track, previewDurationSec);
  const wavBytes = audioBufferToWavBytes(buf);
  const blob = new Blob([wavBytes.buffer as ArrayBuffer], { type: 'audio/wav' });
  return URL.createObjectURL(blob);
}

export interface MusicSearchMatch {
  id: string;
  title: string;
  category: MusicCategory;
  bpm: number;
  source: 'library' | 'saved';
  score: number;
  reason: string;
  libraryTrack?: LibraryMusicTrack;
  savedTrack?: SavedMusicTrackItem;
}

export interface MusicSearchOutcome {
  matched: boolean;
  bestMatch: MusicSearchMatch | null;
  matches: MusicSearchMatch[];
  fallbackTracks: MusicSearchMatch[];
  targetCategories: MusicCategory[];
}

const EMOTION_TO_MUSIC_CATEGORIES: Record<string, MusicCategory[]> = {
  romantic: ['Romantic', 'Piano', 'Lo-fi', 'Emotional'],
  sad: ['Sad', 'Emotional', 'Piano', 'Ambient'],
  heartbreak: ['Sad', 'Emotional', 'Piano'],
  anger: ['Attitude', 'Cinematic'],
  attitude: ['Attitude', 'Cinematic', 'Royal'],
  hope: ['Motivational', 'Piano', 'Romantic'],
  motivation: ['Motivational', 'Cinematic', 'Royal'],
  motivational: ['Motivational', 'Cinematic', 'Royal'],
  peace: ['Ambient', 'Devotional', 'Piano'],
  nostalgia: ['Lo-fi', 'Emotional', 'Ambient', 'Sad'],
  memories: ['Emotional', 'Lo-fi', 'Sad'],
  spiritual: ['Devotional', 'Ambient', 'Piano'],
  devotional: ['Devotional', 'Ambient'],
  mixed: ['Emotional', 'Lo-fi', 'Romantic'],
  friendship: ['Lo-fi', 'Emotional', 'Romantic'],
  funny: ['Lo-fi', 'Romantic'],
  patriotic: ['Motivational', 'Cinematic', 'Royal'],
  nature: ['Ambient', 'Lo-fi', 'Piano'],
  suspense: ['Cinematic', 'Attitude'],
  custom: ['Romantic', 'Emotional', 'Piano'],
};

const STOP_WORDS = new Set([
  'music',
  'song',
  'songs',
  'gaana',
  'gana',
  'bgm',
  'background',
  'track',
  'tracks',
  'audio',
  'sound',
  'shayari',
  'poetry',
  'reel',
  'reels',
  'video',
  'lagao',
  'laga',
  'chahiye',
  'select',
  'choose',
  'pick',
  'apply',
  'set',
  'use',
  'karo',
  'kardo',
  'kar',
  'dena',
  'do',
  'change',
  'badlo',
  'badal',
  'switch',
  'replace',
  'search',
  'find',
  'dhundho',
  'dhund',
  'best',
  'good',
  'nice',
  'better',
  'suitable',
  'matching',
  'perfect',
  'for',
  'this',
  'that',
  'is',
  'iss',
  'ye',
  'yeh',
  'my',
  'our',
  'mera',
  'meri',
  'mere',
  'apni',
  'apna',
  'ke',
  'ki',
  'ka',
  'ko',
  'pe',
  'par',
  'se',
  'liye',
  'me',
  'mein',
  'koi',
  'ek',
  'new',
  'naya',
  'nayi',
  'doosra',
  'dusra',
  'another',
  'different',
  'the',
  'a',
  'an',
  'with',
  'and',
  'or',
  'in',
  'on',
  'to',
  'of',
  'mood',
  'tone',
  'vibe',
  'feel',
  'hisab',
  'hisaab',
  'thoda',
  'batao',
  'suggest',
  'recommend',
  'fit',
  'suit',
  'please',
  'pls',
  'can',
  'you',
  'could',
  'would',
  'should',
  'some',
  'any',
  'english',
  'hindi',
  'hinglish',
  'urdu',
  'wala',
  'wali',
  'bhi',
  'hai',
  'ho',
]);

const QUERY_CATEGORY_SYNONYMS: Array<{ pattern: RegExp; categories: MusicCategory[] }> = [
  { pattern: /\b(romantic|love|ishq|pyaar|mohabbat|dil|crush|darling|heart)\b/i, categories: ['Romantic', 'Piano'] },
  { pattern: /\b(sad|dard|gham|udaas|rain|barish|monsoon|breakup|heartbreak|tanha|alone|cry|tears|khamosh)\b/i, categories: ['Sad', 'Emotional'] },
  { pattern: /\b(emotional|ehsaas|feel|deep|memories|yaad|yaadein|nostalg)\b/i, categories: ['Emotional', 'Lo-fi', 'Sad'] },
  { pattern: /\b(motiv|inspire|inspirational|udaan|manzil|hausla|success|dream|hustle|jeetna)\b/i, categories: ['Motivational', 'Cinematic'] },
  { pattern: /\b(royal|shahi|king|queen|darbar|majestic|golden)\b/i, categories: ['Royal', 'Cinematic'] },
  { pattern: /\b(cinematic|epic|orchestr|dramatic|film|aasmaan)\b/i, categories: ['Cinematic', 'Motivational'] },
  { pattern: /\b(ambient|peace|calm|relax|sukoon|soft|chill|meditat|night|moon|chaand|stars|sitare)\b/i, categories: ['Ambient', 'Lo-fi', 'Piano'] },
  { pattern: /\b(devotional|spiritual|bhakti|aarti|temple|mandir|ghat|prayer|rooh)\b/i, categories: ['Devotional', 'Ambient'] },
  { pattern: /\b(attitude|angry|rage|swag|tevar|sher|beast|bold|dark)\b/i, categories: ['Attitude', 'Cinematic'] },
  { pattern: /\b(piano|keys|felt|nocturne)\b/i, categories: ['Piano', 'Romantic'] },
  { pattern: /\b(lofi|lo-fi|chai|vinyl|study|beat)\b/i, categories: ['Lo-fi', 'Ambient'] },
  { pattern: /\b(flute|bansuri|strings|violin)\b/i, categories: ['Sad', 'Emotional', 'Romantic', 'Devotional'] },
];

export function searchAndSelectBestMusic(params: {
  query?: string;
  shayariText?: string;
  emotion?: ReelEmotion;
  preferredCategory?: MusicCategory;
  savedMusicTracks?: SavedMusicTrackItem[];
  excludeTrackId?: string;
}): MusicSearchOutcome {
  const query = (params.query || '').trim();
  const shayari = (params.shayariText || '').trim();
  const lowQuery = query.toLowerCase();
  const combinedText = `${lowQuery} ${shayari.toLowerCase()}`.trim();

  // Extract explicit meaningful search terms from user's query (beyond boilerplate words)
  const rawQueryTokens = lowQuery
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

  const categoryScores = new Map<MusicCategory, number>();
  const addCatScore = (cat: MusicCategory, pts: number) => {
    categoryScores.set(cat, (categoryScores.get(cat) || 0) + pts);
  };

  if (params.preferredCategory) {
    addCatScore(params.preferredCategory, 32);
  }
  if (params.emotion && EMOTION_TO_MUSIC_CATEGORIES[params.emotion]) {
    const cats = EMOTION_TO_MUSIC_CATEGORIES[params.emotion];
    cats.forEach((c, idx) => addCatScore(c, idx === 0 ? 34 : idx === 1 ? 20 : 10));
  }

  for (const syn of QUERY_CATEGORY_SYNONYMS) {
    if (lowQuery && syn.pattern.test(lowQuery)) {
      syn.categories.forEach((c, idx) => addCatScore(c, idx === 0 ? 46 : 22));
    } else if (shayari && syn.pattern.test(shayari)) {
      syn.categories.forEach((c, idx) => addCatScore(c, idx === 0 ? 18 : 8));
    }
  }

  const allLibraryOptions: Array<{
    id: string;
    title: string;
    category: MusicCategory;
    bpm: number;
    source: 'library' | 'saved';
    searchBlob: string;
    libraryTrack?: LibraryMusicTrack;
    savedTrack?: SavedMusicTrackItem;
  }> = [
    ...ROYALTY_FREE_LIBRARY.map((t) => ({
      id: t.id,
      title: `${t.titleHindi} · ${t.title}`,
      category: t.category,
      bpm: t.bpm,
      source: 'library' as const,
      searchBlob: `${t.id} ${t.title} ${t.titleHindi} ${t.category} ${t.description} ${t.timbre}`.toLowerCase(),
      libraryTrack: t,
    })),
    ...(params.savedMusicTracks || [])
      .filter((s) => Boolean(s.audioDataUrl))
      .map((s) => ({
        id: s.id,
        title: s.title,
        category: s.mood,
        bpm: s.detectedBpm || 72,
        source: 'saved' as const,
        searchBlob: `${s.title} ${s.mood} ${s.moodEstimate || ''} ${s.sourceLabel}`.toLowerCase(),
        savedTrack: s,
      })),
  ];

  // Track whether user gave explicit search tokens and none matched any category or track metadata
  let explicitQueryMatchedAny = rawQueryTokens.length === 0;

  const scored: MusicSearchMatch[] = allLibraryOptions
    .filter((item) => !params.excludeTrackId || item.id !== params.excludeTrackId)
    .map((item) => {
      let score = categoryScores.get(item.category) || 0;
      const reasons: string[] = [];

      if ((categoryScores.get(item.category) || 0) >= 24) {
        reasons.push(`matches ${item.category} mood`);
      }

      // Direct metadata / keyword matching
      let tokenHits = 0;
      for (const tok of rawQueryTokens) {
        if (item.searchBlob.includes(tok)) {
          score += 28;
          tokenHits += 1;
          explicitQueryMatchedAny = true;
        }
      }
      if (tokenHits > 0) {
        reasons.push('matches requested keywords');
      }

      // Timbre & poetry imagery alignment
      if (/rain|barish|monsoon|flute|bansuri|tears|night/.test(combinedText) && item.libraryTrack?.timbre === 'bansuri-pad') {
        score += 12;
      }
      if (/piano|chaand|moon|silent|quiet|whisper|stars/.test(combinedText) && item.libraryTrack?.timbre === 'piano') {
        score += 12;
      }
      if (/lofi|chai|evening|sunset|nostalg|memories/.test(combinedText) && item.libraryTrack?.timbre === 'lofi-keys') {
        score += 14;
      }
      if (/ishq|pyaar|heart|strings|violin|royal/.test(combinedText) && item.libraryTrack?.timbre === 'warm-strings') {
        score += 10;
      }
      if (item.source === 'saved' && item.savedTrack?.isFavorite && score > 0) {
        score += 6;
        reasons.push('favorite track');
      }

      // Check synonym match counts as explicit query hit too
      if (!explicitQueryMatchedAny) {
        for (const syn of QUERY_CATEGORY_SYNONYMS) {
          if (syn.pattern.test(lowQuery) && syn.categories.includes(item.category)) {
            explicitQueryMatchedAny = true;
            break;
          }
        }
      }

      return {
        id: item.id,
        title: item.title,
        category: item.category,
        bpm: item.bpm,
        source: item.source,
        score,
        reason: reasons.length > 0 ? reasons.join(', ') : `${item.category} (${item.bpm} BPM)`,
        libraryTrack: item.libraryTrack,
        savedTrack: item.savedTrack,
      };
    })
    .sort((a, b) => b.score - a.score);

  const targetCategories = Array.from(categoryScores.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([cat]) => cat);

  const fallbackTracks: MusicSearchMatch[] = scored.slice(0, 5).length > 0
    ? scored.slice(0, 5)
    : ROYALTY_FREE_LIBRARY.slice(0, 5).map((t) => ({
        id: t.id,
        title: `${t.titleHindi} · ${t.title}`,
        category: t.category,
        bpm: t.bpm,
        source: 'library',
        score: 10,
        reason: `${t.category} (${t.bpm} BPM)`,
        libraryTrack: t,
      }));

  // If user asked for a very specific unrecognized genre/track/artist and nothing matched at all
  if (rawQueryTokens.length > 0 && !explicitQueryMatchedAny) {
    return {
      matched: false,
      bestMatch: null,
      matches: [],
      fallbackTracks,
      targetCategories,
    };
  }

  const positiveMatches = scored.filter((m) => m.score > 0);
  const top = positiveMatches[0] || null;
  if (!top) {
    return {
      matched: false,
      bestMatch: null,
      matches: [],
      fallbackTracks,
      targetCategories,
    };
  }

  return {
    matched: true,
    bestMatch: top,
    matches: positiveMatches.slice(0, 6),
    fallbackTracks,
    targetCategories,
  };
}

export function buildProjectMusicFromSelection(params: {
  selection: MusicSearchMatch;
  durationSec: number;
  baseMusic?: ReelProject['music'];
  volumeOverride?: number;
  hasVoiceover?: boolean;
}): ReelProject['music'] {
  const { selection, durationSec, baseMusic, volumeOverride, hasVoiceover } = params;
  const bpm = selection.bpm || 70;
  const step = 60 / Math.max(40, bpm);
  const defaultBeatTimes = Array.from(
    { length: Math.max(1, Math.floor(durationSec / step)) },
    (_, i) => Number((0.4 + i * step).toFixed(2))
  );

  const defaultVolume =
    typeof volumeOverride === 'number'
      ? Math.max(0, Math.min(100, volumeOverride))
      : hasVoiceover
        ? 34
        : baseMusic && baseMusic.volume > 0
          ? Math.min(60, Math.max(36, baseMusic.volume))
          : 48;

  if (selection.source === 'saved' && selection.savedTrack) {
    const st = selection.savedTrack;
    return {
      ...(baseMusic || {
        source: 'uploaded',
        title: st.title,
        volume: defaultVolume,
        autoDuckWhenVoicePlays: true,
      }),
      source: 'uploaded',
      trackId: st.id,
      title: st.title,
      category: st.mood,
      uploadedDataUrl: st.audioDataUrl,
      trimStartSec: 0,
      trimEndSec: Number(Math.min(st.durationSec || durationSec, durationSec).toFixed(1)),
      detectedBpm: st.detectedBpm || bpm,
      beatTimes: st.beatTimes && st.beatTimes.length > 0 ? st.beatTimes : defaultBeatTimes,
      moodEstimate: st.moodEstimate || `${st.mood} (${bpm} BPM)`,
      sourceLabel: st.sourceLabel,
      licenseInfo: st.licenseInfo,
      attribution: st.attribution,
      volume: defaultVolume,
      autoDuckWhenVoicePlays: true,
      fadeInSec: baseMusic?.fadeInSec ?? 0.65,
      fadeOutSec: baseMusic?.fadeOutSec ?? 1.2,
      loop: true,
    };
  }

  const lib = selection.libraryTrack || ROYALTY_FREE_LIBRARY.find((t) => t.id === selection.id) || ROYALTY_FREE_LIBRARY[0];
  return {
    ...(baseMusic || {
      source: 'library',
      title: `${lib.titleHindi} · ${lib.title}`,
      volume: defaultVolume,
      autoDuckWhenVoicePlays: true,
    }),
    source: 'library',
    trackId: lib.id,
    title: `${lib.titleHindi} · ${lib.title}`,
    category: lib.category,
    uploadedDataUrl: undefined,
    trimStartSec: 0,
    trimEndSec: durationSec,
    detectedBpm: lib.bpm,
    beatTimes: defaultBeatTimes,
    moodEstimate: `${lib.category} (${lib.bpm} BPM)`,
    sourceLabel: lib.sourceLabel,
    licenseInfo: lib.licenseInfo,
    attribution: lib.attribution,
    volume: defaultVolume,
    autoDuckWhenVoicePlays: true,
    fadeInSec: baseMusic?.fadeInSec ?? 0.65,
    fadeOutSec: baseMusic?.fadeOutSec ?? 1.2,
    loop: true,
  };
}

