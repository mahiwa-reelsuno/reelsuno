import { FFmpeg } from '@ffmpeg/ffmpeg';
import { toBlobURL } from '@ffmpeg/util';
import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import type { ReelProject } from '../types/reel';
import { mixProjectMasterAudio } from './audioMixer';
import {
  ImageBitmapCache,
  getDimensionsForResolution,
  renderReelFrame,
} from './canvasRenderer';

export interface RenderProgressInfo {
  percent: number;
  phase: 'preparing' | 'audio' | 'encoding-frames' | 'muxing' | 'complete';
  detail: string;
}

export interface ExportedMp4Output {
  mp4Blob: Blob;
  fileSizeBytes: number;
  durationSec: number;
  width: number;
  height: number;
  encoderUsed: 'webcodecs-h264-aac' | 'ffmpeg-wasm-mp4';
}

function verifyMp4Header(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 12) return false;
  return bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70;
}

async function probeWebCodecsMp4Support(
  width: number,
  height: number,
  fps: number
): Promise<{ supported: boolean; videoCodec: string }> {
  if (
    typeof window === 'undefined' ||
    typeof VideoEncoder === 'undefined' ||
    typeof AudioEncoder === 'undefined' ||
    typeof VideoFrame === 'undefined' ||
    typeof AudioData === 'undefined'
  ) {
    return { supported: false, videoCodec: '' };
  }

  const candidateCodecs =
    height >= 1920
      ? ['avc1.640028', 'avc1.4d0028', 'avc1.420028']
      : ['avc1.4d001f', 'avc1.42001f', 'avc1.42e01f'];

  let chosenVideoCodec = '';
  for (const codec of candidateCodecs) {
    try {
      const res = await VideoEncoder.isConfigSupported({
        codec,
        width,
        height,
        bitrate: height >= 1920 ? 5_000_000 : 2_800_000,
        framerate: fps,
      });
      if (res.supported) {
        chosenVideoCodec = codec;
        break;
      }
    } catch {
      // Try next profile
    }
  }

  if (!chosenVideoCodec) {
    return { supported: false, videoCodec: '' };
  }

  try {
    const audioRes = await AudioEncoder.isConfigSupported({
      codec: 'mp4a.40.2',
      sampleRate: 44100,
      numberOfChannels: 2,
      bitrate: 128_000,
    });
    if (!audioRes.supported) {
      return { supported: false, videoCodec: '' };
    }
  } catch {
    return { supported: false, videoCodec: '' };
  }

  return { supported: true, videoCodec: chosenVideoCodec };
}

async function encodeWithWebCodecsMp4Muxer(
  project: ReelProject,
  imageCache: ImageBitmapCache,
  audioBuffer: AudioBuffer,
  width: number,
  height: number,
  fps: number,
  videoCodec: string,
  onProgress: (info: RenderProgressInfo) => void,
  signal?: AbortSignal
): Promise<Uint8Array> {
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: { codec: 'avc', width, height },
    audio: { codec: 'aac', numberOfChannels: 2, sampleRate: audioBuffer.sampleRate },
    fastStart: 'in-memory',
  });

  let encoderError: Error | null = null;

  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (err) => {
      encoderError = err instanceof Error ? err : new Error(String(err));
    },
  });

  videoEncoder.configure({
    codec: videoCodec,
    width,
    height,
    bitrate: height >= 1920 ? 5_000_000 : 2_800_000,
    framerate: fps,
  });

  const audioEncoder = new AudioEncoder({
    output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
    error: (err) => {
      encoderError = err instanceof Error ? err : new Error(String(err));
    },
  });

  audioEncoder.configure({
    codec: 'mp4a.40.2',
    sampleRate: audioBuffer.sampleRate,
    numberOfChannels: 2,
    bitrate: 128_000,
  });

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Could not initialize 2D rendering context for MP4 export.');

  const totalFrames = Math.round(project.duration * fps);
  const frameDurationUs = Math.round(1_000_000 / fps);

  for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
    if (signal?.aborted) {
      videoEncoder.close();
      audioEncoder.close();
      throw new Error('Rendering cancelled by user.');
    }
    if (encoderError) throw encoderError;

    renderReelFrame(ctx, project, imageCache, frameIdx / fps, true);

    const videoFrame = new VideoFrame(canvas, {
      timestamp: Math.round(frameIdx * (1_000_000 / fps)),
      duration: frameDurationUs,
    });

    videoEncoder.encode(videoFrame, { keyFrame: frameIdx % (fps * 2) === 0 });
    videoFrame.close();

    while (videoEncoder.encodeQueueSize > 5) {
      await new Promise((r) => setTimeout(r, 4));
    }
    if (frameIdx % 6 === 0) {
      onProgress({
        percent: Math.min(82, Math.round(14 + (frameIdx / totalFrames) * 68)),
        phase: 'encoding-frames',
        detail: `Encoding H.264 video frame ${frameIdx + 1} / ${totalFrames} (${width}x${height})`,
      });
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  onProgress({ percent: 85, phase: 'muxing', detail: 'Encoding AAC stereo audio track...' });

  const ch0 = audioBuffer.getChannelData(0);
  const ch1 = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : ch0;
  const sampleRate = audioBuffer.sampleRate;
  const chunkFrames = 2048;

  for (let offset = 0; offset < audioBuffer.length; offset += chunkFrames) {
    if (signal?.aborted) {
      videoEncoder.close();
      audioEncoder.close();
      throw new Error('Rendering cancelled by user.');
    }
    if (encoderError) throw encoderError;

    const framesInChunk = Math.min(chunkFrames, audioBuffer.length - offset);
    const planarData = new Float32Array(framesInChunk * 2);
    planarData.set(ch0.subarray(offset, offset + framesInChunk), 0);
    planarData.set(ch1.subarray(offset, offset + framesInChunk), framesInChunk);

    const audioData = new AudioData({
      format: 'f32-planar',
      sampleRate,
      numberOfFrames: framesInChunk,
      numberOfChannels: 2,
      timestamp: Math.round((offset / sampleRate) * 1_000_000),
      data: planarData,
    });

    audioEncoder.encode(audioData);
    audioData.close();

    while (audioEncoder.encodeQueueSize > 8) {
      await new Promise((r) => setTimeout(r, 2));
    }
  }

  onProgress({ percent: 94, phase: 'muxing', detail: 'Finalizing MP4 container & fast-start index...' });

  await videoEncoder.flush();
  await audioEncoder.flush();
  videoEncoder.close();
  audioEncoder.close();

  if (encoderError) throw encoderError;
  muxer.finalize();
  return new Uint8Array(target.buffer);
}

let cachedFfmpegInstance: FFmpeg | null = null;

async function getLoadedFfmpeg(onProgress: (info: RenderProgressInfo) => void): Promise<FFmpeg> {
  if (cachedFfmpegInstance && cachedFfmpegInstance.loaded) return cachedFfmpegInstance;

  onProgress({ percent: 14, phase: 'preparing', detail: 'Loading local FFmpeg.wasm MP4 engine...' });
  const ffmpeg = new FFmpeg();
  const baseURL = `${window.location.origin}/ffmpeg`;
  const coreURL = await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript');
  const wasmURL = await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm');

  await ffmpeg.load({ coreURL, wasmURL });
  cachedFfmpegInstance = ffmpeg;
  return ffmpeg;
}

function canvasToJpegBytes(canvas: HTMLCanvasElement, quality = 0.86): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Failed to capture video frame from canvas.'));
          return;
        }
        blob
          .arrayBuffer()
          .then((buf) => resolve(new Uint8Array(buf)))
          .catch(reject);
      },
      'image/jpeg',
      quality
    );
  });
}

async function encodeWithFfmpegWasm(
  project: ReelProject,
  imageCache: ImageBitmapCache,
  wavBytes: Uint8Array,
  width: number,
  height: number,
  fps: number,
  onProgress: (info: RenderProgressInfo) => void,
  signal?: AbortSignal
): Promise<Uint8Array> {
  const ffmpeg = await getLoadedFfmpeg(onProgress);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Could not initialize 2D canvas context for FFmpeg rendering.');

  const totalFrames = Math.round(project.duration * fps);
  const writtenFiles: string[] = [];

  const progressHandler = ({ progress }: { progress: number }) => {
    if (Number.isFinite(progress) && progress >= 0 && progress <= 1) {
      onProgress({
        percent: Math.min(97, Math.round(70 + progress * 27)),
        phase: 'muxing',
        detail: `FFmpeg muxing MP4 video & AAC audio (${Math.round(progress * 100)}%)...`,
      });
    }
  };

  ffmpeg.on('progress', progressHandler);

  try {
    await ffmpeg.writeFile('audio.wav', wavBytes);
    writtenFiles.push('audio.wav');

    for (let i = 0; i < totalFrames; i++) {
      if (signal?.aborted) throw new Error('Rendering cancelled by user.');

      renderReelFrame(ctx, project, imageCache, i / fps, true);
      const jpgBytes = await canvasToJpegBytes(canvas, height >= 1920 ? 0.84 : 0.88);
      const frameName = `frame_${String(i).padStart(5, '0')}.jpg`;
      await ffmpeg.writeFile(frameName, jpgBytes);
      writtenFiles.push(frameName);

      if (i % 4 === 0 || i === totalFrames - 1) {
        onProgress({
          percent: Math.min(68, Math.round(18 + ((i + 1) / totalFrames) * 50)),
          phase: 'encoding-frames',
          detail: `Rendering vertical frame ${i + 1} / ${totalFrames} (${width}x${height})`,
        });
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    onProgress({ percent: 70, phase: 'muxing', detail: 'Encoding MP4 video & AAC audio stream via FFmpeg.wasm...' });

    let exitCode = await ffmpeg.exec([
      '-y', '-framerate', String(fps), '-i', 'frame_%05d.jpg', '-i', 'audio.wav',
      '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '23', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart', 'output.mp4',
    ]);

    if (exitCode !== 0) {
      exitCode = await ffmpeg.exec([
        '-y', '-framerate', String(fps), '-i', 'frame_%05d.jpg', '-i', 'audio.wav',
        '-c:v', 'mpeg4', '-q:v', '4', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart', 'output.mp4',
      ]);
    }

    if (exitCode !== 0) throw new Error(`FFmpeg encoding exited with status ${exitCode}.`);

    writtenFiles.push('output.mp4');
    const data = await ffmpeg.readFile('output.mp4');
    if (!(data instanceof Uint8Array)) throw new Error('FFmpeg output was not returned as binary MP4 bytes.');
    return new Uint8Array(data);
  } finally {
    ffmpeg.off('progress', progressHandler);
    for (const file of writtenFiles) {
      await ffmpeg.deleteFile(file).catch(() => undefined);
    }
  }
}

export async function renderProjectToMp4(
  project: ReelProject,
  options: {
    lowEndOptimization?: boolean;
    onProgress: (info: RenderProgressInfo) => void;
    signal?: AbortSignal;
  }
): Promise<ExportedMp4Output> {
  const { onProgress, signal, lowEndOptimization = false } = options;
  const { width, height } = getDimensionsForResolution(project.resolution);

  onProgress({ percent: 3, phase: 'preparing', detail: 'Loading Devanagari fonts & image slides...' });
  if (typeof document !== 'undefined' && document.fonts) {
    await document.fonts.ready.catch(() => undefined);
  }

  const imageCache = new ImageBitmapCache();
  try {
    await imageCache.preloadProjectSlides(project.slides);
    if (signal?.aborted) throw new Error('Rendering cancelled by user.');

    onProgress({ percent: 9, phase: 'audio', detail: 'Mixing Hindi voiceover & royalty-free background music...' });
    const mixedAudio = await mixProjectMasterAudio(project);
    URL.revokeObjectURL(mixedAudio.wavBlobUrl);

    if (signal?.aborted) throw new Error('Rendering cancelled by user.');

    const webCodecsTargetFps = lowEndOptimization ? 20 : 24;
    const ffmpegTargetFps = lowEndOptimization ? 12 : 15;
    const webCodecsProbe = await probeWebCodecsMp4Support(width, height, webCodecsTargetFps);

    let mp4Bytes: Uint8Array | null = null;
    let encoderUsed: 'webcodecs-h264-aac' | 'ffmpeg-wasm-mp4' = 'webcodecs-h264-aac';

    if (webCodecsProbe.supported) {
      try {
        mp4Bytes = await encodeWithWebCodecsMp4Muxer(
          project, imageCache, mixedAudio.audioBuffer, width, height,
          webCodecsTargetFps, webCodecsProbe.videoCodec, onProgress, signal
        );
        encoderUsed = 'webcodecs-h264-aac';
      } catch (err) {
        if (signal?.aborted) throw err;
        console.warn('WebCodecs path failed, falling back to local FFmpeg.wasm:', err);
        mp4Bytes = null;
      }
    }

    if (!mp4Bytes) {
      mp4Bytes = await encodeWithFfmpegWasm(
        project, imageCache, mixedAudio.wavBytes, width, height, ffmpegTargetFps, onProgress, signal
      );
      encoderUsed = 'ffmpeg-wasm-mp4';
    }

    if (!verifyMp4Header(mp4Bytes)) {
      throw new Error('Rendered file failed ISO-BMFF MP4 header verification.');
    }

    const mp4Blob = new Blob([mp4Bytes.buffer as ArrayBuffer], { type: 'video/mp4' });
    onProgress({ percent: 100, phase: 'complete', detail: 'MP4 video rendered and verified.' });

    return {
      mp4Blob,
      fileSizeBytes: mp4Blob.size,
      durationSec: project.duration,
      width,
      height,
      encoderUsed,
    };
  } finally {
    imageCache.clear();
  }
}
