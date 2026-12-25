import 'dotenv/config';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import {
  FirebaseAuthVerificationError,
  authenticateOptionalFirebaseRequest,
} from './server/firebaseAuthVerify';
import {
  type AiProviderPreference,
  getAiRouterStatusSnapshot,
  getUsageHistoryForUid,
  isRealSecret,
  routeAiRequest,
} from './server/aiRouter';

const execFileAsync = promisify(execFile);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MAX_VIDEO_UPLOAD_MB = 80;
const MAX_AUDIO_UPLOAD_BYTES = 18 * 1024 * 1024;

function sanitizeString(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input.trim().slice(0, maxLen);
}

function buildAtempoChain(factor: number): string[] {
  const safe = Math.max(0.5, Math.min(2.0, Number.isFinite(factor) ? factor : 1));
  return [`atempo=${safe.toFixed(3)}`];
}

async function detectFfmpegCapabilities(): Promise<{
  ffmpegVideoAvailable: boolean;
  ffprobeAvailable: boolean;
  mp3EncoderAvailable: boolean;
}> {
  let ffmpegVideoAvailable = false;
  let ffprobeAvailable = false;
  let mp3EncoderAvailable = false;

  try {
    const { stdout } = await execFileAsync('ffmpeg', ['-encoders'], { timeout: 8000 });
    ffmpegVideoAvailable = true;
    mp3EncoderAvailable = stdout.includes('libmp3lame');
  } catch {
    ffmpegVideoAvailable = false;
    mp3EncoderAvailable = false;
  }

  try {
    await execFileAsync('ffprobe', ['-version'], { timeout: 6000 });
    ffprobeAvailable = true;
  } catch {
    ffprobeAvailable = false;
  }

  return { ffmpegVideoAvailable, ffprobeAvailable, mp3EncoderAvailable };
}

async function transformAudioToMp3(inputBuffer: Buffer, speed = 1): Promise<Buffer> {
  const clampedSpeed = Math.max(0.75, Math.min(1.45, Number.isFinite(speed) ? speed : 1));
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'reelsuno-audio-'));
  const inPath = path.join(tmpDir, 'input.audio');
  const outPath = path.join(tmpDir, 'output.mp3');

  try {
    fs.writeFileSync(inPath, inputBuffer);
    const filters =
      Math.abs(clampedSpeed - 1) > 0.02
        ? ['aresample=44100', ...buildAtempoChain(clampedSpeed)]
        : ['aresample=44100'];

    await execFileAsync(
      'ffmpeg',
      [
        '-y',
        '-i',
        inPath,
        '-vn',
        '-af',
        filters.join(','),
        '-codec:a',
        'libmp3lame',
        '-b:a',
        '192k',
        '-ar',
        '44100',
        outPath,
      ],
      { timeout: 25000 }
    );

    return fs.readFileSync(outPath);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function startServer(): Promise<void> {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '24mb' }));

  const ALLOWED_CORS_ORIGINS = new Set([
    'https://reelsuno-e37d8.web.app',
    'https://reelsuno-e37d8.firebaseapp.com',
  ]);

  // Baseline security headers
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Strict CORS handling for Firebase Hosting origins calling the Render backend
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
    res.setHeader('Vary', 'Origin');

    if (origin && ALLOWED_CORS_ORIGINS.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      res.setHeader('Access-Control-Max-Age', '86400');
    }

    if (req.method === 'OPTIONS') {
      if (origin && !ALLOWED_CORS_ORIGINS.has(origin)) {
        res.status(403).json({ error: 'Origin not allowed by CORS policy.' });
        return;
      }
      res.status(204).end();
      return;
    }

    next();
  });

  const caps = await detectFfmpegCapabilities();

  // Serve local FFmpeg single-threaded WASM core so browser MP4 export works without external CDNs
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

  // Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'reelsuno-studio' });
  });

  // Honest local & server studio capabilities
  app.get('/api/status', (_req: Request, res: Response) => {
    const aiStatus = getAiRouterStatusSnapshot();
    res.json({
      mp3EncoderAvailable: caps.mp3EncoderAvailable,
      ffmpegVideoAvailable: caps.ffmpegVideoAvailable,
      ffprobeAvailable: caps.ffprobeAvailable,
      maxVideoUploadMb: MAX_VIDEO_UPLOAD_MB,
      imageSearchConfigured: isRealSecret(process.env.PEXELS_API_KEY),
      youtubeApiConfigured: isRealSecret(process.env.YOUTUBE_API_KEY),
      aiProviderConfigured: Boolean(aiStatus.activeDefaultProvider),
      aiProviderName: aiStatus.activeDefaultProvider,
      geminiConfigured: aiStatus.gemini.configured,
      openaiConfigured: aiStatus.openai.configured,
      chatgptOAuthSupported: aiStatus.chatgptAccountOAuth.supported,
      chatgptOAuthNote: aiStatus.chatgptAccountOAuth.reason,
    });
  });

  // Honest AI provider status & ChatGPT OAuth eligibility disclosure
  app.get('/api/ai/status', (_req: Request, res: Response) => {
    res.json(getAiRouterStatusSnapshot());
  });

  // Per-user real AI token usage log (strictly requires verified Firebase ID token)
  app.get('/api/ai/usage', async (req: Request, res: Response) => {
    try {
      const identity = await authenticateOptionalFirebaseRequest(req);
      if (!identity) {
        res.status(401).json({
          error: 'Sign in with your ReelSuno account to view AI usage records.',
        });
        return;
      }
      res.json({
        uidScope: identity.uid,
        records: getUsageHistoryForUid(identity.uid),
      });
    } catch (err) {
      if (err instanceof FirebaseAuthVerificationError) {
        res.status(err.statusCode).json({ error: err.message, code: err.code });
        return;
      }
      res.status(401).json({ error: 'Authentication verification failed.' });
    }
  });

  // Official YouTube metadata discovery (never scrapes or downloads/extracts audio)
  app.get('/api/youtube/search', async (req: Request, res: Response) => {
    const query = sanitizeString(req.query.q, 100) || 'hindi lofi instrumental no copyright';
    const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
    const audioLibraryUrl = 'https://www.youtube.com/audiolibrary';
    const ytKey = process.env.YOUTUBE_API_KEY?.trim();

    if (!isRealSecret(ytKey)) {
      res.json({
        configured: false,
        searchUrl,
        audioLibraryUrl,
        items: [],
      });
      return;
    }

    try {
      const apiUrl = new URL('https://www.googleapis.com/youtube/v3/search');
      apiUrl.searchParams.set('part', 'snippet');
      apiUrl.searchParams.set('type', 'video');
      apiUrl.searchParams.set('videoEmbeddable', 'true');
      apiUrl.searchParams.set('maxResults', '5');
      apiUrl.searchParams.set('q', query);
      apiUrl.searchParams.set('key', ytKey!);

      const upstream = await fetch(apiUrl.toString(), {
        signal: AbortSignal.timeout(5000),
      });
      if (!upstream.ok) {
        res.status(upstream.status).json({
          configured: true,
          searchUrl,
          audioLibraryUrl,
          items: [],
          error: `YouTube Data API returned HTTP ${upstream.status}.`,
        });
        return;
      }

      const data = (await upstream.json()) as {
        items?: Array<{
          id?: { videoId?: string };
          snippet?: { title?: string; channelTitle?: string };
        }>;
      };

      const items = (data.items || [])
        .map((entry) => {
          const vid = entry.id?.videoId;
          if (!vid || !/^[a-zA-Z0-9_-]{11}$/.test(vid)) return null;
          return {
            videoId: vid,
            title: entry.snippet?.title || 'YouTube Video',
            channelTitle: entry.snippet?.channelTitle || 'YouTube',
            url: `https://www.youtube.com/watch?v=${vid}`,
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x));

      res.json({
        configured: true,
        searchUrl,
        audioLibraryUrl,
        items,
      });
    } catch (err: unknown) {
      res.json({
        configured: true,
        searchUrl,
        audioLibraryUrl,
        items: [],
        error: err instanceof Error ? err.message : 'YouTube search request failed.',
      });
    }
  });

  // Official YouTube URL metadata inspection (allowlisted hosts + strict 11-char video ID)
  app.get('/api/youtube/inspect', async (req: Request, res: Response) => {
    const rawUrl = sanitizeString(req.query.url, 300);
    if (!rawUrl) {
      res.status(400).json({ error: 'A YouTube URL is required.' });
      return;
    }

    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: 'Invalid URL format.' });
      return;
    }

    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      res.status(400).json({ error: 'Only http/https YouTube links are supported.' });
      return;
    }

    const allowedHosts = new Set([
      'youtube.com',
      'www.youtube.com',
      'm.youtube.com',
      'music.youtube.com',
      'youtu.be',
    ]);
    if (!allowedHosts.has(parsed.hostname.toLowerCase())) {
      res.status(400).json({ error: 'URL must be an official YouTube link (youtube.com or youtu.be).' });
      return;
    }

    let videoId = '';
    if (parsed.hostname.toLowerCase() === 'youtu.be') {
      videoId = parsed.pathname.replace(/^\//, '').split('/')[0] || '';
    } else if (parsed.pathname.startsWith('/shorts/')) {
      videoId = parsed.pathname.replace('/shorts/', '').split('/')[0] || '';
    } else {
      videoId = parsed.searchParams.get('v') || '';
    }

    if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
      res.status(400).json({ error: 'Could not extract a valid 11-character YouTube video ID.' });
      return;
    }

    const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;
    const ytKey = process.env.YOUTUBE_API_KEY?.trim();

    if (isRealSecret(ytKey)) {
      try {
        const apiUrl = new URL('https://www.googleapis.com/youtube/v3/videos');
        apiUrl.searchParams.set('part', 'snippet,contentDetails');
        apiUrl.searchParams.set('id', videoId);
        apiUrl.searchParams.set('key', ytKey!);
        const upstream = await fetch(apiUrl.toString(), {
          signal: AbortSignal.timeout(5000),
        });
        if (upstream.ok) {
          const payload = (await upstream.json()) as {
            items?: Array<{
              snippet?: { title?: string; channelTitle?: string };
              contentDetails?: { duration?: string };
            }>;
          };
          const first = payload.items?.[0];
          if (first) {
            res.json({
              configured: true,
              videoId,
              canonicalUrl,
              title: first.snippet?.title || null,
              channelTitle: first.snippet?.channelTitle || null,
              durationIso: first.contentDetails?.duration || null,
            });
            return;
          }
        }
      } catch {
        // Fall through cleanly below
      }
    }

    // Try public keyless oEmbed metadata (official endpoint; never scrapes HTML)
    try {
      const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`;
      const upstream = await fetch(oembedUrl, { signal: AbortSignal.timeout(3500) });
      if (upstream.ok) {
        const oembed = (await upstream.json()) as { title?: string; author_name?: string };
        res.json({
          configured: isRealSecret(ytKey),
          videoId,
          canonicalUrl,
          title: typeof oembed.title === 'string' ? oembed.title : null,
          channelTitle: typeof oembed.author_name === 'string' ? oembed.author_name : null,
          durationIso: null,
        });
        return;
      }
    } catch {
      // Offline or unreachable — return canonical URL without fabricating title
    }

    res.json({
      configured: false,
      videoId,
      canonicalUrl,
      title: null,
      channelTitle: null,
      durationIso: null,
    });
  });

  // Conversational Creative Assistant endpoint (verified Firebase Bearer auth + @google/genai + OpenAI router)
  app.post('/api/ai/assistant', async (req: Request, res: Response) => {
    let uidScope = 'guest-session';
    try {
      const identity = await authenticateOptionalFirebaseRequest(req);
      if (identity) {
        uidScope = identity.uid;
      }
    } catch (err) {
      if (err instanceof FirebaseAuthVerificationError) {
        res.status(err.statusCode).json({
          ok: false,
          code: err.code,
          error: err.message,
        });
        return;
      }
      res.status(401).json({ ok: false, error: 'Authentication verification failed.' });
      return;
    }

    const message = sanitizeString(req.body?.message, 2500);
    if (!message) {
      res.status(400).json({ ok: false, error: 'Message text is required.' });
      return;
    }

    const conversationId = sanitizeString(req.body?.conversationId, 100) || 'default';
    const studioSummary = sanitizeString(req.body?.studioSummary, 2500);
    const rawPref = sanitizeString(req.body?.preferredProvider, 16);
    const preferredProvider: AiProviderPreference =
      rawPref === 'gemini' || rawPref === 'openai' ? rawPref : 'auto';
    const allowPaidFallback = Boolean(req.body?.allowPaidFallback);

    const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];
    const cleanHistory: Array<{ role: 'user' | 'assistant'; text: string }> = [];
    for (const item of rawHistory.slice(-10)) {
      if (!item || typeof item !== 'object') continue;
      const role = (item as { role?: unknown }).role;
      const text = sanitizeString((item as { text?: unknown }).text, 1000);
      if ((role === 'user' || role === 'assistant') && text) {
        cleanHistory.push({ role, text });
      }
    }

    const result = await routeAiRequest({
      uidScope,
      conversationId,
      message,
      history: cleanHistory,
      studioSummary,
      preferredProvider,
      allowPaidFallback,
      endpoint: 'assistant',
    });

    if (!result.ok) {
      res.status(result.statusCode).json({
        ok: false,
        code: result.errorCode,
        error: result.friendlyMessage,
        statusSnapshot: result.statusSnapshot,
      });
      return;
    }

    res.json({
      ok: true,
      provider: result.provider,
      model: result.model,
      output: result.output,
      usage: result.usage,
      statusSnapshot: result.statusSnapshot,
    });
  });

  // Optional AI Shayari writing endpoint (routed through @google/genai Interactions API / OpenAI)
  app.post('/api/ai/shayari', async (req: Request, res: Response) => {
    let uidScope = 'guest-session';
    try {
      const identity = await authenticateOptionalFirebaseRequest(req);
      if (identity) {
        uidScope = identity.uid;
      }
    } catch (err) {
      if (err instanceof FirebaseAuthVerificationError) {
        res.status(err.statusCode).json({ configured: true, error: err.message });
        return;
      }
      res.status(401).json({ configured: true, error: 'Authentication verification failed.' });
      return;
    }

    const prompt = sanitizeString(req.body?.prompt, 500);
    if (!prompt) {
      res.status(400).json({ error: 'Prompt is required.' });
      return;
    }

    const mood = sanitizeString(req.body?.mood, 40) || 'romantic';
    const existingText = sanitizeString(req.body?.existingShayari, 1200);
    const wantsEnglish = /\benglish\b/i.test(prompt);
    const wantsHindiDevanagari = /\bhindi\b|हिंदी|हिन्दी|devanagari/i.test(prompt) || /[\u0900-\u097F]/.test(prompt);
    const languageDirective = wantsEnglish
      ? 'in natural, poetic English'
      : wantsHindiDevanagari
        ? 'in natural Hindi (Devanagari script)'
        : 'in Hindi (Devanagari) or natural Hinglish matching the user prompt language';

    const composedPrompt = existingText
      ? `Write or refine a 2 to 4 line Shayari ${languageDirective} matching mood "${mood}". Format shayariDraft.lines with explicit "\\n" line breaks between each poetic line (2 to 4 separate lines, never one long paragraph). Request: ${prompt}\nExisting lines:\n${existingText}\nPut the Shayari inside shayariDraft (title, emotion, lines, caption, hashtags).`
      : `Write an original 2 to 4 line Shayari ${languageDirective} matching mood "${mood}". Format shayariDraft.lines with explicit "\\n" line breaks between each poetic line (2 to 4 separate lines, never one long paragraph). Request: ${prompt}\nPut the Shayari inside shayariDraft (title, emotion, lines, caption, hashtags).`;

    const result = await routeAiRequest({
      uidScope,
      conversationId: `shayari-${Date.now()}`,
      message: composedPrompt,
      history: [],
      studioSummary: `Requested mood: ${mood}`,
      preferredProvider: 'auto',
      endpoint: 'shayari',
    });

    if (!result.ok) {
      res.status(result.statusCode).json({
        configured: result.errorCode !== 'NOT_CONFIGURED',
        error: result.friendlyMessage,
      });
      return;
    }

    const draft = result.output?.shayariDraft || {
      title: 'AI Shayari',
      emotion: mood,
      lines: result.output?.replyText || '',
    };

    res.json({
      configured: true,
      provider: result.provider,
      draft,
      usage: result.usage,
    });
  });

  // Optional server-side WAV/audio -> MP3 (libmp3lame 192kbps) conversion
  app.post('/api/audio/convert-mp3', async (req: Request, res: Response) => {
    if (!caps.mp3EncoderAvailable) {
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
      const mp3Buffer = await transformAudioToMp3(inputBuffer, Number(req.body?.speed ?? 1));
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Content-Length', String(mp3Buffer.byteLength));
      res.send(mp3Buffer);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'ffmpeg conversion failed';
      res.status(502).json({ error: `Could not convert audio to MP3: ${message}` });
    }
  });

  // Optional legal stock photo search (only enabled when PEXELS_API_KEY is configured server-side)
  app.get('/api/images/search', async (req: Request, res: Response) => {
    const pexelsKey = process.env.PEXELS_API_KEY?.trim();
    if (!isRealSecret(pexelsKey)) {
      res.status(503).json({
        configured: false,
        error:
          'Stock photo search is not configured. Upload your own JPG/PNG/WEBP/MP4 backgrounds or use the built-in cinematic backgrounds.',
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

  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof Error) {
      res.status(500).json({ error: err.message });
      return;
    }
    next(err);
  });

  const isProd =
    process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(__dirname, 'dist/index.html'));
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const enableHmr = process.env.ENABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: enableHmr,
        ws: enableHmr ? {} : false,
        watch: enableHmr ? {} : null,
      },
      appType: 'spa',
    });
    if (!enableHmr) {
      app.get('/@vite/client', async (_req: Request, res: Response, next: NextFunction) => {
        try {
          const transformed = await vite.transformRequest('/@vite/client');
          if (!transformed?.code) {
            next();
            return;
          }
          const patched = transformed.code
            .replace(
              'transport.connect(createHMRHandler(handleMessage));',
              '/* HMR disabled: WebSocket transport skipped */'
            )
            .replace(
              'setupForwardConsoleHandler(transport, forwardConsole);',
              '/* HMR disabled: console forwarding skipped */'
            )
            .replace(
              'wsTransport.send(data);',
              'return Promise.resolve();'
            );
          res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.send(patched);
        } catch (err) {
          next(err);
        }
      });
    }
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
