import type { ReelProject } from '../types/reel';
import {
  ROYALTY_FREE_LIBRARY,
  audioBufferToWavBytes,
  synthesizeLibraryMusicBuffer,
} from './musicEngine';

export async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read media file.'));
    reader.readAsDataURL(blob);
  });
}

export function dataUrlToArrayBuffer(dataUrl: string): ArrayBuffer {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function decodeDataUrlToAudioBuffer(dataUrl: string): Promise<AudioBuffer> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const tempCtx = new AudioCtx();
  try {
    const arrayBuffer = dataUrlToArrayBuffer(dataUrl);
    return await tempCtx.decodeAudioData(arrayBuffer.slice(0));
  } finally {
    await tempCtx.close().catch(() => undefined);
  }
}

export async function measureAudioDurationSec(dataUrl: string): Promise<number> {
  const decoded = await decodeDataUrlToAudioBuffer(dataUrl);
  return Number(decoded.duration.toFixed(2));
}

export interface MixedReelAudioResult {
  audioBuffer: AudioBuffer;
  wavBytes: Uint8Array;
  wavBlobUrl: string;
}

export async function mixProjectMasterAudio(project: ReelProject): Promise<MixedReelAudioResult> {
  const sampleRate = 44100;
  const durationSec = project.duration;
  const totalFrames = Math.ceil(durationSec * sampleRate);
  const offline = new OfflineAudioContext(2, totalFrames, sampleRate);

  let decodedVoice: AudioBuffer | null = null;
  const voiceStartOffset = Math.max(0, Math.min(durationSec - 1, project.voiceover.startOffsetSec ?? 0.35));

  if (project.voiceover.source !== 'none' && project.voiceover.audioDataUrl) {
    try {
      decodedVoice = await decodeDataUrlToAudioBuffer(project.voiceover.audioDataUrl);
    } catch (err) {
      console.warn('Could not decode uploaded voiceover track:', err);
    }
  }

  let decodedMusic: AudioBuffer | null = null;
  if (project.music.source === 'library') {
    const libTrack =
      ROYALTY_FREE_LIBRARY.find((t) => t.id === project.music.trackId) || ROYALTY_FREE_LIBRARY[0];
    if (libTrack) {
      decodedMusic = await synthesizeLibraryMusicBuffer(libTrack, durationSec, sampleRate);
    }
  } else if (project.music.source === 'uploaded' && project.music.uploadedDataUrl) {
    try {
      decodedMusic = await decodeDataUrlToAudioBuffer(project.music.uploadedDataUrl);
    } catch (err) {
      console.warn('Could not decode uploaded background music:', err);
    }
  }

  const voiceSpeed = Math.max(0.75, Math.min(1.3, project.voiceover.speed || 1.0));
  const voiceGainMultiplier = Math.max(0, Math.min(1.5, (project.voiceover.volume ?? 100) / 100));
  const musicBaseGain = Math.max(0, Math.min(1.0, (project.music.volume ?? 48) / 100));

  if (decodedVoice && voiceGainMultiplier > 0) {
    const voiceSource = offline.createBufferSource();
    voiceSource.buffer = decodedVoice;
    voiceSource.playbackRate.setValueAtTime(voiceSpeed, 0);

    const voiceGain = offline.createGain();
    voiceGain.gain.setValueAtTime(voiceGainMultiplier, voiceStartOffset);
    if (voiceStartOffset + decodedVoice.duration / voiceSpeed > durationSec - 0.5) {
      voiceGain.gain.setValueAtTime(voiceGainMultiplier, Math.max(voiceStartOffset, durationSec - 0.6));
      voiceGain.gain.linearRampToValueAtTime(0.0001, durationSec);
    }

    voiceSource.connect(voiceGain);
    voiceGain.connect(offline.destination);
    voiceSource.start(voiceStartOffset);
  }

  if (decodedMusic && musicBaseGain > 0) {
    const musicSource = offline.createBufferSource();
    musicSource.buffer = decodedMusic;

    // Non-destructive trim start/end (never alters user's original uploaded file)
    const trimStart = Math.max(0, Math.min(decodedMusic.duration - 0.5, project.music.trimStartSec ?? 0));
    const rawTrimEnd =
      project.music.trimEndSec && project.music.trimEndSec > trimStart + 0.5
        ? Math.min(decodedMusic.duration, project.music.trimEndSec)
        : decodedMusic.duration;
    const trimmedLen = Math.max(0.5, rawTrimEnd - trimStart);

    const shouldLoop = project.music.loop !== false && trimmedLen < durationSec;
    musicSource.loop = shouldLoop;
    if (shouldLoop) {
      musicSource.loopStart = trimStart;
      musicSource.loopEnd = rawTrimEnd;
    }

    const fadeIn = Math.max(0.1, Math.min(4, project.music.fadeInSec ?? 0.65));
    const fadeOut = Math.max(0.2, Math.min(4.5, project.music.fadeOutSec ?? 1.2));

    const musicGain = offline.createGain();
    musicGain.gain.setValueAtTime(0.0001, 0);
    musicGain.gain.linearRampToValueAtTime(musicBaseGain, Math.min(durationSec * 0.4, fadeIn));

    if (decodedVoice && voiceGainMultiplier > 0 && project.music.autoDuckWhenVoicePlays) {
      const voiceChannel = decodedVoice.getChannelData(0);
      const voiceSr = decodedVoice.sampleRate;
      const windowSec = 0.08;
      const samplesPerWindow = Math.max(1, Math.floor(voiceSr * windowSec));
      const duckedGain = musicBaseGain * 0.28;

      for (let sampleIdx = 0; sampleIdx < voiceChannel.length; sampleIdx += samplesPerWindow) {
        let sumSq = 0;
        const endIdx = Math.min(voiceChannel.length, sampleIdx + samplesPerWindow);
        for (let i = sampleIdx; i < endIdx; i++) {
          sumSq += voiceChannel[i] * voiceChannel[i];
        }
        const rms = Math.sqrt(sumSq / Math.max(1, endIdx - sampleIdx));
        const timelineTime = voiceStartOffset + sampleIdx / voiceSr / voiceSpeed;
        if (timelineTime >= durationSec - fadeOut || timelineTime < fadeIn) continue;

        const isSpeaking = rms > 0.015;
        const target = isSpeaking ? duckedGain : musicBaseGain;
        musicGain.gain.setTargetAtTime(target, timelineTime, isSpeaking ? 0.09 : 0.28);
      }
    }

    musicGain.gain.setTargetAtTime(0.0001, Math.max(fadeIn, durationSec - fadeOut), Math.max(0.15, fadeOut * 0.35));

    musicSource.connect(musicGain);
    musicGain.connect(offline.destination);
    if (shouldLoop) {
      musicSource.start(0, trimStart);
    } else {
      musicSource.start(0, trimStart, Math.min(trimmedLen, durationSec));
    }
  }

  const audioBuffer = await offline.startRendering();
  const wavBytes = audioBufferToWavBytes(audioBuffer);
  const wavBlob = new Blob([wavBytes.buffer as ArrayBuffer], { type: 'audio/wav' });
  const wavBlobUrl = URL.createObjectURL(wavBlob);

  return {
    audioBuffer,
    wavBytes,
    wavBlobUrl,
  };
}
