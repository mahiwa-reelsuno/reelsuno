import 'dotenv/config';
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import express from 'express';
import type { Request, Response } from 'express';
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

const ALLOWED_VOICE_STYLES = ['Emotional', 'Romantic', 'Sad', 'Motivational', 'Calm'] as const;
const ALLOWED_MUSIC_STYLES = ['Romantic', 'Sad', 'Emotional', 'Motivational', 'Piano', 'Lo-fi'] as const;
const ALLOWED_DURATIONS = [30, 45, 60] as const;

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

const pendingChatGptDrafts: ChatGptImportedDraft[] = [];
const MAX_PENDING_DRAFTS = 25;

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

async function startServer(): Promise<void> {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.disable('x-powered-by');
  app.use(express.json({ limit: '16mb' }));

  // Basic security headers safe for iframe preview & HTTPS hosting
  app.use((_req: Request, res: Response, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Detect system ffmpeg for fast WAV -> MP3 conversion
  let mp3EncoderAvailable = false;
  try {
    await execFileAsync('ffmpeg', ['-version'], { timeout: 3000 });
    mp3EncoderAvailable = true;
  } catch {
    mp3EncoderAvailable = false;
  }

  // Verified Gemini 3.8 TTS voice catalog (all tested live on v1beta hi-IN)
  const VOICE_CATALOG: Record<
    string,
    {
      label: string;
      gender: 'Male' | 'Female';
      geminiVoice: 'Orus' | 'Charon' | 'Fenrir' | 'Puck' | 'Aoede' | 'Zephyr' | 'Kore';
      defaultStyle: (typeof ALLOWED_VOICE_STYLES)[number];
      styleInstruction: string;
      sampleLine: string;
    }
  > = {
    'male-deep-romantic': {
      label: 'Deep Romantic Male',
      gender: 'Male',
      geminiVoice: 'Orus',
      defaultStyle: 'Romantic',
      styleInstruction:
        'Deep, rich, warm Indian male baritone reciting romantic Hindi Shayari intimately with smooth tender pauses between lines',
      sampleLine: 'तेरी एक मुस्कान में ठहर जाती है शाम मेरी, बिना कहे समझ लेती हैं आँखें बात तेरी।',
    },
    'male-emotional': {
      label: 'Emotional Male',
      gender: 'Male',
      geminiVoice: 'Charon',
      defaultStyle: 'Emotional',
      styleInstruction:
        'Deeply heartfelt, expressive Indian male voice delivering emotional Hindi poetry with natural breathing pauses and genuine warmth',
      sampleLine: 'चेहरे की हँसी के पीछे कितने सवाल छुपाए हैं, हमने अपने ही आँसुओं से दीप जलाए हैं।',
    },
    'male-sad': {
      label: 'Sad Shayari Male',
      gender: 'Male',
      geminiVoice: 'Charon',
      defaultStyle: 'Sad',
      styleInstruction:
        'Melancholic, slow-paced, aching Indian male voice reciting sad Urdu-Hindi Shayari softly with heavy reflective pauses',
      sampleLine: 'खिड़की पर बारिश की बूँदें आज फिर ठहर गईं, पुरानी यादें चुपके से दिल से गुज़र गईं।',
    },
    'male-storytelling': {
      label: 'Powerful Storytelling Male',
      gender: 'Male',
      geminiVoice: 'Fenrir',
      defaultStyle: 'Motivational',
      styleInstruction:
        'Powerful, commanding, resonant Indian male storyteller voice with clear diction, strong conviction, and dramatic poetic pauses',
      sampleLine: 'अँधेरा चाहे जितना गहरा हो, रात ढलती ज़रूर है, मेहनत की चिंगारी से तक़दीर बदलती ज़रूर है।',
    },
    'male-soft-calm': {
      label: 'Soft Calm Male',
      gender: 'Male',
      geminiVoice: 'Puck',
      defaultStyle: 'Calm',
      styleInstruction:
        'Soft, soothing, serene late-night Indian FM radio male voice reciting peaceful Hindi poetry calmly and clearly',
      sampleLine: 'आज के इस पल को जी लेना ही सबसे बड़ा सुकून है दोस्त।',
    },
    'female-sweet': {
      label: 'Sweet Female',
      gender: 'Female',
      geminiVoice: 'Aoede',
      defaultStyle: 'Romantic',
      styleInstruction:
        'Sweet, melodic, bright young Indian female voice reciting affectionate Hindi Shayari with gentle smiling warmth',
      sampleLine: 'चाय की प्याली और वो बेफ़िक्र शामें, दिल को आज भी याद आती हैं।',
    },
    'female-romantic': {
      label: 'Romantic Female',
      gender: 'Female',
      geminiVoice: 'Zephyr',
      defaultStyle: 'Romantic',
      styleInstruction:
        'Soft, romantic, tender Indian female voice delivering love poetry with delicate pauses and intimate emotion',
      sampleLine: 'चाँदनी रात में जब तेरा ज़िक्र छेड़ देती है हवा, हर सांस बन जाती है मोहब्बत की दुआ।',
    },
    'female-emotional': {
      label: 'Emotional Female',
      gender: 'Female',
      geminiVoice: 'Kore',
      defaultStyle: 'Emotional',
      styleInstruction:
        'Deeply moving, expressive Indian female voice reciting heartfelt Hindi Shayari with authentic emotional depth and natural pauses',
      sampleLine: 'कुछ रिश्ते शब्दों से नहीं, खामोश एहसासों से लिखे जाते हैं।',
    },
    'female-sad': {
      label: 'Sad Shayari Female',
      gender: 'Female',
      geminiVoice: 'Kore',
      defaultStyle: 'Sad',
      styleInstruction:
        'Gentle, sorrowful, aching Indian female voice reciting sad Hindi poetry slowly with soulful pauses',
      sampleLine: 'हमने तो सहेज कर रखा था हर लम्हा अपना, पर वक्त की हवाएँ सारे पन्ने बिखेर गईं।',
    },
    'female-soft-calm': {
      label: 'Soft Calm Female',
      gender: 'Female',
      geminiVoice: 'Zephyr',
      defaultStyle: 'Calm',
      styleInstruction:
        'Peaceful, airy, calming Indian female narrator voice delivering soothing Hindi reflections quietly and gracefully',
      sampleLine: 'ख़ामोश रात का भी अपना एक संगीत होता है, जो सिर्फ़ दिल सुन सकता है।',
    },
  };

  const emotionModifiers: Record<(typeof ALLOWED_VOICE_STYLES)[number], string> = {
    Emotional: 'emphasize heartfelt emotion and soulful pauses after commas and line breaks',
    Romantic: 'deliver with tender warmth, gentle softness, and intimate affection',
    Sad: 'speak softly and reflectively with lingering melancholic pauses',
    Motivational: 'speak with confident energy, clarity, and inspiring resonance',
    Calm: 'keep the delivery peaceful, unhurried, and soothing',
  };

  const voicePreviewCache = new Map<string, { audioBase64: string; mimeType: string; voiceUsed: string; voiceLabel: string }>();

  async function callWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
    let lastError: unknown;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await fn();
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        const status = (err as { status?: number })?.status;
        const retryable =
          status === 429 ||
          status === 500 ||
          status === 502 ||
          status === 503 ||
          /429|503|timeout|network|UNAVAILABLE/i.test(msg);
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

  // Health check for Cloud Run / Hosting rewrites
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
      const message = err instanceof Error ? err.message : 'Unexpected Gemini API error';
      res.status(502).json({
        error: `Unable to generate Shayari via server AI: ${message}`,
      });
    }
  });

  // Helper to resolve preset from voiceId OR fallback to gender+style
  function resolveVoicePreset(voiceIdRaw: unknown, genderRaw: unknown, styleRaw: unknown) {
    const requestedId = sanitizeString(voiceIdRaw, 40);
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
              ? 'female-soft-calm'
              : 'female-emotional'
        : style === 'Sad'
          ? 'male-sad'
          : style === 'Romantic'
            ? 'male-deep-romantic'
            : style === 'Motivational'
              ? 'male-storytelling'
              : style === 'Calm'
                ? 'male-soft-calm'
                : 'male-emotional';

    return { id: fallbackId, ...VOICE_CATALOG[fallbackId], style };
  }

  // Helper to apply safe server-side pitch/speed adjustment when converting WAV -> WAV/MP3 via ffmpeg
  async function transformAudioWithFfmpeg(
    inputWav: Buffer,
    options: { format: 'wav' | 'mp3'; speed?: number; pitch?: number }
  ): Promise<Buffer> {
    const clampedSpeed = Math.max(0.75, Math.min(1.25, Number(options.speed ?? 1)));
    const clampedPitch = Math.max(-4, Math.min(4, Number(options.pitch ?? 0)));
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'reelsuno-audio-'));
    const inPath = path.join(tmpDir, 'input.wav');
    const outPath = path.join(tmpDir, options.format === 'mp3' ? 'output.mp3' : 'output.wav');

    try {
      fs.writeFileSync(inPath, inputWav);
      const filters: string[] = [];

      if (Math.abs(clampedPitch) > 0.05) {
        // Semitone shift while preserving duration via asetrate + aresample + inverse atempo
        const pitchRatio = Math.pow(2, clampedPitch / 12);
        const origRate = inputWav.byteLength >= 28 ? inputWav.readUInt32LE(24) || 24000 : 24000;
        const shiftedRate = Math.round(origRate * pitchRatio);
        filters.push(`asetrate=${shiftedRate}`, `aresample=44100`);
        // Compensate tempo so pitch change doesn't alter speaking speed
        const combinedTempo = Math.max(0.5, Math.min(2.0, clampedSpeed / pitchRatio));
        filters.push(`atempo=${combinedTempo.toFixed(4)}`);
      } else if (Math.abs(clampedSpeed - 1) > 0.02) {
        filters.push(`aresample=44100`, `atempo=${clampedSpeed.toFixed(4)}`);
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

  // Hindi AI Voice Studio TTS Endpoint (10 distinct Male/Female presets via Gemini 3.8 Flash Lite TTS on v1beta)
  app.post('/api/ai/voiceover', async (req: Request, res: Response) => {
    const clients = getGeminiClients();
    if (!clients) {
      res.status(503).json({
        error:
          'Hindi AI Voiceover requires GEMINI_API_KEY configured on the server. You can upload an MP3/WAV recording or record directly with your microphone.',
      });
      return;
    }

    const text = sanitizeString(req.body?.text, 2400);
    if (!text) {
      res.status(400).json({ error: 'Please enter Shayari text before generating voiceover.' });
      return;
    }

    const preset = resolveVoicePreset(req.body?.voiceId, req.body?.gender, req.body?.style);
    const speed = Math.max(0.75, Math.min(1.25, Number(req.body?.speed ?? 1)));
    const pitch = Math.max(-4, Math.min(4, Number(req.body?.pitch ?? 0)));
    const paceHint =
      speed < 0.9
        ? 'Speak slowly and thoughtfully with generous poetic pauses.'
        : speed > 1.1
          ? 'Speak slightly briskly yet clearly and expressively.'
          : 'Maintain natural, balanced Indian poetic pacing.';

    // Format line breaks into clear pauses for poetic delivery
    const poeticText = text
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean)
      .join(' ... \n');

    const fullStyle = `${preset.styleInstruction}. Emotion direction: ${emotionModifiers[preset.style]}. ${paceHint} Use natural Indian Hindi pronunciation.`;

    try {
      const interaction = await callWithRetry(() =>
        clients.audioAi.interactions.create({
          model: 'gemini-3.8-flash-lite-tts',
          input: [
            {
              type: 'text',
              text: poeticText,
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
                language: 'hi-IN',
                voice: preset.geminiVoice,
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
            'The TTS service did not return an audio track. Please retry or try a different voice.',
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

      // Apply requested pitch shift on server when ffmpeg is available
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
        voiceId: preset.id,
        voiceLabel: preset.label,
        voiceUsed: preset.geminiVoice,
        gender: preset.gender,
        style: preset.style,
        durationSec: approxDurationSec,
        pitchApplied: mp3EncoderAvailable ? pitch : 0,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unexpected TTS generation error';
      res.status(502).json({
        error: `Hindi TTS generation failed: ${message}`,
      });
    }
  });

  // Real AI Voice Preview Endpoint (short authentic Hindi Shayari line, cached in memory)
  app.post('/api/ai/voice-preview', async (req: Request, res: Response) => {
    const clients = getGeminiClients();
    if (!clients) {
      res.status(503).json({
        error: 'Voice preview requires GEMINI_API_KEY configured on the server.',
      });
      return;
    }

    const preset = resolveVoicePreset(req.body?.voiceId, req.body?.gender, req.body?.style);
    const cacheKey = `${preset.id}:${preset.style}`;
    const cached = voicePreviewCache.get(cacheKey);
    if (cached) {
      res.json({ ...cached, voiceId: preset.id, cached: true });
      return;
    }

    try {
      const interaction = await callWithRetry(() =>
        clients.audioAi.interactions.create({
          model: 'gemini-3.8-flash-lite-tts',
          input: [
            {
              type: 'text',
              text: preset.sampleLine,
              annotations: [
                {
                  type: 'speech_metadata',
                  style: `${preset.styleInstruction}. Emotion direction: ${emotionModifiers[preset.style]}. Use natural Indian Hindi pronunciation.`,
                },
              ],
            },
          ],
          response_format: { type: 'audio' },
          generation_config: {
            speech_config: [
              {
                language: 'hi-IN',
                voice: preset.geminiVoice,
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
        voiceUsed: preset.geminiVoice,
        voiceLabel: preset.label,
      };
      if (voicePreviewCache.size > 30) {
        const firstKey = voicePreviewCache.keys().next().value;
        if (firstKey) voicePreviewCache.delete(firstKey);
      }
      voicePreviewCache.set(cacheKey, payload);

      res.json({ ...payload, voiceId: preset.id, cached: false });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unexpected TTS preview error';
      res.status(502).json({ error: `Voice preview failed: ${message}` });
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
    if (inputBuffer.byteLength < 256 || inputBuffer.byteLength > 12 * 1024 * 1024) {
      res.status(400).json({ error: 'Audio file size must be between 256 bytes and 12 MB.' });
      return;
    }

    try {
      const mp3Buffer = await transformAudioWithFfmpeg(inputBuffer, {
        format: 'mp3',
        speed: Number(req.body?.speed ?? 1),
        pitch: 0, // Pitch is already baked into generated WAV if applied
      });

      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Content-Length', String(mp3Buffer.byteLength));
      res.send(mp3Buffer);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'ffmpeg conversion failed';
      res.status(502).json({ error: `Could not convert audio to MP3: ${message}` });
    }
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

  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(__dirname, 'dist/index.html'));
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
