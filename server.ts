import 'dotenv/config';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';

const execFileAsync = promisify(execFile);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MAX_VIDEO_UPLOAD_MB = 80;
const MAX_AUDIO_UPLOAD_BYTES = 18 * 1024 * 1024;

function isRealSecret(val: string | undefined): boolean {
  if (!val) return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  if (trimmed === 'YOUR_API_KEY' || trimmed.startsWith('YOUR_')) return false;
  return true;
}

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

  // Baseline security headers
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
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

  // Honest local studio capabilities (zero external LLM APIs)
  app.get('/api/status', (_req: Request, res: Response) => {
    res.json({
      mp3EncoderAvailable: caps.mp3EncoderAvailable,
      ffmpegVideoAvailable: caps.ffmpegVideoAvailable,
      ffprobeAvailable: caps.ffprobeAvailable,
      maxVideoUploadMb: MAX_VIDEO_UPLOAD_MB,
      imageSearchConfigured: isRealSecret(process.env.PEXELS_API_KEY),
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
