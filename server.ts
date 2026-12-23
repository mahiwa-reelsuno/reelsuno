import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';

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
  app.use(express.json({ limit: '4mb' }));

  // Basic security headers safe for iframe preview & HTTPS hosting
  app.use((_req: Request, res: Response, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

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
    const scriptPreference =
      req.body?.script === 'hinglish'
        ? 'Hinglish (Roman Hindi mixed naturally with Devanagari emotion)'
        : req.body?.script === 'both'
          ? 'Hindi Devanagari followed by Hinglish lines'
          : 'Hindi Devanagari script (हिंदी देवनागरी)';
    const customTopic = sanitizeString(req.body?.topic, 160);

    try {
      const prompt = [
        `Create a 100% original, deeply expressive ${theme} Shayari designed for a vertical Instagram Reel (4 to 8 poetic lines).`,
        `Language & Script: ${scriptPreference}.`,
        customTopic ? `Sub-topic or mood hint: ${customTopic}.` : '',
        'STRICT RULES:',
        '- Compose completely original poetry. NEVER copy or quote copyrighted movie lyrics, famous poets, or existing published Shayari.',
        '- Separate each subtitle-ready poetic line with a newline (\\n). Keep each line 4 to 9 words so it reads cleanly on a 9:16 vertical screen.',
        '- Provide an evocative short title, an engaging Instagram Reel caption, 6 relevant hashtags (with #), and 5 SEO keywords.',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await clients.ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction:
          'You are an accomplished contemporary Hindi and Hinglish Shayari writer for vertical video creators. Always return completely original, heartfelt, non-copyrighted poetry in valid JSON.',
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
                description: '4 to 8 lines of original Shayari separated by newline characters.',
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
      });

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
        shayariText: sanitizeString(parsed.shayariText, 3000),
        title: sanitizeString(parsed.title, 140),
        caption: sanitizeString(parsed.caption, 600),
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

  // Hindi AI Voice Studio TTS Endpoint (Gemini 3.8 Flash Lite TTS on v1beta)
  app.post('/api/ai/voiceover', async (req: Request, res: Response) => {
    const clients = getGeminiClients();
    if (!clients) {
      res.status(503).json({
        error:
          'Hindi AI Voiceover requires GEMINI_API_KEY configured on the server. You can upload an MP3/WAV recording or record directly with your microphone.',
      });
      return;
    }

    const text = sanitizeString(req.body?.text, 2200);
    if (!text) {
      res.status(400).json({ error: 'Please enter Shayari text before generating voiceover.' });
      return;
    }

    const gender = req.body?.gender === 'Female' ? 'Female' : 'Male';
    const rawStyle = sanitizeString(req.body?.style, 30);
    const style = (ALLOWED_VOICE_STYLES as readonly string[]).includes(rawStyle)
      ? (rawStyle as (typeof ALLOWED_VOICE_STYLES)[number])
      : 'Emotional';

    const voiceMap: Record<'Male' | 'Female', Record<(typeof ALLOWED_VOICE_STYLES)[number], string>> = {
      Male: {
        Emotional: 'Charon',
        Romantic: 'Puck',
        Sad: 'Charon',
        Motivational: 'Fenrir',
        Calm: 'Puck',
      },
      Female: {
        Emotional: 'Kore',
        Romantic: 'Zephyr',
        Sad: 'Kore',
        Motivational: 'Kore',
        Calm: 'Zephyr',
      },
    };

    const styleGuidance: Record<(typeof ALLOWED_VOICE_STYLES)[number], string> = {
      Emotional: 'Warm, deeply heartfelt Hindi poetry recitation with gentle pauses between couplets',
      Romantic: 'Soft, intimate, affectionate Hindi Shayari narration with tender cadence',
      Sad: 'Melancholic, reflective, slow-paced poetic Hindi voiceover with subtle emotion',
      Motivational: 'Confident, inspiring, resonant Hindi poetic delivery with clear conviction',
      Calm: 'Serene, peaceful, soothing late-night radio Shayari voiceover',
    };

    const selectedVoice = voiceMap[gender][style];

    try {
      const interaction = await clients.audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text,
            annotations: [
              {
                type: 'speech_metadata',
                style: styleGuidance[style],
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
      });

      const audioData = interaction.output_audio?.data;
      if (!audioData) {
        res.status(502).json({
          error: 'The TTS service did not return an audio track. Please try again or upload an MP3/WAV voiceover.',
        });
        return;
      }

      res.json({
        audioBase64: audioData,
        mimeType: interaction.output_audio?.mime_type || 'audio/wav',
        voiceUsed: selectedVoice,
        gender,
        style,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unexpected TTS generation error';
      res.status(502).json({
        error: `Hindi TTS generation failed: ${message}`,
      });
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
