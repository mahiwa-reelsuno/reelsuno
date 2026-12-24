import type { LibraryMusicTrack, MusicCategory } from '../types/reel';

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
