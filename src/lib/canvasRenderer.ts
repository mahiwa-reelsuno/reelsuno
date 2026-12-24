import type {
  LineKineticPlan,
  ReelEmotion,
  ReelProject,
  ReelSlide,
  ReelTemplateId,
  SubtitleCue,
  TextAnimationStyle,
  WordKineticPlan,
} from '../types/reel';
import { EMOTION_PRESETS, getBuiltInTemplateById } from './creativeDirector';
import {
  renderEmotionLightingOverlay,
  renderLightRaysAndFlare,
  renderMovingLightSweep,
  renderParticleEffects,
} from './effectsRenderer';

export class ImageBitmapCache {
  private map = new Map<string, HTMLImageElement>();

  async preloadProjectSlides(slides: ReelSlide[]): Promise<void> {
    await Promise.all(
      slides
        .filter((s) => s.mediaType !== 'gradient' && s.mediaType !== 'video' && Boolean(s.imageUrl))
        .map((slide) =>
          this.load(slide.imageUrl).catch((err) => {
            console.warn(`Failed to preload slide "${slide.name}":`, err);
            return null;
          })
        )
    );
  }

  async load(url: string): Promise<HTMLImageElement> {
    const existing = this.map.get(url);
    if (existing && existing.complete && existing.naturalWidth > 0) {
      return existing;
    }

    return new Promise((resolve, reject) => {
      const img = new Image();
      if (!url.startsWith('data:') && !url.startsWith('blob:')) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => {
        this.map.set(url, img);
        resolve(img);
      };
      img.onerror = () => {
        reject(new Error(`Unable to load image asset: ${url.slice(0, 64)}`));
      };
      img.src = url;
    });
  }

  getSync(url: string): HTMLImageElement | undefined {
    return this.map.get(url);
  }

  clear(): void {
    this.map.clear();
  }
}

export function getDimensionsForResolution(resolution: '720p' | '1080p'): {
  width: number;
  height: number;
} {
  return resolution === '1080p' ? { width: 1080, height: 1920 } : { width: 720, height: 1280 };
}

// Grapheme cluster splitter so Devanagari matras, halants & conjuncts NEVER split across letters
export function segmentDevanagariGraphemes(text: string): string[] {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    try {
      const seg = new (Intl as unknown as {
        Segmenter: new (locale: string, opts: { granularity: string }) => {
          segment: (s: string) => Iterable<{ segment: string }>;
        };
      }).Segmenter('hi', { granularity: 'grapheme' });
      const out: string[] = [];
      for (const part of seg.segment(text)) {
        out.push(part.segment);
      }
      if (out.length > 0) return out;
    } catch {
      // Fall back to regex cluster grouping below
    }
  }
  const matches = text.match(/\P{M}\p{M}*|\s|./gu);
  return matches || Array.from(text);
}

interface ActiveSlideLookup {
  currentSlide: ReelSlide;
  currentProgress: number;
  prevSlide: ReelSlide | null;
  transitionProgress: number | null;
}

function findSlideAtTime(slides: ReelSlide[], timeSec: number): ActiveSlideLookup | null {
  if (slides.length === 0) return null;
  let cursor = 0;

  for (let i = 0; i < slides.length; i++) {
    const slide = slides[i];
    const dur = Math.max(0.5, slide.duration);
    const slideEnd = cursor + dur;
    const isLast = i === slides.length - 1;

    if (timeSec <= slideEnd || isLast) {
      const localTime = Math.max(0, Math.min(dur, timeSec - cursor));
      const progress = localTime / dur;
      const transitionDur = Math.min(0.75, dur * 0.25);
      const prevSlide = i > 0 ? slides[i - 1] : null;
      const transitionProgress =
        prevSlide && localTime < transitionDur ? localTime / transitionDur : null;

      return {
        currentSlide: slide,
        currentProgress: progress,
        prevSlide,
        transitionProgress,
      };
    }
    cursor = slideEnd;
  }
  return null;
}

function drawAnimatedGradientBg(
  ctx: CanvasRenderingContext2D,
  canvasW: number,
  canvasH: number,
  colors: [string, string, string],
  timeSec: number,
  templateId?: ReelTemplateId,
  emotion: ReelEmotion = 'romantic'
): void {
  const s = canvasW / 1080;
  const resolved = getBuiltInTemplateById(templateId, emotion);
  const driftX = Math.sin(timeSec * 0.22) * canvasW * 0.12;
  const driftY = Math.cos(timeSec * 0.18) * canvasH * 0.08;

  const grad = ctx.createRadialGradient(
    canvasW * 0.5 + driftX,
    canvasH * 0.34 + driftY,
    canvasW * 0.06,
    canvasW * 0.5,
    canvasH * 0.52,
    canvasH * 0.88
  );
  grad.addColorStop(0, colors[1]);
  grad.addColorStop(0.55, colors[0]);
  grad.addColorStop(1, colors[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvasW, canvasH);

  ctx.save();
  switch (resolved.id) {
    case 'mountains':
    case 'forest-nature': {
      const moonGrad = ctx.createRadialGradient(
        canvasW * 0.52,
        canvasH * 0.24,
        8 * s,
        canvasW * 0.52,
        canvasH * 0.24,
        240 * s
      );
      moonGrad.addColorStop(0, resolved.id === 'forest-nature' ? 'rgba(190, 242, 100, 0.32)' : 'rgba(253, 230, 138, 0.36)');
      moonGrad.addColorStop(0.5, 'rgba(110, 231, 183, 0.12)');
      moonGrad.addColorStop(1, 'rgba(16, 185, 129, 0)');
      ctx.fillStyle = moonGrad;
      ctx.fillRect(0, 0, canvasW, canvasH * 0.55);

      const ridgeSets = [
        { baseY: canvasH * 0.62, amp: 95 * s, color: 'rgba(10, 46, 39, 0.72)', phase: 0.4 },
        { baseY: canvasH * 0.72, amp: 85 * s, color: 'rgba(6, 30, 26, 0.86)', phase: 1.7 },
        { baseY: canvasH * 0.82, amp: 70 * s, color: 'rgba(4, 16, 14, 0.96)', phase: 3.1 },
      ];
      for (const r of ridgeSets) {
        ctx.fillStyle = r.color;
        ctx.beginPath();
        ctx.moveTo(0, canvasH);
        for (let x = 0; x <= canvasW; x += 36 * s) {
          const n =
            Math.sin(x * 0.0045 + r.phase + timeSec * 0.05) * r.amp +
            Math.cos(x * 0.011 - r.phase) * (r.amp * 0.42);
          ctx.lineTo(x, r.baseY - Math.abs(n));
        }
        ctx.lineTo(canvasW, canvasH);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }

    case 'ocean-waves': {
      // Moonlit horizon glow + animated ocean wave layers
      const seaGlow = ctx.createRadialGradient(
        canvasW * 0.5, canvasH * 0.46, 12 * s,
        canvasW * 0.5, canvasH * 0.46, 360 * s
      );
      seaGlow.addColorStop(0, 'rgba(125, 211, 252, 0.34)');
      seaGlow.addColorStop(1, 'rgba(4, 27, 45, 0)');
      ctx.fillStyle = seaGlow;
      ctx.fillRect(0, canvasH * 0.2, canvasW, canvasH * 0.5);

      const waveLayers = [
        { y: canvasH * 0.62, amp: 24 * s, speed: 1.1, col: 'rgba(14, 116, 144, 0.48)' },
        { y: canvasH * 0.72, amp: 30 * s, speed: 1.5, col: 'rgba(8, 76, 108, 0.68)' },
        { y: canvasH * 0.83, amp: 22 * s, speed: 2.0, col: 'rgba(4, 34, 56, 0.90)' },
      ];
      waveLayers.forEach((wl, idx) => {
        ctx.fillStyle = wl.col;
        ctx.beginPath();
        ctx.moveTo(0, canvasH);
        for (let x = 0; x <= canvasW; x += 28 * s) {
          const yOff = Math.sin(x * 0.008 + timeSec * wl.speed + idx) * wl.amp;
          ctx.lineTo(x, wl.y + yOff);
        }
        ctx.lineTo(canvasW, canvasH);
        ctx.closePath();
        ctx.fill();
      });
      break;
    }

    case 'desert-sunset': {
      const sunY = canvasH * 0.42;
      const sunGrad = ctx.createRadialGradient(canvasW * 0.5, sunY, 16 * s, canvasW * 0.5, sunY, 260 * s);
      sunGrad.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
      sunGrad.addColorStop(0.32, 'rgba(251, 146, 60, 0.34)');
      sunGrad.addColorStop(1, 'rgba(138, 57, 24, 0)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, canvasW, canvasH * 0.7);

      const dunes = [
        { y: canvasH * 0.68, col: 'rgba(124, 45, 18, 0.68)', curve: 65 * s },
        { y: canvasH * 0.80, col: 'rgba(67, 20, 7, 0.92)', curve: -55 * s },
      ];
      dunes.forEach((d) => {
        ctx.fillStyle = d.col;
        ctx.beginPath();
        ctx.moveTo(0, canvasH);
        ctx.quadraticCurveTo(canvasW * 0.48, d.y + d.curve, canvasW, d.y);
        ctx.lineTo(canvasW, canvasH);
        ctx.closePath();
        ctx.fill();
      });
      break;
    }

    case 'neon-city':
    case 'neon-attitude': {
      const buildingWidths = [74, 58, 92, 64, 108, 68, 86, 62, 96, 72, 80, 90, 76, 88];
      let bx = -20 * s;
      ctx.fillStyle = 'rgba(7, 9, 16, 0.78)';
      buildingWidths.forEach((bw, idx) => {
        const w = bw * s;
        const h = (180 + ((idx * 97) % 240)) * s;
        const by = canvasH * 0.84 - h;
        ctx.fillRect(bx, by, w - 4 * s, h + canvasH * 0.2);

        const accent =
          resolved.id === 'neon-attitude'
            ? idx % 2 === 0
              ? 'rgba(34, 211, 238, 0.32)'
              : 'rgba(245, 158, 11, 0.30)'
            : idx % 2 === 0
              ? 'rgba(56, 189, 248, 0.24)'
              : 'rgba(249, 115, 22, 0.26)';
        ctx.fillStyle = accent;
        ctx.fillRect(bx + 10 * s, by + 18 * s, Math.max(8 * s, w - 24 * s), 6 * s);
        ctx.fillStyle = 'rgba(7, 9, 16, 0.78)';
        bx += w;
      });
      const roadGrad = ctx.createLinearGradient(0, canvasH * 0.78, 0, canvasH);
      roadGrad.addColorStop(0, 'rgba(249, 115, 22, 0.16)');
      roadGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.12)');
      roadGrad.addColorStop(1, 'rgba(6, 7, 11, 0.92)');
      ctx.fillStyle = roadGrad;
      ctx.fillRect(0, canvasH * 0.78, canvasW, canvasH * 0.22);
      break;
    }

    case 'moonlight':
    case 'purple-galaxy':
    case 'dreamy-sky': {
      const mx = canvasW * 0.72;
      const my = canvasH * 0.21;
      const mGlow = ctx.createRadialGradient(mx, my, 12 * s, mx, my, 220 * s);
      mGlow.addColorStop(
        0,
        resolved.id === 'purple-galaxy' ? 'rgba(216, 180, 254, 0.45)' : 'rgba(254, 243, 199, 0.50)'
      );
      mGlow.addColorStop(0.35, 'rgba(251, 191, 36, 0.16)');
      mGlow.addColorStop(1, 'rgba(13, 16, 34, 0)');
      ctx.fillStyle = mGlow;
      ctx.fillRect(0, 0, canvasW, canvasH * 0.55);

      for (let i = 0; i < 48; i++) {
        const sx = (((i * 193.7) % 100) / 100) * canvasW;
        const sy = (((i * 317.3) % 66) / 100) * canvasH;
        const twinkle = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(timeSec * 1.8 + i));
        const sr = (1.5 + (i % 3) * 1.1) * s;
        ctx.fillStyle = `rgba(254, 243, 199, ${twinkle * 0.72})`;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'royal-golden':
    case 'royal-rajasthan':
    case 'spiritual-peace':
    case 'luxury-gold': {
      // Royal ornate halo + scalloped mandala arch
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.24)';
      ctx.lineWidth = Math.max(1.5, 2.4 * s);
      ctx.beginPath();
      ctx.arc(canvasW * 0.5, canvasH * 0.46, canvasW * 0.36, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(249, 115, 22, 0.15)';
      ctx.beginPath();
      ctx.arc(canvasW * 0.5, canvasH * 0.46, canvasW * 0.42, 0, Math.PI * 2);
      ctx.stroke();

      if (resolved.id === 'royal-rajasthan') {
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.26)';
        ctx.beginPath();
        ctx.moveTo(canvasW * 0.14, canvasH * 0.9);
        ctx.lineTo(canvasW * 0.14, canvasH * 0.28);
        ctx.quadraticCurveTo(canvasW * 0.5, canvasH * 0.08, canvasW * 0.86, canvasH * 0.28);
        ctx.lineTo(canvasW * 0.86, canvasH * 0.9);
        ctx.stroke();
      }
      break;
    }

    case 'vintage-film': {
      // 35mm celluloid film sprocket borders & subtle projector gate glow
      ctx.fillStyle = 'rgba(8, 6, 4, 0.72)';
      ctx.fillRect(0, 0, canvasW * 0.065, canvasH);
      ctx.fillRect(canvasW * 0.935, 0, canvasW * 0.065, canvasH);
      ctx.fillStyle = 'rgba(254, 243, 199, 0.16)';
      const step = 92 * s;
      const scroll = (timeSec * 35 * s) % step;
      for (let y = -step + scroll; y < canvasH; y += step) {
        ctx.fillRect(14 * s, y, 28 * s, 44 * s);
        ctx.fillRect(canvasW - 42 * s, y, 28 * s, 44 * s);
      }
      break;
    }

    case 'slow-motion-cinematic':
    case 'black-and-white': {
      // Anamorphic cinema letterbox matte top & bottom
      ctx.fillStyle = 'rgba(4, 4, 6, 0.88)';
      ctx.fillRect(0, 0, canvasW, canvasH * 0.075);
      ctx.fillRect(0, canvasH * 0.925, canvasW, canvasH * 0.075);
      break;
    }

    case 'minimal-typography': {
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.24)';
      ctx.lineWidth = Math.max(1, 2 * s);
      ctx.strokeRect(canvasW * 0.08, canvasH * 0.07, canvasW * 0.84, canvasH * 0.86);
      break;
    }

    case 'trending-beat':
    case 'success-mindset': {
      renderMovingLightSweep(ctx, canvasW, canvasH, timeSec, 0.9, '251, 191, 36');
      break;
    }

    default:
      break;
  }
  ctx.restore();
}

function drawSlideWithMotion(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | undefined,
  slide: ReelSlide,
  progress: number,
  canvasW: number,
  canvasH: number,
  alpha = 1,
  offsetY = 0,
  extraScale = 1,
  timeSec = 0,
  fallbackColors: [string, string, string] = ['#141418', '#2a1d10', '#0b0b0e'],
  videoEl?: HTMLVideoElement | null,
  templateId?: ReelTemplateId,
  emotion: ReelEmotion = 'romantic'
): void {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  if (slide.mediaType === 'gradient') {
    drawAnimatedGradientBg(
      ctx,
      canvasW,
      canvasH,
      slide.gradientColors || fallbackColors,
      timeSec,
      templateId,
      emotion
    );
    ctx.restore();
    return;
  }

  const drawSource: CanvasImageSource | null =
    slide.mediaType === 'video' && videoEl && videoEl.readyState >= 2
      ? videoEl
      : img && img.naturalWidth > 0
        ? img
        : null;

  const srcW =
    slide.mediaType === 'video' && videoEl && videoEl.videoWidth > 0
      ? videoEl.videoWidth
      : img?.naturalWidth || 0;
  const srcH =
    slide.mediaType === 'video' && videoEl && videoEl.videoHeight > 0
      ? videoEl.videoHeight
      : img?.naturalHeight || 0;

  if (!drawSource || srcW === 0 || srcH === 0) {
    drawAnimatedGradientBg(
      ctx,
      canvasW,
      canvasH,
      slide.gradientColors || fallbackColors,
      timeSec,
      templateId,
      emotion
    );
    ctx.restore();
    return;
  }

  const eased =
    slide.effect === 'slow-motion'
      ? Math.sin((progress * Math.PI) / 2) * 0.55
      : progress;

  let effectScale = 1;
  let effectOffsetY = 0;
  let fadeOverlayAlpha = 0;

  switch (slide.effect) {
    case 'zoom-in':
      effectScale = 1 + 0.14 * eased;
      break;
    case 'zoom-out':
      effectScale = 1.15 - 0.14 * eased;
      break;
    case 'slow-motion':
      effectScale = 1 + 0.08 * eased;
      break;
    case 'pan-up':
      effectScale = 1.1;
      effectOffsetY = (0.5 - eased) * canvasH * 0.06;
      break;
    case 'fade':
      effectScale = 1.04;
      if (progress < 0.12) {
        fadeOverlayAlpha = 1 - progress / 0.12;
      }
      break;
  }

  const totalZoom = Math.max(1, slide.zoom || 1) * effectScale * extraScale;
  const imgRatio = srcW / srcH;
  const canvasRatio = canvasW / canvasH;

  if (slide.fitMode === 'contain') {
    ctx.save();
    ctx.globalAlpha = alpha * 0.35;
    const bgW = imgRatio > canvasRatio ? canvasH * imgRatio * 1.15 : canvasW * 1.15;
    const bgH = imgRatio > canvasRatio ? canvasH * 1.15 : (canvasW / imgRatio) * 1.15;
    ctx.drawImage(drawSource, (canvasW - bgW) / 2, (canvasH - bgH) / 2 + offsetY, bgW, bgH);
    ctx.fillStyle = 'rgba(10, 7, 16, 0.55)';
    ctx.fillRect(0, offsetY, canvasW, canvasH);
    ctx.restore();
  }

  let drawW: number;
  let drawH: number;

  if (slide.fitMode === 'contain') {
    if (imgRatio > canvasRatio) {
      drawW = canvasW * totalZoom;
      drawH = (canvasW / imgRatio) * totalZoom;
    } else {
      drawH = canvasH * totalZoom;
      drawW = canvasH * imgRatio * totalZoom;
    }
  } else {
    if (imgRatio > canvasRatio) {
      drawH = canvasH * totalZoom;
      drawW = canvasH * imgRatio * totalZoom;
    } else {
      drawW = canvasW * totalZoom;
      drawH = (canvasW / imgRatio) * totalZoom;
    }
  }

  const panPixelX = ((slide.panX || 0) / 100) * canvasW * 0.35;
  const panPixelY = ((slide.panY || 0) / 100) * canvasH * 0.35;

  const drawX = (canvasW - drawW) / 2 + panPixelX;
  const drawY = (canvasH - drawH) / 2 + panPixelY + effectOffsetY + offsetY;

  ctx.drawImage(drawSource, drawX, drawY, drawW, drawH);

  if (fadeOverlayAlpha > 0) {
    ctx.fillStyle = `rgba(10, 7, 16, ${fadeOverlayAlpha * 0.7})`;
    ctx.fillRect(0, offsetY, canvasW, canvasH);
  }

  ctx.restore();
}

function wrapSubtitleWords(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[][] {
  const paragraphs = text.split('\n').map((p) => p.trim()).filter(Boolean);
  const lines: string[][] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    let currentLine: string[] = [];

    for (const word of words) {
      const candidate = [...currentLine, word].join(' ');
      if (currentLine.length > 0 && ctx.measureText(candidate).width > maxWidth) {
        lines.push(currentLine);
        currentLine = [word];
      } else {
        currentLine.push(word);
      }
    }
    if (currentLine.length > 0) {
      lines.push(currentLine);
    }
  }

  return lines;
}

function cleanWordForHighlightMatch(word: string): string {
  return word.replace(/[।,.;:!?"'()[\]—-]/g, '').trim().toLowerCase();
}

// Returns sparse peak strength on strong beats only (skipping every odd beat so lighting never strobes)
function getSparseBeatStrength(beatTimes: number[] | undefined, timeSec: number): number {
  if (!beatTimes || beatTimes.length === 0) return 0;
  let best = 0;
  for (let i = 0; i < beatTimes.length; i += 2) {
    const diff = timeSec - beatTimes[i];
    if (diff >= 0 && diff < 0.26) {
      const s = 1 - diff / 0.26;
      if (s > best) best = s;
    }
  }
  return best;
}

function renderSubtitleCue(
  ctx: CanvasRenderingContext2D,
  cue: SubtitleCue,
  timeSec: number,
  project: ReelProject,
  canvasW: number,
  canvasH: number,
  beatStrength: number
): void {
  const style = project.subtitleStyle;
  const vfx = project.visualEffects;
  const scaleFactor = canvasW / 1080;
  const fontSize = Math.round(Math.max(30, style.fontSize) * scaleFactor);
  const lineHeight = Math.round(fontSize * 1.56);
  const anim: TextAnimationStyle = cue.animation || style.animation || 'glow';
  const animSpeed = Math.max(0.5, Math.min(2.0, style.animationSpeed || 1));
  const chosenFont = cue.fontFamily || style.fontFamily || 'Tiro Devanagari Hindi';
  const textColor = cue.textColor || style.textColor || '#FFFFFF';
  const glowColor = style.glowColor || EMOTION_PRESETS[cue.emotion || project.emotion || 'romantic'].glowColor;

  const cueDuration = Math.max(0.8, cue.endTime - cue.startTime);
  const elapsed = Math.max(0, timeSec - cue.startTime);
  const remaining = Math.max(0, cue.endTime - timeSec);
  const progress = Math.min(1, elapsed / cueDuration);

  const fadeWindow = Math.min(0.45, cueDuration * 0.25) / animSpeed;
  let cueAlpha = 1;
  if (elapsed < fadeWindow) cueAlpha = Math.max(0, elapsed / fadeWindow);
  else if (remaining < fadeWindow) cueAlpha = Math.max(0, remaining / fadeWindow);

  let yOffsetAnim = 0;
  let textScale = 1;
  let blurRevealPx = 0;

  if (anim === 'line-by-line' || anim === 'fade') {
    yOffsetAnim = elapsed < fadeWindow ? (1 - elapsed / fadeWindow) * 24 * scaleFactor : 0;
  } else if (anim === 'floating') {
    yOffsetAnim = Math.sin(timeSec * 1.9 * animSpeed) * 11 * scaleFactor;
  } else if (anim === 'cinematic-zoom') {
    textScale = 0.92 + Math.min(1, progress * 1.2) * 0.14;
  } else if (anim === 'blur-reveal') {
    const t = Math.min(1, elapsed / (0.55 / animSpeed));
    blurRevealPx = (1 - t) * 12 * scaleFactor;
    textScale = 1.08 - 0.08 * t;
  } else if (anim === '3d-pop') {
    const enter = Math.min(1, elapsed / (0.28 / animSpeed));
    textScale = 0.72 + Math.sin(enter * (Math.PI / 2)) * 0.31;
    if (enter >= 1) textScale = 1.0;
  } else if (anim === 'beat-sync') {
    textScale = 1 + beatStrength * 0.075;
  } else if (elapsed < 0.24) {
    yOffsetAnim = (1 - elapsed / 0.24) * 14 * scaleFactor;
  }

  ctx.save();
  ctx.globalAlpha = cueAlpha;
  if (blurRevealPx > 0.3 && 'filter' in ctx) {
    ctx.filter = `blur(${blurRevealPx.toFixed(1)}px)`;
  }
  ctx.font = `600 ${fontSize}px "${chosenFont}", "Noto Sans Devanagari", "Mukta", sans-serif`;
  ctx.textBaseline = 'middle';

  const safeMaxWidth = canvasW * 0.78;
  const wrappedLines = wrapSubtitleWords(ctx, cue.text, safeMaxWidth);
  if (wrappedLines.length === 0) {
    ctx.restore();
    return;
  }

  const clampedVertPct = Math.max(20, Math.min(76, style.verticalPosition));
  const blockHeight = wrappedLines.length * lineHeight;
  const centerY = (clampedVertPct / 100) * canvasH + yOffsetAnim;
  const align = style.textAlign || 'center';

  ctx.translate(canvasW / 2, centerY);
  ctx.scale(textScale, textScale);
  ctx.translate(-canvasW / 2, -centerY);

  const firstLineY = centerY - blockHeight / 2 + lineHeight / 2;

  if (style.backdropOpacity > 0) {
    let widestLine = 0;
    for (const lineWords of wrappedLines) {
      const w = ctx.measureText(lineWords.join(' ')).width;
      if (w > widestLine) widestLine = w;
    }
    const padX = 36 * scaleFactor;
    const padY = 28 * scaleFactor;
    const boxW = Math.min(canvasW * 0.88, widestLine + padX * 2);
    const boxH = blockHeight + padY * 1.5;
    const boxX = (canvasW - boxW) / 2;
    const boxY = centerY - boxH / 2;
    const radius = 22 * scaleFactor;

    ctx.fillStyle = `rgba(10, 7, 16, ${(style.backdropOpacity / 100) * 0.82})`;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, radius);
    ctx.fill();
  }

  const highlightSet = new Set(
    (cue.highlightWords || '')
      .split(/[,،\n]+/)
      .map((w) => cleanWordForHighlightMatch(w))
      .filter(Boolean)
  );

  const totalWords = wrappedLines.reduce((sum, l) => sum + l.length, 0);
  const revealedWordsCount =
    anim === 'word-by-word'
      ? Math.max(1, Math.ceil(Math.min(1, progress * 1.28 * animSpeed) * totalWords))
      : totalWords;

  const fullTextStr = wrappedLines.map((l) => l.join(' ')).join(' ');
  const fullGraphemes = segmentDevanagariGraphemes(fullTextStr);
  const totalChars = fullGraphemes.length;
  const revealedCharsCount =
    anim === 'typewriter' || anim === 'letter-by-letter'
      ? Math.max(1, Math.ceil(Math.min(1, progress * 1.32 * animSpeed) * totalChars))
      : totalChars;

  const shadowAlpha = Math.max(0, Math.min(1, style.shadowIntensity / 100));
  if (anim === 'glow' || anim === 'glow-breathing' || vfx?.glowBreathing) {
    const pulse = 0.68 + Math.sin(timeSec * 2.8) * 0.32;
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = (anim === 'glow-breathing' ? 36 : 28) * scaleFactor * pulse;
    ctx.shadowOffsetY = 0;
  } else if (anim === 'neon') {
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 34 * scaleFactor;
    ctx.shadowOffsetY = 0;
  } else if (anim === '3d-pop') {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
    ctx.shadowBlur = 6 * scaleFactor;
    ctx.shadowOffsetX = 4 * scaleFactor;
    ctx.shadowOffsetY = 6 * scaleFactor;
  } else {
    ctx.shadowColor = `rgba(0, 0, 0, ${shadowAlpha * 0.92})`;
    ctx.shadowBlur = 16 * scaleFactor * shadowAlpha;
    ctx.shadowOffsetY = 3 * scaleFactor * shadowAlpha;
  }

  let runningWordIdx = 0;
  let runningCharIdx = 0;

  wrappedLines.forEach((words, lineIdx) => {
    const fullLineText = words.join(' ');
    const lineWidth = ctx.measureText(fullLineText).width;
    let cursorX =
      align === 'left'
        ? canvasW * 0.1
        : align === 'right'
          ? canvasW * 0.9 - lineWidth
          : (canvasW - lineWidth) / 2;

    const lineY = firstLineY + lineIdx * lineHeight;
    const spaceWidth = ctx.measureText(' ').width;

    if (anim === 'typewriter' || anim === 'letter-by-letter') {
      const graphemes = segmentDevanagariGraphemes(fullLineText);
      const remainingToShow = Math.max(0, revealedCharsCount - runningCharIdx);
      const visible = graphemes.slice(0, remainingToShow).join('');
      runningCharIdx += graphemes.length + 1;

      if (visible) {
        ctx.fillStyle = textColor;
        ctx.fillText(visible, cursorX, lineY);
        if (anim === 'typewriter' && remainingToShow < graphemes.length && Math.floor(timeSec * 3) % 2 === 0) {
          const vw = ctx.measureText(visible).width;
          ctx.fillStyle = glowColor;
          ctx.fillRect(cursorX + vw + 4 * scaleFactor, lineY - fontSize * 0.48, 3 * scaleFactor, fontSize * 0.96);
        }
      }
      return;
    }

    // Subtle text floor reflection beneath last line when text-shine or visualEffects.textReflection enabled
    if ((anim === 'text-shine' || vfx?.textReflection) && lineIdx === wrappedLines.length - 1) {
      ctx.save();
      ctx.translate(cursorX + lineWidth / 2, lineY + fontSize * 0.85);
      ctx.scale(1, -0.35);
      ctx.globalAlpha = cueAlpha * 0.18;
      ctx.fillStyle = style.highlightColor || glowColor;
      ctx.fillText(fullLineText, -lineWidth / 2, 0);
      ctx.restore();
    }

    words.forEach((word, wIdx) => {
      const showWord = runningWordIdx < revealedWordsCount;
      runningWordIdx++;
      if (!showWord) {
        cursorX += ctx.measureText(word).width + (wIdx < words.length - 1 ? spaceWidth : 0);
        return;
      }

      const cleaned = cleanWordForHighlightMatch(word);
      const isHighlighted = cleaned.length > 0 && highlightSet.has(cleaned);
      const fillCol = isHighlighted ? style.highlightColor : textColor;

      if (anim === '3d-pop') {
        ctx.fillStyle = 'rgba(24, 16, 40, 0.85)';
        ctx.fillText(word, cursorX + 3 * scaleFactor, lineY + 4 * scaleFactor);
      }

      if (anim === 'neon') {
        ctx.save();
        ctx.strokeStyle = glowColor;
        ctx.lineWidth = Math.max(1.5, 4 * scaleFactor);
        ctx.strokeText(word, cursorX, lineY);
        ctx.restore();
      }

      if (anim === 'text-shine' || anim === 'light-sweep') {
        const wWidth = ctx.measureText(word).width;
        const shinePos = (timeSec * 0.9 + wIdx * 0.15) % 1.6 - 0.3;
        const grad = ctx.createLinearGradient(cursorX, lineY, cursorX + wWidth, lineY);
        grad.addColorStop(0, fillCol);
        grad.addColorStop(Math.max(0, Math.min(1, shinePos - 0.15)), fillCol);
        grad.addColorStop(Math.max(0, Math.min(1, shinePos)), '#FFFFFF');
        grad.addColorStop(Math.max(0, Math.min(1, shinePos + 0.15)), style.highlightColor || '#FDE68A');
        grad.addColorStop(1, fillCol);
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = fillCol;
      }
      ctx.fillText(word, cursorX, lineY);

      if (anim === 'glow' || anim === 'glow-breathing') {
        ctx.save();
        ctx.globalAlpha = cueAlpha * 0.42;
        ctx.fillText(word, cursorX, lineY);
        ctx.restore();
      }

      cursorX += ctx.measureText(word).width + (wIdx < words.length - 1 ? spaceWidth : 0);
    });
  });

  if ((anim === 'particle-reveal' || anim === 'light-sweep' || vfx?.lightSweep) && progress < 0.72) {
    const sweep = progress / 0.72;
    const sweepX = canvasW * 0.1 + canvasW * 0.8 * sweep;
    const shimmer = ctx.createRadialGradient(sweepX, centerY, 0, sweepX, centerY, 130 * scaleFactor);
    shimmer.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
    shimmer.addColorStop(0.5, `${glowColor}66`);
    shimmer.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = shimmer;
    ctx.fillRect(sweepX - 135 * scaleFactor, centerY - blockHeight, 270 * scaleFactor, blockHeight * 2);
  }

  ctx.restore();
}

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutQuad(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

function renderKineticLinePerformance(
  ctx: CanvasRenderingContext2D,
  line: LineKineticPlan,
  timeSec: number,
  project: ReelProject,
  canvasW: number,
  canvasH: number,
  beatStrength: number
): void {
  const style = project.subtitleStyle;
  const vfx = project.visualEffects;
  const sf = canvasW / 1080;
  const baseFontSize = Math.round(Math.max(30, style.fontSize) * sf);
  const lineHeight = Math.round(baseFontSize * 1.62);
  const chosenFont = style.fontFamily || 'Tiro Devanagari Hindi';
  const preset = EMOTION_PRESETS[line.emotion] || EMOTION_PRESETS.romantic;

  const activeStart = line.startTime + line.visualSilenceBefore;
  const activeEnd = line.endTime - line.visualSilenceAfter;
  if (timeSec < activeStart - 0.05 || timeSec > line.endTime) return;

  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${baseFontSize}px "${chosenFont}", "Noto Sans Devanagari", "Mukta", sans-serif`;

  const maxLineWidth = canvasW * 0.8;
  const spaceW = ctx.measureText(' ').width * 1.15;

  const rows: WordKineticPlan[][] = [];
  let currentRow: WordKineticPlan[] = [];
  let currentRowW = 0;

  for (const wPlan of line.words) {
    const fSize = Math.round(baseFontSize * (wPlan.fontScale || 1));
    ctx.font = `${wPlan.importance === 'anchor' ? 700 : 600} ${fSize}px "${chosenFont}", "Noto Sans Devanagari", "Mukta", sans-serif`;
    const wWidth = ctx.measureText(wPlan.word).width;
    const needed = currentRow.length > 0 ? spaceW + wWidth : wWidth;
    if (currentRow.length > 0 && currentRowW + needed > maxLineWidth) {
      rows.push(currentRow);
      currentRow = [wPlan];
      currentRowW = wWidth;
    } else {
      currentRow.push(wPlan);
      currentRowW += needed;
    }
  }
  if (currentRow.length > 0) rows.push(currentRow);

  const clampedVertPct = Math.max(22, Math.min(75, style.verticalPosition));
  const blockH = rows.length * lineHeight;
  const blockCenterY = (clampedVertPct / 100) * canvasH;
  const firstRowY = blockCenterY - blockH / 2 + lineHeight / 2;

  if (style.backdropOpacity > 0) {
    const alphaIn = easeOutCubic((timeSec - activeStart) / 0.35);
    const alphaOut =
      timeSec > activeEnd
        ? Math.max(0, 1 - (timeSec - activeEnd) / Math.max(0.18, line.visualSilenceAfter))
        : 1;
    const padY = 30 * sf;
    const boxW = canvasW * 0.88;
    const boxH = blockH + padY * 1.4;
    ctx.save();
    ctx.globalAlpha = alphaIn * alphaOut;
    ctx.fillStyle = `rgba(8, 5, 16, ${(style.backdropOpacity / 100) * 0.58})`;
    ctx.beginPath();
    ctx.roundRect((canvasW - boxW) / 2, blockCenterY - boxH / 2, boxW, boxH, 24 * sf);
    ctx.fill();
    ctx.restore();
  }

  rows.forEach((rowWords, rIdx) => {
    const widths = rowWords.map((wp) => {
      const fSize = Math.round(baseFontSize * (wp.fontScale || 1));
      ctx.font = `${wp.importance === 'anchor' ? 700 : 600} ${fSize}px "${chosenFont}", "Noto Sans Devanagari", "Mukta", sans-serif`;
      return ctx.measureText(wp.word).width;
    });
    const totalRowW =
      widths.reduce((acc, v) => acc + v, 0) + Math.max(0, rowWords.length - 1) * spaceW;
    const align = style.textAlign || 'center';
    let cursorX =
      align === 'left'
        ? canvasW * 0.1
        : align === 'right'
          ? canvasW * 0.9 - totalRowW
          : (canvasW - totalRowW) / 2;
    const rowY = firstRowY + rIdx * lineHeight;

    rowWords.forEach((wp, idx) => {
      const wWidth = widths[idx];
      const baseWordX = cursorX + wWidth / 2;
      const baseWordY = rowY;
      cursorX += wWidth + (idx < rowWords.length - 1 ? spaceW : 0);

      const enterStart = wp.startTime + (wp.delay || 0);
      if (timeSec < enterStart) return;

      const animDur = Math.max(0.18, wp.animDuration || 0.55);
      const rawEnterT = (timeSec - enterStart) / animDur;
      const enterT = easeOutCubic(rawEnterT);
      const inv = 1 - enterT;

      const exitDur = Math.min(0.5, Math.max(0.2, line.visualSilenceAfter + 0.18));
      const exitStart = Math.max(enterStart + 0.25, wp.endTime - exitDur * 0.5);
      const exitT =
        wp.exitType === 'hold' || timeSec < exitStart
          ? 0
          : easeInOutQuad((timeSec - exitStart) / exitDur);

      let dx = (wp.offsetX || 0) * sf * inv;
      let dy = (wp.offsetY || 0) * sf * inv;
      let rotDeg = (wp.rotationDeg || 0) * inv;
      let scale =
        wp.stillHold || wp.motionType === 'still'
          ? wp.scaleTo || 1
          : (wp.scaleFrom ?? 1) + ((wp.scaleTo ?? 1) - (wp.scaleFrom ?? 1)) * enterT;
      let alpha = (wp.opacityPeak ?? 1) * (wp.stillHold ? Math.min(1, rawEnterT * 2.5) : enterT);
      let blurPx = (wp.blurFromPx || 0) * sf * inv;

      switch (wp.motionType) {
        case 'soft-reveal':
          dy += 18 * sf * inv;
          break;
        case 'flowing-drift':
          dx += -34 * sf * inv;
          dy += Math.sin(timeSec * 1.6 + wp.wordIndex) * 5 * sf;
          rotDeg += -2.5 * inv;
          break;
        case 'float':
          dy += 14 * sf * inv + Math.sin(timeSec * 1.7 + wp.wordIndex * 0.9) * 8 * sf;
          break;
        case 'fall':
          dy += -46 * sf * inv;
          break;
        case 'break':
          dx += (wp.wordIndex % 2 === 0 ? -18 : 18) * sf * inv;
          rotDeg += (wp.wordIndex % 2 === 0 ? -6 : 6) * inv;
          scale += 0.18 * inv;
          break;
        case 'zoom-in':
          scale *= 0.72 + 0.28 * enterT;
          break;
        case 'zoom-out':
          scale *= 1.38 - 0.38 * enterT;
          break;
        case 'slide-up':
          dy += 34 * sf * inv;
          break;
        case 'slide-left':
          dx += 48 * sf * inv;
          break;
        case 'slide-right':
          dx -= 48 * sf * inv;
          break;
        case 'sway':
          dx += Math.sin(timeSec * 1.4 + wp.wordIndex * 0.7) * 9 * sf;
          rotDeg += Math.sin(timeSec * 1.2 + wp.wordIndex * 0.7) * 2.4;
          break;
        case 'blur-focus':
          blurPx = Math.max(blurPx, 11 * sf * inv);
          break;
        case 'vanish':
          alpha *= Math.max(0.25, 1 - Math.max(0, timeSec - (enterStart + animDur)) * 0.4);
          break;
        case 'beat-pulse':
          scale *= 1 + (wp.beatSynced ? beatStrength * 0.11 : beatStrength * 0.05);
          break;
        case 'still':
        case 'fade':
        case 'type-reveal':
        case 'letter-reveal':
          break;
      }

      if (inv > 0.001) {
        if (wp.motionPath === 'arc-up') dy -= Math.sin(enterT * Math.PI) * 26 * sf;
        else if (wp.motionPath === 'arc-down') dy += Math.sin(enterT * Math.PI) * 26 * sf;
        else if (wp.motionPath === 'wave') dx += Math.sin(enterT * Math.PI * 2) * 16 * sf;
        else if (wp.motionPath === 'spiral-soft') {
          dx += Math.cos(enterT * Math.PI * 2) * 20 * sf * inv;
          dy += Math.sin(enterT * Math.PI * 2) * 14 * sf * inv;
        }
      }

      if (wp.depthZ) {
        scale *= 1 + wp.depthZ * 0.06;
        dx += wp.depthZ * Math.sin(timeSec * 0.8) * 6 * sf;
      }

      if (exitT > 0) {
        alpha *= 1 - exitT;
        if (wp.exitType === 'float-up') dy -= 32 * sf * exitT;
        else if (wp.exitType === 'sink') dy += 36 * sf * exitT;
        else if (wp.exitType === 'drift-out') dx += 44 * sf * exitT;
        else if (wp.exitType === 'blur-out') blurPx += 10 * sf * exitT;
        else if (wp.exitType === 'shatter') {
          dx += (wp.wordIndex % 2 === 0 ? -38 : 38) * sf * exitT;
          dy += (22 + (wp.wordIndex % 3) * 14) * sf * exitT;
          rotDeg += (wp.wordIndex % 2 === 0 ? -12 : 12) * exitT;
        } else if (wp.exitType === 'shrink') {
          scale *= 1 - 0.35 * exitT;
        }
      }

      if (alpha <= 0.01) return;

      const fSize = Math.round(baseFontSize * (wp.fontScale || 1));
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.font = `${wp.importance === 'anchor' ? 700 : 600} ${fSize}px "${chosenFont}", "Noto Sans Devanagari", "Mukta", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (blurPx > 0.4 && 'filter' in ctx) {
        ctx.filter = `blur(${Math.min(14, blurPx).toFixed(1)}px)`;
      }

      ctx.translate(baseWordX + dx, baseWordY + dy);
      if (Math.abs(rotDeg) > 0.05) {
        ctx.rotate((rotDeg * Math.PI) / 180);
      }
      ctx.scale(scale, scale);

      if (wp.motionType === 'type-reveal' && enterT < 0.99) {
        ctx.beginPath();
        ctx.rect(-wWidth * 0.56, -fSize * 0.95, wWidth * 1.12 * enterT, fSize * 1.9);
        ctx.clip();
      }

      let renderWordText = wp.word;
      if (wp.motionType === 'letter-reveal' && enterT < 0.99) {
        const clusters = segmentDevanagariGraphemes(wp.word);
        const visibleCount = Math.max(1, Math.ceil(enterT * clusters.length));
        renderWordText = clusters.slice(0, visibleCount).join('');
      }

      if (wp.importance === 'anchor') {
        const glowCol = wp.colorOverride || style.glowColor || preset.glowColor;
        const breathe = vfx?.glowBreathing ? 0.78 + Math.sin(timeSec * 2.8) * 0.25 : 1;
        ctx.shadowColor = glowCol;
        ctx.shadowBlur = 22 * sf * breathe;
        ctx.shadowOffsetY = 0;
      } else {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
        ctx.shadowBlur = 12 * sf;
        ctx.shadowOffsetY = 3 * sf;
      }

      ctx.fillStyle = wp.colorOverride || style.textColor || preset.textColor;
      ctx.fillText(renderWordText, 0, 0);

      if (vfx?.textReflection && rIdx === rows.length - 1) {
        ctx.save();
        ctx.translate(0, fSize * 0.78);
        ctx.scale(1, -0.32);
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha)) * 0.18;
        ctx.fillText(renderWordText, 0, 0);
        ctx.restore();
      }

      if (wp.motionType === 'break' && enterT < 0.7) {
        ctx.strokeStyle = `${wp.colorOverride || '#FB7185'}88`;
        ctx.lineWidth = Math.max(1, 1.8 * sf);
        ctx.beginPath();
        ctx.moveTo(-wWidth * 0.35 * inv, -fSize * 0.45);
        ctx.lineTo(wWidth * 0.3 * inv, fSize * 0.45);
        ctx.stroke();
      }

      ctx.restore();
    });
  });

  ctx.restore();
}

function drawSafeZoneGuides(ctx: CanvasRenderingContext2D, canvasW: number, canvasH: number): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
  ctx.lineWidth = Math.max(1.5, (canvasW / 1080) * 2.5);
  ctx.setLineDash([8, 6]);

  const left = canvasW * 0.08;
  const top = canvasH * 0.14;
  const rightMargin = canvasW * 0.15;
  const bottomMargin = canvasH * 0.21;

  ctx.strokeRect(left, top, canvasW - left - rightMargin, canvasH - top - bottomMargin);

  ctx.fillStyle = 'rgba(251, 191, 36, 0.85)';
  ctx.font = `500 ${Math.round((canvasW / 1080) * 22)}px "DM Sans", sans-serif`;
  ctx.fillText('Reels / Shorts Safe Area', left + 12, top + 28);
  ctx.restore();
}

export function renderReelFrame(
  ctx: CanvasRenderingContext2D,
  project: ReelProject,
  imageCache: ImageBitmapCache,
  timeSec: number,
  isExporting = false,
  bgVideoEl?: HTMLVideoElement | null
): void {
  const canvasW = ctx.canvas.width;
  const canvasH = ctx.canvas.height;
  const vfx = project.visualEffects;

  ctx.fillStyle = '#0a0710';
  ctx.fillRect(0, 0, canvasW, canvasH);

  const activeKineticLine =
    project.kineticPlan && project.kineticPlan.length > 0
      ? project.kineticPlan.find((kl) => timeSec >= kl.startTime && timeSec <= kl.endTime)
      : undefined;
  const activeCue = project.subtitles.find((c) => timeSec >= c.startTime && timeSec <= c.endTime);
  const activeEmotion: ReelEmotion =
    activeKineticLine?.emotion || activeCue?.emotion || project.emotion || 'romantic';
  const preset = EMOTION_PRESETS[activeEmotion] || EMOTION_PRESETS.romantic;
  const effectIntensity01 = Math.max(
    0,
    Math.min(
      1,
      (activeKineticLine?.effectIntensity ??
        activeCue?.effectIntensity ??
        project.effectIntensity ??
        preset.effectIntensity) / 100
    )
  );
  const particleType =
    activeKineticLine?.particleType || activeCue?.particleType || project.particleType || preset.particleType;
  const beatStrength = getSparseBeatStrength(project.music.beatTimes, timeSec);

  const useCameraTransform = Boolean(activeKineticLine);
  if (useCameraTransform && activeKineticLine) {
    const kDur = Math.max(0.5, activeKineticLine.endTime - activeKineticLine.startTime);
    const kProg = Math.max(0, Math.min(1, (timeSec - activeKineticLine.startTime) / kDur));
    const camZoom =
      activeKineticLine.cameraZoomFrom +
      (activeKineticLine.cameraZoomTo - activeKineticLine.cameraZoomFrom) * kProg;
    const camPanX = activeKineticLine.cameraPanX * (canvasW / 1080) * kProg;
    const camPanY = activeKineticLine.cameraPanY * (canvasH / 1920) * kProg;
    ctx.save();
    ctx.translate(canvasW / 2 + camPanX, canvasH / 2 + camPanY);
    ctx.scale(camZoom, camZoom);
    ctx.translate(-canvasW / 2, -canvasH / 2);
  }

  const active = findSlideAtTime(project.slides, timeSec);

  if (!active) {
    drawAnimatedGradientBg(
      ctx,
      canvasW,
      canvasH,
      preset.gradientColors,
      timeSec,
      project.reelTemplate,
      activeEmotion
    );
  } else {
    const currImg = imageCache.getSync(active.currentSlide.imageUrl);

    if (active.prevSlide && active.transitionProgress !== null) {
      const t = active.transitionProgress;
      const prevImg = imageCache.getSync(active.prevSlide.imageUrl);
      const trans = activeKineticLine?.sceneTransition || active.currentSlide.transition;

      if (trans === 'slide-up') {
        drawSlideWithMotion(ctx, prevImg, active.prevSlide, 1, canvasW, canvasH, 1 - t * 0.4, -t * canvasH * 0.18, 1, timeSec, preset.gradientColors, bgVideoEl, project.reelTemplate, activeEmotion);
        drawSlideWithMotion(ctx, currImg, active.currentSlide, active.currentProgress, canvasW, canvasH, 1, (1 - t) * canvasH, 1, timeSec, preset.gradientColors, bgVideoEl, project.reelTemplate, activeEmotion);
      } else if (trans === 'zoom-dissolve') {
        drawSlideWithMotion(ctx, prevImg, active.prevSlide, 1, canvasW, canvasH, 1 - t, 0, 1 + t * 0.18, timeSec, preset.gradientColors, bgVideoEl, project.reelTemplate, activeEmotion);
        drawSlideWithMotion(ctx, currImg, active.currentSlide, active.currentProgress, canvasW, canvasH, t, 0, 1.12 - t * 0.12, timeSec, preset.gradientColors, bgVideoEl, project.reelTemplate, activeEmotion);
      } else if (trans === 'soft-flash') {
        drawSlideWithMotion(
          ctx,
          t < 0.5 ? prevImg : currImg,
          t < 0.5 ? active.prevSlide : active.currentSlide,
          t < 0.5 ? 1 : active.currentProgress,
          canvasW,
          canvasH,
          1,
          0,
          1,
          timeSec,
          preset.gradientColors,
          bgVideoEl,
          project.reelTemplate,
          activeEmotion
        );
        const flashAlpha = (1 - Math.abs(t - 0.5) * 2) * 0.48;
        ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha})`;
        ctx.fillRect(0, 0, canvasW, canvasH);
      } else {
        drawSlideWithMotion(ctx, prevImg, active.prevSlide, 1, canvasW, canvasH, 1, 0, 1, timeSec, preset.gradientColors, bgVideoEl, project.reelTemplate, activeEmotion);
        drawSlideWithMotion(ctx, currImg, active.currentSlide, active.currentProgress, canvasW, canvasH, t, 0, 1, timeSec, preset.gradientColors, bgVideoEl, project.reelTemplate, activeEmotion);
      }
    } else {
      drawSlideWithMotion(ctx, currImg, active.currentSlide, active.currentProgress, canvasW, canvasH, 1, 0, 1, timeSec, preset.gradientColors, bgVideoEl, project.reelTemplate, activeEmotion);
    }
  }

  if (useCameraTransform) {
    ctx.restore();
  }

  // Subtle sparse peak beat flash (never strobes every beat)
  if (
    beatStrength > 0.45 &&
    (activeEmotion === 'attitude' || activeEmotion === 'motivation' || activeEmotion === 'motivational' || activeEmotion === 'anger')
  ) {
    ctx.fillStyle = `rgba(255, 255, 255, ${(beatStrength - 0.45) * 0.11 * effectIntensity01})`;
    ctx.fillRect(0, 0, canvasW, canvasH);
  }

  // Emotion Cinematic Lighting Overlay
  renderEmotionLightingOverlay(
    ctx,
    canvasW,
    canvasH,
    activeEmotion,
    effectIntensity01,
    timeSec,
    activeKineticLine?.lightingColor || activeCue?.lightingColor
  );

  // Reusable user-toggled lighting effects
  if (vfx?.lightSweep) {
    renderMovingLightSweep(ctx, canvasW, canvasH, timeSec, effectIntensity01);
  }
  if (vfx?.lightRays || vfx?.lensFlare) {
    renderLightRaysAndFlare(
      ctx,
      canvasW,
      canvasH,
      timeSec,
      effectIntensity01,
      Boolean(vfx.lightRays),
      Boolean(vfx.lensFlare)
    );
  }

  // Contrast scrim for crisp Devanagari legibility
  const scrim = ctx.createLinearGradient(0, 0, 0, canvasH);
  scrim.addColorStop(0, 'rgba(8, 5, 14, 0.36)');
  scrim.addColorStop(0.32, 'rgba(8, 5, 14, 0.05)');
  scrim.addColorStop(0.58, 'rgba(8, 5, 14, 0.28)');
  scrim.addColorStop(1, 'rgba(8, 5, 14, 0.78)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, canvasW, canvasH);

  // Emotion Particles Engine
  renderParticleEffects(ctx, canvasW, canvasH, particleType, effectIntensity01, timeSec, beatStrength);

  // Animated Hindi / Hinglish Shayari Text (Word-level Kinetic Director takes priority when generated)
  if (activeKineticLine) {
    renderKineticLinePerformance(
      ctx,
      activeKineticLine,
      timeSec,
      project,
      canvasW,
      canvasH,
      beatStrength
    );
  } else if (activeCue) {
    renderSubtitleCue(ctx, activeCue, timeSec, project, canvasW, canvasH, beatStrength);
  }

  // Subtle ReelSuno watermark
  if (project.showBranding !== false) {
    const brandScale = canvasW / 1080;
    const brandFontSize = Math.round(28 * brandScale);
    const brandY = canvasH * 0.088;
    ctx.save();
    ctx.font = `700 ${brandFontSize}px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
    ctx.shadowBlur = 10 * brandScale;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.fillText('ReelSuno', canvasW / 2, brandY);
    ctx.restore();
  }

  if (!isExporting && project.subtitleStyle.showSafeZoneGuide) {
    drawSafeZoneGuides(ctx, canvasW, canvasH);
  }

  if (timeSec < 0.35) {
    ctx.fillStyle = `rgba(8, 5, 14, ${1 - timeSec / 0.35})`;
    ctx.fillRect(0, 0, canvasW, canvasH);
  } else if (timeSec > project.duration - 0.5) {
    const outProgress = (timeSec - (project.duration - 0.5)) / 0.5;
    ctx.fillStyle = `rgba(8, 5, 14, ${Math.max(0, Math.min(1, outProgress))})`;
    ctx.fillRect(0, 0, canvasW, canvasH);
  }
}
