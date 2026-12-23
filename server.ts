import 'dotenv/config';
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { GoogleGenAI } from '@google/genai';

const execFileAsync = promisify(execFile);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_THEMES = [
  'Love',
  'Sad',
  'Emotional',
  'Attitude',
  'Motivation',
  'Life',
  'Friendship',
  'Romantic',
  'Trending',
] as const;

const ALLOWED_VOICE_STYLES = [
  'Emotional',
  'Romantic',
  'Sad',
  'Motivational',
  'Calm',
  'SoftStory',
  'Attitude',
  'WarmFriendly',
  'Natural',
] as const;

const ALLOWED_MUSIC_STYLES = ['Romantic', 'Sad', 'Emotional', 'Motivational', 'Piano', 'Lo-fi'] as const;
const ALLOWED_DURATIONS = [30, 45, 60] as const;

const ALLOWED_TTS_MODELS = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'] as const;
type AllowedTtsModel = (typeof ALLOWED_TTS_MODELS)[number];

const VERIFIED_GEMINI_VOICES = [
  'Orus',
  'Charon',
  'Fenrir',
  'Puck',
  'Aoede',
  'Zephyr',
  'Kore',
  'Callirrhoe',
] as const;
type VerifiedVoice = (typeof VERIFIED_GEMINI_VOICES)[number];

const MAX_VIDEO_UPLOAD_MB = 80;
const MAX_VIDEO_UPLOAD_BYTES = MAX_VIDEO_UPLOAD_MB * 1024 * 1024;
const MAX_AUDIO_UPLOAD_BYTES = 18 * 1024 * 1024;
const MAX_ANALYSIS_DURATION_SEC = 180;
const RENDER_TTL_MS = 30 * 60 * 1000;

interface ChatGptImportedDraft {
  id: string;
  receivedAt: string;
  source: 'external_webhook' | 'local_schema_test';
  shayariText: string;
  title: string;
  caption: string;
  hashtags: string[];
  imageUrls: string[];
  duration: 30 | 45 | 60;
  voiceStyle: (typeof ALLOWED_VOICE_STYLES)[number];
  voiceGender: 'Male' | 'Female';
  musicStyle: (typeof ALLOWED_MUSIC_STYLES)[number];
}

interface StoredRenderMeta {
  id: string;
  filePath: string;
  filename: string;
  createdAt: number;
  sizeBytes: number;
}

const pendingChatGptDrafts: ChatGptImportedDraft[] = [];
const MAX_PENDING_DRAFTS = 25;

// Temporary directories confined strictly inside os.tmpdir()
const UPLOAD_TMP_DIR = path.join(os.tmpdir(), 'reelsuno-uploads');
const RENDER_TMP_DIR = path.join(os.tmpdir(), 'reelsuno-renders');
const PREVIEW_CACHE_DIR = path.join(os.tmpdir(), 'reelsuno-preview-cache');

for (const dir of [UPLOAD_TMP_DIR, RENDER_TMP_DIR, PREVIEW_CACHE_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

const renderedVideos = new Map<string, StoredRenderMeta>();

function safeRemoveFile(filePath: string | undefined): void {
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {
    // Ignore cleanup errors
  }
}

function purgeExpiredRenders(): void {
  const now = Date.now();
  for (const [id, meta] of renderedVideos.entries()) {
    if (now - meta.createdAt > RENDER_TTL_MS) {
      safeRemoveFile(meta.filePath);
      renderedVideos.delete(id);
    }
  }
}

function isConfinedPath(targetPath: string, baseDir: string): boolean {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(targetPath);
  return resolvedTarget.startsWith(resolvedBase + path.sep);
}

function isRealSecret(val: string | undefined, placeholder?: string): boolean {
  if (!val) return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  if (placeholder && trimmed === placeholder) return false;
  if (trimmed === 'MY_GEMINI_API_KEY' || trimmed === 'YOUR_API_KEY') return false;
  return true;
}

let sharedAi: GoogleGenAI | null = null;
let sharedAudioAi: GoogleGenAI | null = null;
let cachedApiKey = '';

function getGeminiClients(): { ai: GoogleGenAI; audioAi: GoogleGenAI } | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
  if (!isRealSecret(apiKey, 'MY_GEMINI_API_KEY')) {
    return null;
  }
  if (!sharedAi || !sharedAudioAi || cachedApiKey !== apiKey) {
    cachedApiKey = apiKey;
    sharedAi = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });
    sharedAudioAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });
  }
  return { ai: sharedAi, audioAi: sharedAudioAi };
}

function isSafePublicHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '[::1]' ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return false;
    }
    const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4Match) {
      const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
      if (
        a === 10 ||
        a === 127 ||
        a === 0 ||
        (a === 169 && b === 254) ||
        (a === 192 && b === 168) ||
        (a === 172 && b >= 16 && b <= 31)
      ) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

function timingSafeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function sanitizeString(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input.trim().slice(0, maxLen);
}

function isQuotaError(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  const msg = err instanceof Error ? err.message : String(err);
  return status === 429 || /429|RESOURCE_EXHAUSTED|rate limit|quota exceeded/i.test(msg);
}

function formatGeminiError(err: unknown, modelLabel: string, fallbackPrefix: string): { status: number; message: string } {
  const rawMsg = err instanceof Error ? err.message : 'Unexpected upstream error';
  const httpStatus = (err as { status?: number })?.status;

  if (isQuotaError(err)) {
    const alternate =
      modelLabel === 'gemini-3.8-flash-lite-tts'
        ? 'gemini-3.8-flash-tts'
        : modelLabel === 'gemini-3.8-flash-tts'
          ? 'gemini-3.8-flash-lite-tts'
          : '';
    return {
      status: 429,
      message: alternate
        ? `Free-tier quota or rate limit reached for ${modelLabel}. Please wait a minute or switch to ${alternate}.`
        : `Free-tier quota or rate limit reached for ${modelLabel}. Please wait a minute and try again.`,
    };
  }
  if (httpStatus === 400 || /API_KEY_INVALID/i.test(rawMsg)) {
    return {
      status: 400,
      message: `${fallbackPrefix}: Invalid request or API key issue (${rawMsg.slice(0, 180)}).`,
    };
  }
  if (httpStatus === 403 || /PERMISSION_DENIED/i.test(rawMsg)) {
    return {
      status: 403,
      message: `${fallbackPrefix}: Access denied for this API key or model (${modelLabel}).`,
    };
  }
  return {
    status: 502,
    message: `${fallbackPrefix}: ${rawMsg.slice(0, 240)}`,
  };
}

function parseFrameRate(raw: string | undefined): number {
  if (!raw) return 30;
  const parts = raw.split('/');
  if (parts.length === 2) {
    const num = Number(parts[0]);
    const den = Number(parts[1]);
    if (den > 0 && Number.isFinite(num / den)) {
      return Number((num / den).toFixed(2));
    }
  }
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? Number(parsed.toFixed(2)) : 30;
}

interface MediaProbeInfo {
  durationSec: number;
  width: number;
  height: number;
  fps: number;
  hasVideo: boolean;
  hasAudio: boolean;
  videoCodec: string;
  audioCodec: string;
}

async function probeMediaFile(filePath: string): Promise<MediaProbeInfo> {
  const { stdout } = await execFileAsync(
    'ffprobe',
    ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', filePath],
    { timeout: 15000 }
  );

  const parsed = JSON.parse(stdout) as {
    format?: { duration?: string };
    streams?: Array<{
      codec_type?: string;
      codec_name?: string;
      width?: number;
      height?: number;
      r_frame_rate?: string;
      avg_frame_rate?: string;
      duration?: string;
    }>;
  };

  const streams = Array.isArray(parsed.streams) ? parsed.streams : [];
  const videoStream = streams.find((s) => s.codec_type === 'video');
  const audioStream = streams.find((s) => s.codec_type === 'audio');

  const durationRaw =
    Number(parsed.format?.duration) ||
    Number(videoStream?.duration) ||
    Number(audioStream?.duration) ||
    0;

  return {
    durationSec: Number.isFinite(durationRaw) ? Number(durationRaw.toFixed(2)) : 0,
    width: Number(videoStream?.width) || 0,
    height: Number(videoStream?.height) || 0,
    fps: parseFrameRate(videoStream?.avg_frame_rate || videoStream?.r_frame_rate),
    hasVideo: Boolean(videoStream),
    hasAudio: Boolean(audioStream),
    videoCodec: videoStream?.codec_name || '',
    audioCodec: audioStream?.codec_name || '',
  };
}

function buildAtempoChain(speed: number): string[] {
  const filters: string[] = [];
  let remaining = Math.max(0.5, Math.min(2.0, speed));
  while (remaining > 2.0) {
    filters.push('atempo=2.0');
    remaining /= 2.0;
  }
  while (remaining < 0.5) {
    filters.push('atempo=0.5');
    remaining /= 0.5;
  }
  if (Math.abs(remaining - 1) > 0.01) {
    filters.push(`atempo=${remaining.toFixed(4)}`);
  }
  return filters;
}

function sanitizeSafeExtension(originalName: string, allowedExts: string[], fallback: string): string {
  const ext = path.extname(originalName || '').toLowerCase();
  return allowedExts.includes(ext) ? ext : fallback;
}

const uploadStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOAD_TMP_DIR);
  },
  filename: (_req, file, cb) => {
    const allowed =
      file.fieldname === 'video'
        ? ['.mp4', '.mov', '.webm']
        : ['.wav', '.mp3', '.m4a', '.ogg', '.webm'];
    const fallback = file.fieldname === 'video' ? '.mp4' : '.wav';
    const ext = sanitizeSafeExtension(file.originalname, allowed, fallback);
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const uploadMiddleware = multer({
  storage: uploadStorage,
  limits: {
    fileSize: MAX_VIDEO_UPLOAD_BYTES,
    files: 3,
  },
  fileFilter: (_req, file, cb) => {
    const lowerName = (file.originalname || '').toLowerCase();
    if (file.fieldname === 'video') {
      const okMime =
        file.mimetype.startsWith('video/') || file.mimetype === 'application/octet-stream';
      const okExt =
        lowerName.endsWith('.mp4') || lowerName.endsWith('.mov') || lowerName.endsWith('.webm');
      if (!okMime && !okExt) {
        cb(new Error('Only MP4, MOV, and WebM video files are supported.'));
        return;
      }
      cb(null, true);
      return;
    }

    if (file.fieldname === 'voiceAudio' || file.fieldname === 'musicAudio') {
      const okMime =
        file.mimetype.startsWith('audio/') ||
        file.mimetype === 'application/octet-stream' ||
        file.mimetype === 'video/webm';
      const okExt =
        lowerName.endsWith('.wav') ||
        lowerName.endsWith('.mp3') ||
        lowerName.endsWith('.m4a') ||
        lowerName.endsWith('.ogg') ||
        lowerName.endsWith('.webm');
      if (!okMime && !okExt) {
        cb(new Error('Audio files must be WAV, MP3, M4A, OGG, or WebM.'));
        return;
      }
      cb(null, true);
      return;
    }

    cb(new Error(`Unexpected upload field: ${file.fieldname}`));
  },
});

async function startServer(): Promise<void> {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.disable('x-powered-by');
  app.use(express.json({ limit: '16mb' }));

  // Basic security headers safe for iframe preview & HTTPS hosting
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Periodic cleanup of expired temporary renders
  const cleanupTimer = setInterval(purgeExpiredRenders, 5 * 60 * 1000);
  cleanupTimer.unref();

  // Detect system ffmpeg & ffprobe capabilities
  let mp3EncoderAvailable = false;
  let ffmpegVideoAvailable = false;
  let ffprobeAvailable = false;
  try {
    const { stdout } = await execFileAsync('ffmpeg', ['-encoders'], { timeout: 4000 });
    mp3EncoderAvailable = stdout.includes('libmp3lame');
    ffmpegVideoAvailable = stdout.includes('libx264') && stdout.includes('aac');
  } catch {
    mp3EncoderAvailable = false;
    ffmpegVideoAvailable = false;
  }
  try {
    await execFileAsync('ffprobe', ['-version'], { timeout: 4000 });
    ffprobeAvailable = true;
  } catch {
    ffprobeAvailable = false;
  }

  // Verified Gemini 3.8 TTS voice catalog: 7 Male + 7 Female + 3 legacy aliases
  const VOICE_CATALOG: Record<
    string,
    {
      label: string;
      gender: 'Male' | 'Female';
      geminiVoice: VerifiedVoice;
      defaultStyle: (typeof ALLOWED_VOICE_STYLES)[number];
      styleInstruction: string;
      sampleLine: string;
    }
  > = {
    // ── 7 Male Studio Voices ──
    'male-deep': {
      label: 'Deep Male',
      gender: 'Male',
      geminiVoice: 'Orus',
      defaultStyle: 'Romantic',
      styleInstruction:
        'Deep, commanding, warm Indian male baritone with rich resonance and composed pacing',
      sampleLine: 'कुछ ख़ामोशियाँ बहुत कुछ कह जाती हैं, बस सुनने वाला दिल चाहिए।',
    },
    'male-romantic': {
      label: 'Romantic Male',
      gender: 'Male',
      geminiVoice: 'Orus',
      defaultStyle: 'Romantic',
      styleInstruction:
        'Warm, tender, intimate Indian male voice delivering romantic Hindi narration softly with smooth pauses',
      sampleLine: 'तेरी एक मुस्कान में ठहर जाती है शाम मेरी, बिना कहे समझ लेती हैं आँखें बात तेरी।',
    },
    'male-emotional': {
      label: 'Emotional Male',
      gender: 'Male',
      geminiVoice: 'Charon',
      defaultStyle: 'Emotional',
      styleInstruction:
        'Deeply heartfelt, expressive Indian male voice with genuine emotional depth and natural breathing pauses',
      sampleLine: 'चेहरे की हँसी के पीछे कितने सवाल छुपाए हैं, हमने अपने ही आँसुओं से दीप जलाए हैं।',
    },
    'male-sad': {
      label: 'Sad Male',
      gender: 'Male',
      geminiVoice: 'Charon',
      defaultStyle: 'Sad',
      styleInstruction:
        'Melancholic, slow-paced, aching Indian male voice delivering sad Hindi poetry softly with heavy reflective pauses',
      sampleLine: 'खिड़की पर बारिश की बूँदें आज फिर ठहर गईं, पुरानी यादें चुपके से दिल से गुज़र गईं।',
    },
    'male-powerful': {
      label: 'Powerful Male',
      gender: 'Male',
      geminiVoice: 'Fenrir',
      defaultStyle: 'Attitude',
      styleInstruction:
        'Powerful, bold, confident Indian male voice with strong conviction, punchy clarity, and attitude',
      sampleLine: 'भीड़ का हिस्सा बनने के लिए नहीं, अपना रास्ता खुद बनाने के लिए जीता हूँ।',
    },
    'male-storytelling': {
      label: 'Storytelling Male',
      gender: 'Male',
      geminiVoice: 'Fenrir',
      defaultStyle: 'Motivational',
      styleInstruction:
        'Engaging, resonant Indian male storyteller voice with clear Hindi diction and cinematic dramatic pacing',
      sampleLine: 'अँधेरा चाहे जितना गहरा हो, रात ढलती ज़रूर है, मेहनत की चिंगारी से तक़दीर बदलती ज़रूर है।',
    },
    'male-natural': {
      label: 'Natural Male',
      gender: 'Male',
      geminiVoice: 'Puck',
      defaultStyle: 'Natural',
      styleInstruction:
        'Natural, authentic conversational Indian male voice sounding warm, approachable, and effortless',
      sampleLine: 'आज के इस पल को जी लेना ही सबसे बड़ा सुकून है दोस्त।',
    },

    // ── 7 Female Studio Voices ──
    'female-sweet': {
      label: 'Sweet Female',
      gender: 'Female',
      geminiVoice: 'Aoede',
      defaultStyle: 'WarmFriendly',
      styleInstruction:
        'Sweet, melodic, bright young Indian female voice with gentle smiling warmth and crisp clarity',
      sampleLine: 'चाय की प्याली और वो बेफ़िक्र शामें, दिल को आज भी याद आती हैं।',
    },
    'female-romantic': {
      label: 'Romantic Female',
      gender: 'Female',
      geminiVoice: 'Zephyr',
      defaultStyle: 'Romantic',
      styleInstruction:
        'Soft, romantic, tender Indian female voice delivering heartfelt love narration with delicate pauses',
      sampleLine: 'चाँदनी रात में जब तेरा ज़िक्र छेड़ देती है हवा, हर सांस बन जाती है मोहब्बत की दुआ।',
    },
    'female-emotional': {
      label: 'Emotional Female',
      gender: 'Female',
      geminiVoice: 'Kore',
      defaultStyle: 'Emotional',
      styleInstruction:
        'Deeply moving, expressive Indian female voice with authentic emotional resonance and gentle pauses',
      sampleLine: 'कुछ रिश्ते शब्दों से नहीं, खामोश एहसासों से लिखे जाते हैं।',
    },
    'female-sad': {
      label: 'Sad Female',
      gender: 'Female',
      geminiVoice: 'Kore',
      defaultStyle: 'Sad',
      styleInstruction:
        'Gentle, sorrowful, aching Indian female voice delivering emotional sad Hindi lines slowly with soulful pauses',
      sampleLine: 'हमने तो सहेज कर रखा था हर लम्हा अपना, पर वक्त की हवाएँ सारे पन्ने बिखेर गईं।',
    },
    'female-soft': {
      label: 'Soft Female',
      gender: 'Female',
      geminiVoice: 'Zephyr',
      defaultStyle: 'Calm',
      styleInstruction:
        'Peaceful, airy, whisper-soft Indian female narrator voice delivering calming reflections quietly and gracefully',
      sampleLine: 'ख़ामोश रात का भी अपना एक संगीत होता है, जो सिर्फ़ दिल सुन सकता है।',
    },
    'female-storytelling': {
      label: 'Storytelling Female',
      gender: 'Female',
      geminiVoice: 'Callirrhoe',
      defaultStyle: 'SoftStory',
      styleInstruction:
        'Warm, articulate, engaging Indian female storyteller voice guiding viewers naturally through scenes',
      sampleLine: 'हर छोटी कहानी के पीछे एक बड़ा एहसास छुपा होता है, चलिए आज उसे सुनते हैं।',
    },
    'female-natural': {
      label: 'Natural Female',
      gender: 'Female',
      geminiVoice: 'Callirrhoe',
      defaultStyle: 'Natural',
      styleInstruction:
        'Natural conversational Indian female voice sounding clear, warm, friendly, and spontaneous',
      sampleLine: 'चलिए देखते हैं इस वीडियो में क्या ख़ास होने वाला है।',
    },
  };

  // Legacy preset aliases for 100% backward compatibility
  const LEGACY_VOICE_ALIASES: Record<string, string> = {
    'male-deep-romantic': 'male-romantic',
    'male-soft-calm': 'male-natural',
    'female-soft-calm': 'female-soft',
  };

  const emotionModifiers: Record<(typeof ALLOWED_VOICE_STYLES)[number], string> = {
    Emotional: 'heartfelt emotional delivery with soulful pauses after commas and line breaks',
    Romantic: 'deep romantic narration with tender warmth and gentle intimacy',
    Sad: 'sad and emotional delivery, soft and reflective with lingering pauses',
    Motivational: 'confident, inspiring energy with clear resonant emphasis',
    Calm: 'peaceful, unhurried, soothing narration',
    SoftStory: 'soft storytelling cadence guiding the listener warmly through each line',
    Attitude: 'powerful, sharp attitude with bold conviction and steady pacing',
    WarmFriendly: 'warm and friendly conversational tone with welcoming lightness',
    Natural: 'natural conversational delivery with effortless everyday pacing',
  };

  const voicePreviewCache = new Map<
    string,
    { audioBase64: string; mimeType: string; voiceUsed: string; voiceLabel: string }
  >();

  function getCachedPreview(cacheKey: string) {
    const inMem = voicePreviewCache.get(cacheKey);
    if (inMem) return inMem;

    const safeHash = crypto.createHash('sha256').update(cacheKey).digest('hex').slice(0, 24);
    const metaPath = path.join(PREVIEW_CACHE_DIR, `${safeHash}.json`);
    if (fs.existsSync(metaPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as {
          audioBase64: string;
          mimeType: string;
          voiceUsed: string;
          voiceLabel: string;
        };
        if (parsed.audioBase64) {
          voicePreviewCache.set(cacheKey, parsed);
          return parsed;
        }
      } catch {
        // Ignore corrupted cache file
      }
    }
    return null;
  }

  function saveCachedPreview(
    cacheKey: string,
    payload: { audioBase64: string; mimeType: string; voiceUsed: string; voiceLabel: string }
  ): void {
    if (voicePreviewCache.size > 48) {
      const firstKey = voicePreviewCache.keys().next().value;
      if (firstKey) voicePreviewCache.delete(firstKey);
    }
    voicePreviewCache.set(cacheKey, payload);
    try {
      const safeHash = crypto.createHash('sha256').update(cacheKey).digest('hex').slice(0, 24);
      const metaPath = path.join(PREVIEW_CACHE_DIR, `${safeHash}.json`);
      fs.writeFileSync(metaPath, JSON.stringify(payload), 'utf8');
    } catch {
      // Non-fatal cache write error
    }
  }

  async function callWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
    let lastError: unknown;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await fn();
      } catch (err) {
        lastError = err;
        // Never blindly retry quota / 429 rate-limit errors (avoids draining daily free-tier allowance!)
        if (isQuotaError(err)) {
          throw err;
        }
        const msg = err instanceof Error ? err.message : String(err);
        const status = (err as { status?: number })?.status;
        const retryable =
          status === 500 ||
          status === 502 ||
          status === 503 ||
          /503|timeout|network|UNAVAILABLE/i.test(msg);
        if (!retryable || attempt === maxRetries) {
          throw err;
        }
        await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
      }
    }
    throw lastError;
  }

  function isValidWavBuffer(buf: Buffer): boolean {
    return (
      buf.byteLength > 1000 &&
      buf.slice(0, 4).toString('ascii') === 'RIFF' &&
      buf.slice(8, 12).toString('ascii') === 'WAVE'
    );
  }

  function resolveTtsModel(rawModel: unknown): AllowedTtsModel {
    const cleaned = sanitizeString(rawModel, 60);
    if ((ALLOWED_TTS_MODELS as readonly string[]).includes(cleaned)) {
      return cleaned as AllowedTtsModel;
    }
    return 'gemini-3.8-flash-lite-tts';
  }

  function resolveVerifiedVoice(rawVoice: unknown, fallback: VerifiedVoice): VerifiedVoice {
    const cleaned = sanitizeString(rawVoice, 30);
    if ((VERIFIED_GEMINI_VOICES as readonly string[]).includes(cleaned)) {
      return cleaned as VerifiedVoice;
    }
    return fallback;
  }

  // Helper to resolve preset from voiceId OR fallback to gender+style
  function resolveVoicePreset(voiceIdRaw: unknown, genderRaw: unknown, styleRaw: unknown) {
    const rawRequested = sanitizeString(voiceIdRaw, 40);
    const requestedId = LEGACY_VOICE_ALIASES[rawRequested] || rawRequested;

    if (requestedId && VOICE_CATALOG[requestedId]) {
      const entry = VOICE_CATALOG[requestedId];
      const requestedStyle = sanitizeString(styleRaw, 30);
      const style = (ALLOWED_VOICE_STYLES as readonly string[]).includes(requestedStyle)
        ? (requestedStyle as (typeof ALLOWED_VOICE_STYLES)[number])
        : entry.defaultStyle;
      return { id: requestedId, ...entry, style };
    }

    const gender: 'Male' | 'Female' = genderRaw === 'Female' ? 'Female' : 'Male';
    const rawStyle = sanitizeString(styleRaw, 30);
    const style = (ALLOWED_VOICE_STYLES as readonly string[]).includes(rawStyle)
      ? (rawStyle as (typeof ALLOWED_VOICE_STYLES)[number])
      : 'Emotional';

    const fallbackId =
      gender === 'Female'
        ? style === 'Sad'
          ? 'female-sad'
          : style === 'Romantic'
            ? 'female-romantic'
            : style === 'Calm'
              ? 'female-soft'
              : style === 'SoftStory'
                ? 'female-storytelling'
                : style === 'Natural'
                  ? 'female-natural'
                  : 'female-emotional'
        : style === 'Sad'
          ? 'male-sad'
          : style === 'Romantic'
            ? 'male-romantic'
            : style === 'Attitude'
              ? 'male-powerful'
              : style === 'Motivational'
                ? 'male-storytelling'
                : style === 'Natural'
                  ? 'male-natural'
                  : 'male-emotional';

    return { id: fallbackId, ...VOICE_CATALOG[fallbackId], style };
  }

  // Helper to apply safe server-side pitch/speed adjustment when converting WAV -> WAV/MP3 via ffmpeg
  async function transformAudioWithFfmpeg(
    inputWav: Buffer,
    options: { format: 'wav' | 'mp3'; speed?: number; pitch?: number }
  ): Promise<Buffer> {
    const clampedSpeed = Math.max(0.75, Math.min(1.45, Number(options.speed ?? 1)));
    const clampedPitch = Math.max(-4, Math.min(4, Number(options.pitch ?? 0)));
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'reelsuno-audio-'));
    const inPath = path.join(tmpDir, 'input.wav');
    const outPath = path.join(tmpDir, options.format === 'mp3' ? 'output.mp3' : 'output.wav');

    try {
      fs.writeFileSync(inPath, inputWav);
      const filters: string[] = [];

      if (Math.abs(clampedPitch) > 0.05) {
        const pitchRatio = Math.pow(2, clampedPitch / 12);
        const origRate = inputWav.byteLength >= 28 ? inputWav.readUInt32LE(24) || 24000 : 24000;
        const shiftedRate = Math.round(origRate * pitchRatio);
        filters.push(`asetrate=${shiftedRate}`, `aresample=44100`);
        filters.push(...buildAtempoChain(clampedSpeed / pitchRatio));
      } else if (Math.abs(clampedSpeed - 1) > 0.02) {
        filters.push(`aresample=44100`, ...buildAtempoChain(clampedSpeed));
      } else {
        filters.push('aresample=44100');
      }

      const args = [
        '-y',
        '-i',
        inPath,
        '-vn',
        '-af',
        filters.join(','),
        ...(options.format === 'mp3'
          ? ['-codec:a', 'libmp3lame', '-b:a', '192k', '-ar', '44100']
          : ['-codec:a', 'pcm_s16le', '-ar', '24000']),
        outPath,
      ];

      await execFileAsync('ffmpeg', args, { timeout: 25000 });
      return fs.readFileSync(outPath);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }

  // Serve local FFmpeg single-threaded WASM core so browser MP4 fallback works without external CDNs
  const ffmpegEsmDir = path.resolve(__dirname, 'node_modules/@ffmpeg/core/dist/esm');
  const distFfmpegDir = path.resolve(__dirname, 'dist/ffmpeg');
  const activeFfmpegDir = fs.existsSync(distFfmpegDir) ? distFfmpegDir : ffmpegEsmDir;

  if (fs.existsSync(activeFfmpegDir)) {
    app.use(
      '/ffmpeg',
      express.static(activeFfmpegDir, {
        setHeaders(res, filePath) {
          if (filePath.endsWith('.wasm')) {
            res.setHeader('Content-Type', 'application/wasm');
          } else if (filePath.endsWith('.js')) {
            res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
          }
          res.setHeader('Cache-Control', 'public, max-age=86400');
        },
      })
    );
  }

  // Health check for Cloud Run / Render / Hosting rewrites
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'reelsuno-api' });
  });

  // Honest Server Capabilities Status Endpoint (never exposes secrets)
  app.get('/api/status', (_req: Request, res: Response) => {
    const geminiReady = Boolean(getGeminiClients());
    const pexelsReady = isRealSecret(process.env.PEXELS_API_KEY);
    const chatgptSecretConfigured = isRealSecret(process.env.CHATGPT_WEBHOOK_SECRET);

    res.json({
      geminiConfigured: geminiReady,
      ttsConfigured: geminiReady,
      mp3EncoderAvailable,
      ffmpegVideoAvailable,
      ffprobeAvailable,
      maxVideoUploadMb: MAX_VIDEO_UPLOAD_MB,
      ttsModels: [...ALLOWED_TTS_MODELS],
      imageSearchConfigured: pexelsReady,
      chatgptEndpointReady: true,
      chatgptSecretConfigured,
      pendingChatGptCount: pendingChatGptDrafts.length,
    });
  });

  // Original Hindi / Hinglish Shayari Generator (Gemini Interactions API)
  app.post('/api/ai/shayari', async (req: Request, res: Response) => {
    const clients = getGeminiClients();
    if (!clients) {
      res.status(503).json({
        error:
          'AI Shayari service is not configured on the server yet. Please configure GEMINI_API_KEY on the server, or write/edit your Shayari manually.',
      });
      return;
    }

    const rawTheme = sanitizeString(req.body?.theme, 40);
    const theme = (ALLOWED_THEMES as readonly string[]).includes(rawTheme) ? rawTheme : 'Emotional';
    const rawLineCount = Number(req.body?.lineCount);
    const lineCount: 2 | 4 | 8 = rawLineCount === 2 || rawLineCount === 8 ? rawLineCount : 4;
    const scriptPreference =
      req.body?.script === 'hinglish'
        ? 'Hinglish (Roman Hindi script only, natural poetic Hindi emotion)'
        : req.body?.script === 'both'
          ? 'Hindi Devanagari paired with Hinglish lines'
          : 'Pure Hindi Devanagari script (शुद्ध हिंदी देवनागरी लिपि)';
    const customTopic = sanitizeString(req.body?.topic, 180);

    try {
      const prompt = [
        `Create a 100% original, deeply expressive ${theme} Shayari designed for a vertical Instagram Reel.`,
        `Exact length: EXACTLY ${lineCount} poetic lines (separated by newline characters \\n).`,
        `Language & Script: ${scriptPreference}.`,
        customTopic ? `Custom topic / mood hint: ${customTopic}.` : '',
        'STRICT RULES:',
        '- Compose completely original poetry. NEVER copy or quote copyrighted movie lyrics, famous poets, or existing published Shayari.',
        `- Output EXACTLY ${lineCount} lines separated by \\n. Keep each line 4 to 10 words so it reads cleanly on a 9:16 vertical screen.`,
        '- Include natural poetic punctuation (commas, purna viram ।) so TTS voiceover pauses naturally.',
        '- Provide an evocative short title, an engaging Instagram Reel caption, 6 relevant hashtags (with #), and 5 SEO keywords.',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await callWithRetry(() =>
        clients.ai.interactions.create({
          model: 'gemini-helium',
          input: prompt,
          system_instruction:
            'You are an accomplished contemporary Hindi and Hinglish Shayari writer for vertical video creators. Always return completely original, heartfelt, non-copyrighted poetry with exact requested line count in valid JSON.',
          generation_config: {
            thinking_level: 'low',
          },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                shayariText: {
                  type: 'string',
                  description: `EXACTLY ${lineCount} lines of original Shayari separated by newline characters.`,
                },
                title: {
                  type: 'string',
                  description: 'Short poetic title for the reel project.',
                },
                caption: {
                  type: 'string',
                  description: 'Engaging social media reel caption in Hindi/Hinglish.',
                },
                hashtags: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'List of 5 to 8 relevant hashtags starting with #.',
                },
                keywords: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'List of 4 to 6 relevant keywords.',
                },
              },
              required: ['shayariText', 'title', 'caption', 'hashtags', 'keywords'],
            },
          },
        })
      );

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.status(502).json({
          error: 'AI model returned an empty response. Please try generating again.',
        });
        return;
      }

      const parsed = JSON.parse(rawJson) as {
        shayariText?: string;
        title?: string;
        caption?: string;
        hashtags?: string[];
        keywords?: string[];
      };

      res.json({
        shayariText: sanitizeString(parsed.shayariText, 3000).replace(/\\n/g, '\n'),
        title: sanitizeString(parsed.title, 140),
        caption: sanitizeString(parsed.caption, 600),
        lineCount,
        hashtags: Array.isArray(parsed.hashtags)
          ? parsed.hashtags.map((h) => sanitizeString(h, 40)).filter(Boolean).slice(0, 10)
          : [],
        keywords: Array.isArray(parsed.keywords)
          ? parsed.keywords.map((k) => sanitizeString(k, 40)).filter(Boolean).slice(0, 10)
          : [],
      });
    } catch (err: unknown) {
      const formatted = formatGeminiError(err, 'gemini-helium', 'Unable to generate Shayari');
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Hindi / Hinglish / English AI Voice Studio TTS Endpoint
  // Preserves exact user text as spoken script; supports 7 Male + 7 Female + Custom Voice Design persona prompt
  app.post('/api/ai/voiceover', async (req: Request, res: Response) => {
    const clients = getGeminiClients();
    if (!clients) {
      res.status(503).json({
        error:
          'AI Voiceover requires GEMINI_API_KEY configured on the server. You can upload an MP3/WAV recording or record directly with your microphone.',
      });
      return;
    }

    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 2800) : '';
    if (!rawText) {
      res.status(400).json({ error: 'Please enter your script or Shayari text before generating voiceover.' });
      return;
    }

    const preset = resolveVoicePreset(req.body?.voiceId, req.body?.gender, req.body?.style);
    const customVoicePrompt = sanitizeString(req.body?.customVoicePrompt, 420);
    const hasCustomVoice = customVoicePrompt.length > 0;
    const selectedVoice: VerifiedVoice = hasCustomVoice
      ? resolveVerifiedVoice(req.body?.baseGeminiVoice, preset.geminiVoice)
      : preset.geminiVoice;

    const requestedModel = resolveTtsModel(req.body?.model);
    const languageCode: 'hi-IN' | 'en-IN' = req.body?.languageHint === 'en-IN' ? 'en-IN' : 'hi-IN';

    const speed = Math.max(0.75, Math.min(1.4, Number(req.body?.speed ?? 1)));
    const pitch = Math.max(-4, Math.min(4, Number(req.body?.pitch ?? 0)));
    const paceHint =
      speed < 0.9
        ? 'Speak slowly with generous natural pauses.'
        : speed > 1.12
          ? 'Speak briskly yet clearly and expressively.'
          : 'Maintain natural balanced pacing.';

    const baseStyleText = hasCustomVoice
      ? `Voice persona: ${customVoicePrompt}. ${emotionModifiers[preset.style]}. ${paceHint}`
      : `${preset.styleInstruction}. Style: ${emotionModifiers[preset.style]}. ${paceHint}`;

    const fullStyle =
      languageCode === 'en-IN'
        ? `${baseStyleText} Use natural Indian English pronunciation.`
        : `${baseStyleText} Use natural Indian Hindi pronunciation.`;

    try {
      const interaction = await callWithRetry(() =>
        clients.audioAi.interactions.create({
          model: requestedModel,
          input: [
            {
              type: 'text',
              // Keep exact user script verbatim (no silent rewriting or added words)
              text: rawText,
              annotations: [
                {
                  type: 'speech_metadata',
                  style: fullStyle,
                },
              ],
            },
          ],
          response_format: { type: 'audio' },
          generation_config: {
            speech_config: [
              {
                language: languageCode,
                voice: selectedVoice,
              },
            ],
          },
          store: false,
        })
      );

      const audioData = interaction.output_audio?.data;
      if (!audioData) {
        res.status(502).json({
          error:
            'The TTS service did not return an audio track. Please retry or try the alternate TTS model.',
        });
        return;
      }

      let wavBuffer: Buffer = Buffer.from(audioData, 'base64');
      if (!isValidWavBuffer(wavBuffer)) {
        res.status(502).json({
          error: 'Generated audio failed WAV validation. Please retry generating the voiceover.',
        });
        return;
      }

      // Apply server-side pitch shift when requested and ffmpeg is available
      if (mp3EncoderAvailable && Math.abs(pitch) > 0.05) {
        try {
          wavBuffer = await transformAudioWithFfmpeg(wavBuffer, {
            format: 'wav',
            speed: 1,
            pitch,
          });
        } catch {
          // Keep original unmodified WAV if pitch filter fails
        }
      }

      const byteRate = wavBuffer.byteLength >= 32 ? wavBuffer.readUInt32LE(28) || 48000 : 48000;
      const approxDurationSec = Number(Math.max(0.5, (wavBuffer.byteLength - 44) / byteRate).toFixed(2));

      res.json({
        audioBase64: wavBuffer.toString('base64'),
        mimeType: 'audio/wav',
        modelUsed: requestedModel,
        voiceId: hasCustomVoice ? 'custom-design' : preset.id,
        voiceLabel: hasCustomVoice ? `Custom Persona (${selectedVoice})` : preset.label,
        voiceUsed: selectedVoice,
        gender: hasCustomVoice
          ? req.body?.gender === 'Female'
            ? 'Female'
            : 'Male'
          : preset.gender,
        style: preset.style,
        durationSec: approxDurationSec,
        pitchApplied: mp3EncoderAvailable ? pitch : 0,
      });
    } catch (err: unknown) {
      const formatted = formatGeminiError(err, requestedModel, 'AI TTS generation failed');
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Real AI Voice Preview Endpoint (disk + memory cached to preserve free-tier quota!)
  app.post('/api/ai/voice-preview', async (req: Request, res: Response) => {
    const clients = getGeminiClients();
    if (!clients) {
      res.status(503).json({
        error: 'Voice preview requires GEMINI_API_KEY configured on the server.',
      });
      return;
    }

    const preset = resolveVoicePreset(req.body?.voiceId, req.body?.gender, req.body?.style);
    const customVoicePrompt = sanitizeString(req.body?.customVoicePrompt, 320);
    const hasCustomVoice = customVoicePrompt.length > 0;
    const selectedVoice: VerifiedVoice = hasCustomVoice
      ? resolveVerifiedVoice(req.body?.baseGeminiVoice, preset.geminiVoice)
      : preset.geminiVoice;
    const requestedModel = resolveTtsModel(req.body?.model);

    const cacheKey = hasCustomVoice
      ? `custom:${requestedModel}:${selectedVoice}:${crypto.createHash('md5').update(customVoicePrompt).digest('hex').slice(0, 12)}`
      : `${requestedModel}:${preset.id}:${preset.style}`;

    const cached = getCachedPreview(cacheKey);
    if (cached) {
      res.json({ ...cached, voiceId: hasCustomVoice ? 'custom-design' : preset.id, cached: true });
      return;
    }

    const previewLine = hasCustomVoice
      ? 'नमस्ते, यह आपकी कस्टम डिज़ाइन की गई आवाज़ का सैंपल है।'
      : preset.sampleLine;

    const styleInstruction = hasCustomVoice
      ? `Voice persona: ${customVoicePrompt}. Use natural Indian Hindi pronunciation.`
      : `${preset.styleInstruction}. Style: ${emotionModifiers[preset.style]}. Use natural Indian Hindi pronunciation.`;

    try {
      const interaction = await callWithRetry(() =>
        clients.audioAi.interactions.create({
          model: requestedModel,
          input: [
            {
              type: 'text',
              text: previewLine,
              annotations: [
                {
                  type: 'speech_metadata',
                  style: styleInstruction,
                },
              ],
            },
          ],
          response_format: { type: 'audio' },
          generation_config: {
            speech_config: [
              {
                language: 'hi-IN',
                voice: selectedVoice,
              },
            ],
          },
          store: false,
        })
      );

      const audioData = interaction.output_audio?.data;
      if (!audioData) {
        res.status(502).json({ error: 'Voice preview returned empty audio.' });
        return;
      }

      const wavBuffer = Buffer.from(audioData, 'base64');
      if (!isValidWavBuffer(wavBuffer)) {
        res.status(502).json({ error: 'Voice preview returned invalid audio bytes.' });
        return;
      }

      const payload = {
        audioBase64: wavBuffer.toString('base64'),
        mimeType: 'audio/wav',
        voiceUsed: selectedVoice,
        voiceLabel: hasCustomVoice ? `Custom Persona (${selectedVoice})` : preset.label,
      };
      saveCachedPreview(cacheKey, payload);

      res.json({ ...payload, voiceId: hasCustomVoice ? 'custom-design' : preset.id, cached: false });
    } catch (err: unknown) {
      const formatted = formatGeminiError(err, requestedModel, 'Voice preview failed');
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Real Server-Side WAV -> MP3 (libmp3lame 192kbps) Conversion Endpoint
  app.post('/api/audio/convert-mp3', async (req: Request, res: Response) => {
    if (!mp3EncoderAvailable) {
      res.status(503).json({
        error: 'MP3 encoder (ffmpeg/libmp3lame) is not available on this server. Download lossless WAV instead.',
      });
      return;
    }

    const rawBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
    const cleanedBase64 = rawBase64.includes(',') ? rawBase64.split(',')[1] || '' : rawBase64;
    if (!cleanedBase64) {
      res.status(400).json({ error: 'Audio data is required for MP3 conversion.' });
      return;
    }

    const inputBuffer = Buffer.from(cleanedBase64, 'base64');
    if (inputBuffer.byteLength < 256 || inputBuffer.byteLength > MAX_AUDIO_UPLOAD_BYTES) {
      res.status(400).json({ error: 'Audio file size must be between 256 bytes and 18 MB.' });
      return;
    }

    try {
      const mp3Buffer = await transformAudioWithFfmpeg(inputBuffer, {
        format: 'mp3',
        speed: Number(req.body?.speed ?? 1),
        pitch: 0,
      });

      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Content-Length', String(mp3Buffer.byteLength));
      res.send(mp3Buffer);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'ffmpeg conversion failed';
      res.status(502).json({ error: `Could not convert audio to MP3: ${message}` });
    }
  });

  // Multimodal Video Analysis Endpoint (ffprobe inspection + compact proxy + Gemini analysis)
  app.post(
    '/api/video/analyze',
    uploadMiddleware.single('video'),
    async (req: Request, res: Response) => {
      const uploadedFile = req.file;
      if (!uploadedFile) {
        res.status(400).json({ error: 'Please upload an MP4, MOV, or WebM video file to analyze.' });
        return;
      }

      const clients = getGeminiClients();
      if (!clients) {
        safeRemoveFile(uploadedFile.path);
        res.status(503).json({
          error:
            'Video analysis requires GEMINI_API_KEY configured on the server. You can still enter your narration script manually and replace the video audio.',
        });
        return;
      }

      if (!ffprobeAvailable) {
        safeRemoveFile(uploadedFile.path);
        res.status(503).json({ error: 'ffprobe is unavailable on this server for video inspection.' });
        return;
      }

      let proxyPath: string | undefined;
      try {
        const probe = await probeMediaFile(uploadedFile.path);
        if (!probe.hasVideo || probe.durationSec <= 0.2) {
          res.status(400).json({ error: 'Uploaded file does not appear to contain a valid video track.' });
          return;
        }
        if (probe.durationSec > MAX_ANALYSIS_DURATION_SEC) {
          res.status(400).json({
            error: `Video is ${probe.durationSec}s long. For reliable multimodal analysis, please trim clips under ${MAX_ANALYSIS_DURATION_SEC}s (3 minutes).`,
          });
          return;
        }

        // Compress into a lightweight proxy MP4 (360px wide, 1 fps, muted) so Gemini inline upload stays tiny & fast
        let analyzeFilePath = uploadedFile.path;
        if (uploadedFile.size > 4.5 * 1024 * 1024 || probe.durationSec > 18) {
          proxyPath = path.join(UPLOAD_TMP_DIR, `proxy-${crypto.randomUUID()}.mp4`);
          await execFileAsync(
            'ffmpeg',
            [
              '-y',
              '-i',
              uploadedFile.path,
              '-vf',
              'scale=360:-2:force_original_aspect_ratio=decrease,fps=1',
              '-an',
              '-c:v',
              'libx264',
              '-preset',
              'ultrafast',
              '-crf',
              '32',
              '-pix_fmt',
              'yuv420p',
              proxyPath,
            ],
            { timeout: 60000 }
          );
          if (fs.existsSync(proxyPath) && fs.statSync(proxyPath).size > 1000) {
            analyzeFilePath = proxyPath;
          }
        }

        const proxySize = fs.statSync(analyzeFilePath).size;
        if (proxySize > 14 * 1024 * 1024) {
          res.status(413).json({
            error: 'Compressed video proxy is still too large for inline analysis. Please upload a shorter clip.',
          });
          return;
        }

        const videoBase64 = fs.readFileSync(analyzeFilePath).toString('base64');
        const userHint = sanitizeString(req.body?.userHint, 200);

        const prompt = [
          `Analyze this ${probe.durationSec.toFixed(1)}-second video carefully.`,
          userHint ? `Creator context hint: ${userHint}.` : '',
          'Return a strictly grounded JSON summary:',
          '- summary: Clear 2-sentence summary of what visibly happens.',
          '- contentType: Choose one of romantic, sad, funny, educational, product-review, storytelling, lifestyle, other.',
          '- visualMood: Concise visual atmosphere/lighting/emotion.',
          '- subjectsAndActions: Main visible subjects and actions only.',
          `- scenes: 2 to 6 chronological scene markers spanning 0 to ${probe.durationSec.toFixed(1)} seconds with startSec, endSec, label, and description.`,
          '- recommendedVoiceGender: Male or Female.',
          '- recommendedStyle: One of Emotional, Romantic, Sad, Motivational, Calm, SoftStory, Attitude, WarmFriendly, Natural.',
          '- safetyNote: Brief reminder if anything is unclear or off-screen.',
          'STRICT RULE: Never invent product specifications, prices, brand names, or factual claims not clearly visible.',
        ]
          .filter(Boolean)
          .join('\n');

        const interaction = await callWithRetry(() =>
          clients.ai.interactions.create({
            model: 'gemini-helium',
            input: [
              {
                type: 'video',
                mime_type: analyzeFilePath === proxyPath ? 'video/mp4' : uploadedFile.mimetype || 'video/mp4',
                data: videoBase64,
              },
              {
                type: 'text',
                text: prompt,
              },
            ],
            system_instruction:
              'You are a grounded video analyst for ReelSuno, a Hindi/Hinglish narration studio. Describe only what is visibly happening in the frames and return valid JSON.',
            generation_config: { thinking_level: 'low' },
            store: false,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  summary: { type: 'string' },
                  contentType: { type: 'string' },
                  visualMood: { type: 'string' },
                  subjectsAndActions: { type: 'string' },
                  scenes: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        startSec: { type: 'number' },
                        endSec: { type: 'number' },
                        label: { type: 'string' },
                        description: { type: 'string' },
                      },
                      required: ['startSec', 'endSec', 'label', 'description'],
                    },
                  },
                  recommendedVoiceGender: { type: 'string' },
                  recommendedStyle: { type: 'string' },
                  safetyNote: { type: 'string' },
                },
                required: [
                  'summary',
                  'contentType',
                  'visualMood',
                  'subjectsAndActions',
                  'scenes',
                  'recommendedVoiceGender',
                  'recommendedStyle',
                  'safetyNote',
                ],
              },
            },
          })
        );

        const rawJson = interaction.output_text?.trim();
        if (!rawJson) {
          res.status(502).json({ error: 'Video analysis model returned an empty response.' });
          return;
        }

        const parsed = JSON.parse(rawJson) as Record<string, unknown>;
        const allowedContentTypes = [
          'romantic',
          'sad',
          'funny',
          'educational',
          'product-review',
          'storytelling',
          'lifestyle',
          'other',
        ];
        const ctRaw = sanitizeString(parsed.contentType, 30).toLowerCase();
        const contentType = allowedContentTypes.includes(ctRaw) ? ctRaw : 'other';
        const recGender = parsed.recommendedVoiceGender === 'Female' ? 'Female' : 'Male';
        const recStyleRaw = sanitizeString(parsed.recommendedStyle, 30);
        const recommendedStyle = (ALLOWED_VOICE_STYLES as readonly string[]).includes(recStyleRaw)
          ? recStyleRaw
          : 'Natural';

        const rawScenes = Array.isArray(parsed.scenes) ? parsed.scenes : [];
        const scenes = rawScenes.slice(0, 12).map((s, idx) => {
          const obj = (s || {}) as Record<string, unknown>;
          const startSec = Math.max(0, Math.min(probe.durationSec, Number(obj.startSec) || 0));
          const endSec = Math.max(
            startSec + 0.5,
            Math.min(probe.durationSec, Number(obj.endSec) || probe.durationSec)
          );
          return {
            startSec: Number(startSec.toFixed(1)),
            endSec: Number(endSec.toFixed(1)),
            label: sanitizeString(obj.label, 60) || `Scene ${idx + 1}`,
            description: sanitizeString(obj.description, 260),
          };
        });

        res.json({
          summary: sanitizeString(parsed.summary, 600),
          contentType,
          visualMood: sanitizeString(parsed.visualMood, 220),
          subjectsAndActions: sanitizeString(parsed.subjectsAndActions, 400),
          scenes,
          recommendedVoiceGender: recGender,
          recommendedStyle,
          safetyNote: sanitizeString(parsed.safetyNote, 260),
          durationSec: probe.durationSec,
          width: probe.width,
          height: probe.height,
          fps: probe.fps,
          hasAudio: probe.hasAudio,
          audioCodec: probe.audioCodec,
          videoCodec: probe.videoCodec,
          fileSizeBytes: uploadedFile.size,
        });
      } catch (err: unknown) {
        const formatted = formatGeminiError(err, 'gemini-helium', 'Video analysis failed');
        res.status(formatted.status).json({ error: formatted.message });
      } finally {
        safeRemoveFile(proxyPath);
        safeRemoveFile(uploadedFile.path);
      }
    }
  );

  // Automatic Grounded Video Narration Script Generator
  // Strictly preserves user's own text when userDraftOverride is provided
  app.post('/api/video/generate-script', async (req: Request, res: Response) => {
    const userDraftOverride =
      typeof req.body?.userDraftOverride === 'string' ? req.body.userDraftOverride.trim() : '';
    if (userDraftOverride) {
      res.json({
        scriptText: userDraftOverride.slice(0, 2800),
        preservedUserText: true,
        estimatedSeconds: Number(
          Math.max(1, userDraftOverride.split(/\s+/).filter(Boolean).length / 2.2).toFixed(1)
        ),
        wordCount: userDraftOverride.split(/\s+/).filter(Boolean).length,
      });
      return;
    }

    const clients = getGeminiClients();
    if (!clients) {
      res.status(503).json({
        error:
          'Script generation requires GEMINI_API_KEY configured on the server. Write or paste your own narration script instead.',
      });
      return;
    }

    const targetDurationSec = Math.max(3, Math.min(180, Number(req.body?.targetDurationSec) || 15));
    const languageRaw = sanitizeString(req.body?.language, 20).toLowerCase();
    const language: 'hindi' | 'hinglish' | 'english' =
      languageRaw === 'hinglish'
        ? 'hinglish'
        : languageRaw === 'english'
          ? 'english'
          : 'hindi';
    const userStyle = sanitizeString(req.body?.style, 40) || 'Natural';
    const customTopic = sanitizeString(req.body?.customTopic, 240);

    const analysis = (req.body?.analysis || {}) as {
      summary?: string;
      visualMood?: string;
      contentType?: string;
      subjectsAndActions?: string;
      scenes?: Array<{ startSec?: number; endSec?: number; label?: string; description?: string }>;
    };

    const summary = sanitizeString(analysis.summary, 600);
    const mood = sanitizeString(analysis.visualMood, 220);
    const contentType = sanitizeString(analysis.contentType, 40) || 'lifestyle';
    const subjects = sanitizeString(analysis.subjectsAndActions, 400);
    const sceneText = Array.isArray(analysis.scenes)
      ? analysis.scenes
          .slice(0, 8)
          .map(
            (s) =>
              `[${Number(s.startSec || 0).toFixed(1)}s-${Number(s.endSec || 0).toFixed(1)}s] ${sanitizeString(s.label, 50)}: ${sanitizeString(s.description, 160)}`
          )
          .join('\n')
      : '';

    const targetWords = Math.max(6, Math.min(260, Math.round(targetDurationSec * 1.95)));
    const langInstruction =
      language === 'hinglish'
        ? 'Natural Hinglish (Roman Hindi script only, crisp and expressive).'
        : language === 'english'
          ? 'Natural Indian English, expressive and concise.'
          : 'Pure Hindi Devanagari script (शुद्ध और स्वाभाविक हिंदी देवनागरी लिपि).';

    try {
      const prompt = [
        `Write an expressive voiceover narration script strictly matching this ${targetDurationSec.toFixed(1)}-second video.`,
        `Target length: approximately ${targetWords} words (DO NOT exceed ${Math.round(targetWords * 1.15)} words so narration fits naturally inside ${targetDurationSec.toFixed(1)}s without rushed speaking).`,
        `Language: ${langInstruction}`,
        `Tone / Style: ${userStyle} (content type: ${contentType}).`,
        summary ? `Video summary: ${summary}` : '',
        mood ? `Visual mood: ${mood}` : '',
        subjects ? `Subjects & actions: ${subjects}` : '',
        sceneText ? `Scene breakdown:\n${sceneText}` : '',
        customTopic ? `Creator topic / emphasis: ${customTopic}` : '',
        'STRICT RULES:',
        '- Match ONLY what is described in the visual analysis above.',
        '- NEVER invent product specs, prices, measurements, brand promises, or factual claims.',
        '- Write natural spoken lines with punctuation (commas, purna viram ।) for breathing pauses.',
        '- Do NOT include timestamps, stage directions, speaker tags, or emojis inside scriptText.',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await callWithRetry(() =>
        clients.ai.interactions.create({
          model: 'gemini-helium',
          input: prompt,
          system_instruction:
            'You are a grounded Hindi/Hinglish/English video narration scriptwriter. Output valid JSON containing only the clean spoken scriptText and optional short hookTitle.',
          generation_config: { thinking_level: 'low' },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                scriptText: { type: 'string' },
                hookTitle: { type: 'string' },
              },
              required: ['scriptText'],
            },
          },
        })
      );

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.status(502).json({ error: 'Script generation returned an empty response.' });
        return;
      }

      const parsed = JSON.parse(rawJson) as { scriptText?: string; hookTitle?: string };
      const cleanedScript = sanitizeString(parsed.scriptText, 2800).replace(/\\n/g, '\n');
      const wordCount = cleanedScript.split(/\s+/).filter(Boolean).length;

      res.json({
        scriptText: cleanedScript,
        hookTitle: sanitizeString(parsed.hookTitle, 120),
        preservedUserText: false,
        wordCount,
        estimatedSeconds: Number(Math.max(1, wordCount / 2.2).toFixed(1)),
      });
    } catch (err: unknown) {
      const formatted = formatGeminiError(err, 'gemini-helium', 'Script generation failed');
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Real FFmpeg Video Audio Replacement & Final MP4 Render Endpoint
  app.post(
    '/api/video/voiceover-render',
    uploadMiddleware.fields([
      { name: 'video', maxCount: 1 },
      { name: 'voiceAudio', maxCount: 1 },
      { name: 'musicAudio', maxCount: 1 },
    ]),
    async (req: Request, res: Response) => {
      const filesMap = req.files as Record<string, Express.Multer.File[]> | undefined;
      const videoFile = filesMap?.video?.[0];
      const voiceFile = filesMap?.voiceAudio?.[0];
      const musicFile = filesMap?.musicAudio?.[0];

      const cleanupInputs = () => {
        safeRemoveFile(videoFile?.path);
        safeRemoveFile(voiceFile?.path);
        safeRemoveFile(musicFile?.path);
      };

      if (!videoFile) {
        cleanupInputs();
        res.status(400).json({ error: 'A video file (MP4, MOV, or WebM) is required to render.' });
        return;
      }
      if (!voiceFile) {
        cleanupInputs();
        res.status(400).json({ error: 'Generate or attach an AI voiceover audio track before rendering.' });
        return;
      }
      if (!ffmpegVideoAvailable || !ffprobeAvailable) {
        cleanupInputs();
        res.status(503).json({
          error: 'Server FFmpeg with H.264/AAC encoding is unavailable for video rendering.',
        });
        return;
      }

      purgeExpiredRenders();

      const renderId = crypto.randomUUID();
      const outputPath = path.join(RENDER_TMP_DIR, `${renderId}.mp4`);

      try {
        const videoProbe = await probeMediaFile(videoFile.path);
        const voiceProbe = await probeMediaFile(voiceFile.path);

        if (!videoProbe.hasVideo || videoProbe.durationSec <= 0.2) {
          res.status(400).json({ error: 'Uploaded video file does not contain a valid video track.' });
          return;
        }
        if (videoProbe.durationSec > 300) {
          res.status(400).json({ error: 'Video exceeds the 5-minute server rendering limit.' });
          return;
        }
        if (!voiceProbe.hasAudio || voiceProbe.durationSec <= 0.1) {
          res.status(400).json({ error: 'Attached voiceover file does not contain valid audio.' });
          return;
        }

        const removeOriginalAudio = String(req.body?.removeOriginalAudio ?? 'true') !== 'false';
        const musicEnabled = String(req.body?.musicEnabled ?? 'false') === 'true' && Boolean(musicFile);
        const voiceVolume = Math.max(0, Math.min(200, Number(req.body?.voiceVolume ?? 100))) / 100;
        const musicVolume = Math.max(0, Math.min(100, Number(req.body?.musicVolume ?? 25))) / 100;
        const fadeInSec = Math.max(0, Math.min(3, Number(req.body?.fadeInSec ?? 0.25)));
        const fadeOutSec = Math.max(0, Math.min(3, Number(req.body?.fadeOutSec ?? 0.5)));
        const voiceStartSec = Math.max(
          0,
          Math.min(Math.max(0, videoProbe.durationSec - 0.5), Number(req.body?.voiceStartSec ?? 0))
        );
        const requestedSpeed = Math.max(0.75, Math.min(1.45, Number(req.body?.voiceSpeed ?? 1)));
        const autoFitSpeed = String(req.body?.autoFitSpeed ?? 'true') !== 'false';

        const availableSec = Math.max(0.5, videoProbe.durationSec - voiceStartSec);
        const baseEffectiveVoiceSec = voiceProbe.durationSec / requestedSpeed;
        let appliedSpeed = requestedSpeed;

        if (baseEffectiveVoiceSec > availableSec + 0.15) {
          if (autoFitSpeed) {
            const neededSpeed = voiceProbe.durationSec / availableSec;
            if (neededSpeed > 1.45) {
              res.status(422).json({
                error: `Narration (${voiceProbe.durationSec.toFixed(1)}s) is too long for the remaining ${availableSec.toFixed(1)}s of video even at 1.45x speed. Shorten the script or move the voice start time earlier so no words get cut off.`,
                narrationTooLong: true,
                voiceDurationSec: voiceProbe.durationSec,
                availableDurationSec: Number(availableSec.toFixed(2)),
                requiredSpeed: Number(neededSpeed.toFixed(2)),
              });
              return;
            }
            appliedSpeed = Number(Math.min(1.45, neededSpeed).toFixed(3));
          } else {
            res.status(422).json({
              error: `Narration (${baseEffectiveVoiceSec.toFixed(1)}s at ${requestedSpeed.toFixed(2)}x) exceeds available video duration (${availableSec.toFixed(1)}s). Enable auto-speed fit or shorten the script.`,
              narrationTooLong: true,
              voiceDurationSec: Number(baseEffectiveVoiceSec.toFixed(2)),
              availableDurationSec: Number(availableSec.toFixed(2)),
            });
            return;
          }
        }

        const effectiveVoiceDur = voiceProbe.durationSec / appliedSpeed;
        const delayMs = Math.round(voiceStartSec * 1000);
        const totalDur = videoProbe.durationSec;

        const args: string[] = ['-y', '-i', videoFile.path, '-i', voiceFile.path];
        if (musicEnabled && musicFile) {
          args.push('-stream_loop', '-1', '-i', musicFile.path);
        }

        // Build deterministic filter_complex ensuring original speech is COMPLETELY DROPPED when removeOriginalAudio=true
        const filterParts: string[] = [];

        // Even-dimension scale safeguard for universal H.264 yuv420p compatibility
        filterParts.push(`[0:v]scale=trunc(iw/2)*2:trunc(ih/2)*2,setsar=1[vout]`);

        // AI Voice chain: resample, speed, volume, fade-in/out, start delay, pad to video length
        const voiceChain: string[] = ['aresample=44100', ...buildAtempoChain(appliedSpeed)];
        voiceChain.push(`volume=${voiceVolume.toFixed(3)}`);
        if (fadeInSec > 0.02) {
          voiceChain.push(`afade=t=in:st=0:d=${fadeInSec.toFixed(2)}`);
        }
        if (fadeOutSec > 0.02 && effectiveVoiceDur > fadeOutSec + 0.1) {
          const outStart = Math.max(0, effectiveVoiceDur - fadeOutSec);
          voiceChain.push(`afade=t=out:st=${outStart.toFixed(2)}:d=${fadeOutSec.toFixed(2)}`);
        }
        if (delayMs > 0) {
          voiceChain.push(`adelay=${delayMs}|${delayMs}`);
        }
        voiceChain.push(`apad=whole_dur=${totalDur.toFixed(3)}`);
        voiceChain.push(`atrim=0:${totalDur.toFixed(3)}`);
        voiceChain.push('asetpts=PTS-STARTPTS');
        filterParts.push(`[1:a]${voiceChain.join(',')}[va]`);

        const mixInputs: string[] = ['[va]'];

        if (musicEnabled && musicFile) {
          const musicChain: string[] = [
            'aresample=44100',
            `volume=${musicVolume.toFixed(3)}`,
            `atrim=0:${totalDur.toFixed(3)}`,
            'asetpts=PTS-STARTPTS',
          ];
          if (fadeInSec > 0.02) {
            musicChain.push(`afade=t=in:st=0:d=${Math.min(1.5, Math.max(0.3, fadeInSec)).toFixed(2)}`);
          }
          if (totalDur > 1.2) {
            const mOutDur = Math.min(2.0, Math.max(0.5, fadeOutSec || 0.8));
            musicChain.push(`afade=t=out:st=${Math.max(0, totalDur - mOutDur).toFixed(2)}:d=${mOutDur.toFixed(2)}`);
          }
          filterParts.push(`[2:a]${musicChain.join(',')}[ma]`);
          mixInputs.push('[ma]');
        }

        // Only include original audio track if user explicitly turned off "Replace Original Voice"
        if (!removeOriginalAudio && videoProbe.hasAudio) {
          filterParts.push(
            `[0:a]aresample=44100,volume=0.35,atrim=0:${totalDur.toFixed(3)},asetpts=PTS-STARTPTS[oa]`
          );
          mixInputs.push('[oa]');
        }

        if (mixInputs.length === 1) {
          filterParts.push(`${mixInputs[0]}aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo[aout]`);
        } else {
          filterParts.push(
            `${mixInputs.join('')}amix=inputs=${mixInputs.length}:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0.95,aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo[aout]`
          );
        }

        args.push(
          '-filter_complex',
          filterParts.join(';'),
          '-map',
          '[vout]',
          '-map',
          '[aout]',
          '-c:v',
          'libx264',
          '-preset',
          'fast',
          '-crf',
          '22',
          '-pix_fmt',
          'yuv420p',
          '-c:a',
          'aac',
          '-b:a',
          '192k',
          '-ar',
          '44100',
          '-movflags',
          '+faststart',
          '-shortest',
          outputPath
        );

        await execFileAsync('ffmpeg', args, { timeout: 120000, maxBuffer: 10 * 1024 * 1024 });

        if (!fs.existsSync(outputPath) || fs.statSync(outputPath).size < 2000) {
          throw new Error('Rendered MP4 output was unexpectedly empty.');
        }

        const outProbe = await probeMediaFile(outputPath);
        const outStat = fs.statSync(outputPath);
        const baseTitle = sanitizeString(req.body?.outputTitle, 48)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '');
        const downloadFilename = `${baseTitle || 'reelsuno-ai-voice'}.mp4`;

        renderedVideos.set(renderId, {
          id: renderId,
          filePath: outputPath,
          filename: downloadFilename,
          createdAt: Date.now(),
          sizeBytes: outStat.size,
        });

        res.json({
          renderId,
          videoUrl: `/api/video/render/${renderId}`,
          downloadUrl: `/api/video/render/${renderId}?download=1`,
          filename: downloadFilename,
          fileSizeBytes: outStat.size,
          durationSec: outProbe.durationSec,
          width: outProbe.width,
          height: outProbe.height,
          fps: outProbe.fps,
          videoCodec: outProbe.videoCodec,
          audioCodec: outProbe.audioCodec,
          appliedSpeed,
          originalAudioRemoved: removeOriginalAudio,
          voiceStartSec,
          effectiveVoiceDurationSec: Number(effectiveVoiceDur.toFixed(2)),
          expiresInMinutes: 30,
        });
      } catch (err: unknown) {
        safeRemoveFile(outputPath);
        const message = err instanceof Error ? err.message : 'FFmpeg video render failed';
        res.status(500).json({ error: `Video voice replacement render failed: ${message.slice(0, 260)}` });
      } finally {
        cleanupInputs();
      }
    }
  );

  // Serve rendered MP4 with HTTP Range support for smooth browser <video> preview + download
  app.get('/api/video/render/:renderId', (req: Request, res: Response) => {
    purgeExpiredRenders();
    const renderId = sanitizeString(req.params.renderId, 64);
    if (!/^[a-f0-9-]{32,36}$/i.test(renderId)) {
      res.status(400).json({ error: 'Invalid render ID.' });
      return;
    }

    const meta = renderedVideos.get(renderId);
    if (!meta || !isConfinedPath(meta.filePath, RENDER_TMP_DIR) || !fs.existsSync(meta.filePath)) {
      res.status(404).json({
        error: 'Rendered video has expired or was not found. Please render the video again.',
      });
      return;
    }

    const stat = fs.statSync(meta.filePath);
    const total = stat.size;
    const isDownload = req.query.download === '1';

    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Accept-Ranges', 'bytes');
    if (isDownload) {
      res.setHeader('Content-Disposition', `attachment; filename="${meta.filename}"`);
    }

    const range = req.headers.range;
    if (range) {
      const match = range.match(/bytes=(\d+)-(\d*)/);
      if (match) {
        const start = Number(match[1]);
        const end = match[2] ? Math.min(total - 1, Number(match[2])) : total - 1;
        if (start >= 0 && start <= end && start < total) {
          res.status(206);
          res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
          res.setHeader('Content-Length', String(end - start + 1));
          fs.createReadStream(meta.filePath, { start, end }).pipe(res);
          return;
        }
      }
    }

    res.setHeader('Content-Length', String(total));
    fs.createReadStream(meta.filePath).pipe(res);
  });

  // Legal Royalty-Free Image Search (ONLY enabled when PEXELS_API_KEY is configured on server)
  app.get('/api/images/search', async (req: Request, res: Response) => {
    const pexelsKey = process.env.PEXELS_API_KEY?.trim();
    if (!isRealSecret(pexelsKey)) {
      res.status(503).json({
        configured: false,
        error:
          'External stock photo search is not configured. Set PEXELS_API_KEY on the server to enable legal royalty-free search, or upload your own JPG/PNG/WEBP images.',
      });
      return;
    }

    const query = sanitizeString(req.query.q, 80) || 'night rain aesthetic';
    try {
      const url = new URL('https://api.pexels.com/v1/search');
      url.searchParams.set('query', query);
      url.searchParams.set('orientation', 'portrait');
      url.searchParams.set('per_page', '12');

      const upstream = await fetch(url.toString(), {
        headers: {
          Authorization: pexelsKey!,
        },
      });

      if (!upstream.ok) {
        res.status(upstream.status).json({
          configured: true,
          error: `Image search provider returned HTTP ${upstream.status}.`,
        });
        return;
      }

      const payload = (await upstream.json()) as {
        photos?: Array<{
          id: number;
          photographer: string;
          photographer_url: string;
          alt?: string;
          src?: { portrait?: string; large2x?: string; medium?: string };
        }>;
      };

      const photos = (payload.photos || [])
        .map((p) => ({
          id: String(p.id),
          url: p.src?.portrait || p.src?.large2x || '',
          thumbUrl: p.src?.medium || p.src?.portrait || '',
          photographer: p.photographer,
          photographerUrl: p.photographer_url,
          alt: p.alt || query,
        }))
        .filter((p) => Boolean(p.url));

      res.json({ configured: true, photos });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Network error';
      res.status(502).json({
        configured: true,
        error: `Image search failed: ${message}`,
      });
    }
  });

  // Secure ChatGPT Integration Preparation Endpoint
  app.post('/api/integrations/chatgpt/import', (req: Request, res: Response) => {
    const configuredSecret = process.env.CHATGPT_WEBHOOK_SECRET?.trim() || '';
    const hasConfiguredSecret = isRealSecret(configuredSecret);
    const isLocalSchemaTest = req.headers['x-reelsuno-local-test'] === '1';

    if (hasConfiguredSecret) {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const validBearer = token.length > 0 && timingSafeCompare(token, configuredSecret);

      if (!validBearer && !isLocalSchemaTest) {
        res.status(401).json({
          error: 'Unauthorized: Valid Authorization Bearer CHATGPT_WEBHOOK_SECRET is required.',
        });
        return;
      }
    } else if (!isLocalSchemaTest) {
      res.status(403).json({
        error:
          'CHATGPT_WEBHOOK_SECRET is not configured on the server yet. Set CHATGPT_WEBHOOK_SECRET in server environment variables before sending external requests.',
      });
      return;
    }

    const shayariText = sanitizeString(req.body?.shayariText, 4000);
    if (!shayariText) {
      res.status(400).json({ error: 'Field "shayariText" is required and must be a non-empty string.' });
      return;
    }

    const title = sanitizeString(req.body?.title, 160) || 'Imported Shayari Reel';
    const caption = sanitizeString(req.body?.caption, 1000);

    const rawHashtags: unknown = req.body?.hashtags;
    const hashtags: string[] = Array.isArray(rawHashtags)
      ? rawHashtags.map((h) => sanitizeString(h, 50)).filter(Boolean).slice(0, 15)
      : typeof rawHashtags === 'string'
        ? rawHashtags
            .split(/[\s,]+/)
            .map((h) => sanitizeString(h, 50))
            .filter(Boolean)
            .slice(0, 15)
        : [];

    const rawImageUrls: unknown = req.body?.imageUrls;
    const imageUrls: string[] = Array.isArray(rawImageUrls)
      ? rawImageUrls
          .filter((u): u is string => typeof u === 'string' && isSafePublicHttpsUrl(u))
          .slice(0, 12)
      : [];

    const rawDuration = Number(req.body?.duration);
    const duration: 30 | 45 | 60 = (ALLOWED_DURATIONS as readonly number[]).includes(rawDuration)
      ? (rawDuration as 30 | 45 | 60)
      : 30;

    const rawVoiceStyle = sanitizeString(req.body?.voiceStyle, 30);
    const voiceStyle = (ALLOWED_VOICE_STYLES as readonly string[]).includes(rawVoiceStyle)
      ? (rawVoiceStyle as (typeof ALLOWED_VOICE_STYLES)[number])
      : 'Emotional';

    const voiceGender: 'Male' | 'Female' = req.body?.voiceGender === 'Female' ? 'Female' : 'Male';

    const rawMusicStyle = sanitizeString(req.body?.musicStyle, 30);
    const musicStyle = (ALLOWED_MUSIC_STYLES as readonly string[]).includes(rawMusicStyle)
      ? (rawMusicStyle as (typeof ALLOWED_MUSIC_STYLES)[number])
      : 'Romantic';

    const draft: ChatGptImportedDraft = {
      id: crypto.randomUUID(),
      receivedAt: new Date().toISOString(),
      source: isLocalSchemaTest ? 'local_schema_test' : 'external_webhook',
      shayariText,
      title,
      caption,
      hashtags,
      imageUrls,
      duration,
      voiceStyle,
      voiceGender,
      musicStyle,
    };

    pendingChatGptDrafts.unshift(draft);
    if (pendingChatGptDrafts.length > MAX_PENDING_DRAFTS) {
      pendingChatGptDrafts.length = MAX_PENDING_DRAFTS;
    }

    res.status(201).json({
      ok: true,
      draftId: draft.id,
      draft,
      message: 'Content queued for ReelSuno project creation.',
    });
  });

  app.get('/api/integrations/chatgpt/pending', (_req: Request, res: Response) => {
    res.json({
      drafts: pendingChatGptDrafts,
    });
  });

  app.delete('/api/integrations/chatgpt/pending/:id', (req: Request, res: Response) => {
    const id = sanitizeString(req.params.id, 64);
    const idx = pendingChatGptDrafts.findIndex((d) => d.id === id);
    if (idx !== -1) {
      pendingChatGptDrafts.splice(idx, 1);
    }
    res.json({ ok: true });
  });

  // Clean JSON error handler for Multer upload validation errors
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      const msg =
        err.code === 'LIMIT_FILE_SIZE'
          ? `File is too large. Maximum allowed video upload size is ${MAX_VIDEO_UPLOAD_MB} MB.`
          : `Upload error: ${err.message}`;
      res.status(400).json({ error: msg });
      return;
    }
    if (err instanceof Error && /Only MP4|Audio files must|Unexpected upload/.test(err.message)) {
      res.status(400).json({ error: err.message });
      return;
    }
    next(err);
  });

  const isProd =
    process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(__dirname, 'dist/index.html'));
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`ReelSuno studio server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ReelSuno server:', err);
  process.exit(1);
});
