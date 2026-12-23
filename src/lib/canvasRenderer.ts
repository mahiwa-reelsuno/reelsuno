import type { ReelProject, ReelSlide, SubtitleCue } from '../types/reel';

export class ImageBitmapCache {
  private map = new Map<string, HTMLImageElement>();

  async preloadProjectSlides(slides: ReelSlide[]): Promise<void> {
    await Promise.all(
      slides.map((slide) =>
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

function drawSlideWithMotion(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | undefined,
  slide: ReelSlide,
  progress: number,
  canvasW: number,
  canvasH: number,
  alpha = 1,
  offsetY = 0,
  extraScale = 1
): void {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  if (!img || img.naturalWidth === 0) {
    const grad = ctx.createLinearGradient(0, 0, canvasW, canvasH);
    grad.addColorStop(0, '#160d29');
    grad.addColorStop(0.5, '#291548');
    grad.addColorStop(1, '#0c0814');
    ctx.fillStyle = grad;
    ctx.fillRect(0, offsetY, canvasW, canvasH);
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
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const canvasRatio = canvasW / canvasH;

  if (slide.fitMode === 'contain') {
    ctx.save();
    ctx.globalAlpha = alpha * 0.35;
    const bgW = imgRatio > canvasRatio ? canvasH * imgRatio * 1.15 : canvasW * 1.15;
    const bgH = imgRatio > canvasRatio ? canvasH * 1.15 : (canvasW / imgRatio) * 1.15;
    ctx.drawImage(img, (canvasW - bgW) / 2, (canvasH - bgH) / 2 + offsetY, bgW, bgH);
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

  ctx.drawImage(img, drawX, drawY, drawW, drawH);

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

function renderSubtitleCue(
  ctx: CanvasRenderingContext2D,
  cue: SubtitleCue,
  timeSec: number,
  project: ReelProject,
  canvasW: number,
  canvasH: number
): void {
  const style = project.subtitleStyle;
  const scaleFactor = canvasW / 1080;
  const fontSize = Math.round(Math.max(28, style.fontSize) * scaleFactor);
  const lineHeight = Math.round(fontSize * 1.44);

  const elapsed = timeSec - cue.startTime;
  const remaining = cue.endTime - timeSec;
  let cueAlpha = 1;
  if (elapsed < 0.22) cueAlpha = Math.max(0, elapsed / 0.22);
  else if (remaining < 0.22) cueAlpha = Math.max(0, remaining / 0.22);

  const yOffsetAnim = elapsed < 0.22 ? (1 - elapsed / 0.22) * 14 * scaleFactor : 0;

  ctx.save();
  ctx.globalAlpha = cueAlpha;
  ctx.font = `600 ${fontSize}px "${style.fontFamily}", "Noto Sans Devanagari", sans-serif`;
  ctx.textBaseline = 'middle';

  const safeMaxWidth = canvasW * 0.78;
  const wrappedLines = wrapSubtitleWords(ctx, cue.text, safeMaxWidth);
  if (wrappedLines.length === 0) {
    ctx.restore();
    return;
  }

  const clampedVertPct = Math.max(18, Math.min(76, style.verticalPosition));
  const blockHeight = wrappedLines.length * lineHeight;
  const centerY = (clampedVertPct / 100) * canvasH + yOffsetAnim;
  const firstLineY = centerY - blockHeight / 2 + lineHeight / 2;

  if (style.backdropOpacity > 0) {
    let widestLine = 0;
    for (const lineWords of wrappedLines) {
      const w = ctx.measureText(lineWords.join(' ')).width;
      if (w > widestLine) widestLine = w;
    }
    const padX = 32 * scaleFactor;
    const padY = 20 * scaleFactor;
    const boxW = Math.min(canvasW * 0.86, widestLine + padX * 2);
    const boxH = blockHeight + padY * 1.4;
    const boxX = (canvasW - boxW) / 2;
    const boxY = centerY - boxH / 2;
    const radius = 18 * scaleFactor;

    ctx.fillStyle = `rgba(10, 7, 16, ${(style.backdropOpacity / 100) * 0.85})`;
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

  const shadowAlpha = Math.max(0, Math.min(1, style.shadowIntensity / 100));
  ctx.shadowColor = `rgba(0, 0, 0, ${shadowAlpha * 0.92})`;
  ctx.shadowBlur = 16 * scaleFactor * shadowAlpha;
  ctx.shadowOffsetY = 3 * scaleFactor * shadowAlpha;

  wrappedLines.forEach((words, lineIdx) => {
    const fullLineText = words.join(' ');
    const lineWidth = ctx.measureText(fullLineText).width;
    let cursorX = (canvasW - lineWidth) / 2;
    const lineY = firstLineY + lineIdx * lineHeight;
    const spaceWidth = ctx.measureText(' ').width;

    words.forEach((word, wIdx) => {
      const cleaned = cleanWordForHighlightMatch(word);
      const isHighlighted = cleaned.length > 0 && highlightSet.has(cleaned);
      ctx.fillStyle = isHighlighted ? style.highlightColor : style.textColor;
      ctx.fillText(word, cursorX, lineY);
      cursorX += ctx.measureText(word).width + (wIdx < words.length - 1 ? spaceWidth : 0);
    });
  });

  ctx.restore();
}

function drawSafeZoneGuides(ctx: CanvasRenderingContext2D, canvasW: number, canvasH: number): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(167, 139, 250, 0.55)';
  ctx.lineWidth = Math.max(1.5, (canvasW / 1080) * 2.5);
  ctx.setLineDash([8, 6]);

  const left = canvasW * 0.08;
  const top = canvasH * 0.14;
  const rightMargin = canvasW * 0.15;
  const bottomMargin = canvasH * 0.21;

  ctx.strokeRect(left, top, canvasW - left - rightMargin, canvasH - top - bottomMargin);

  ctx.fillStyle = 'rgba(167, 139, 250, 0.85)';
  ctx.font = `500 ${Math.round((canvasW / 1080) * 22)}px "DM Sans", sans-serif`;
  ctx.fillText('Instagram Reels Safe Area', left + 12, top + 28);
  ctx.restore();
}

export function renderReelFrame(
  ctx: CanvasRenderingContext2D,
  project: ReelProject,
  imageCache: ImageBitmapCache,
  timeSec: number,
  isExporting = false
): void {
  const canvasW = ctx.canvas.width;
  const canvasH = ctx.canvas.height;

  ctx.fillStyle = '#0a0710';
  ctx.fillRect(0, 0, canvasW, canvasH);

  const active = findSlideAtTime(project.slides, timeSec);

  if (!active) {
    const grad = ctx.createRadialGradient(
      canvasW * 0.5,
      canvasH * 0.38,
      canvasW * 0.05,
      canvasW * 0.5,
      canvasH * 0.5,
      canvasH * 0.75
    );
    grad.addColorStop(0, '#2a164d');
    grad.addColorStop(0.55, '#150c28');
    grad.addColorStop(1, '#09060f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, canvasH);
  } else {
    const currImg = imageCache.getSync(active.currentSlide.imageUrl);

    if (active.prevSlide && active.transitionProgress !== null) {
      const t = active.transitionProgress;
      const prevImg = imageCache.getSync(active.prevSlide.imageUrl);
      const trans = active.currentSlide.transition;

      if (trans === 'slide-up') {
        drawSlideWithMotion(ctx, prevImg, active.prevSlide, 1, canvasW, canvasH, 1 - t * 0.4, -t * canvasH * 0.18);
        drawSlideWithMotion(ctx, currImg, active.currentSlide, active.currentProgress, canvasW, canvasH, 1, (1 - t) * canvasH);
      } else if (trans === 'zoom-dissolve') {
        drawSlideWithMotion(ctx, prevImg, active.prevSlide, 1, canvasW, canvasH, 1 - t, 0, 1 + t * 0.18);
        drawSlideWithMotion(ctx, currImg, active.currentSlide, active.currentProgress, canvasW, canvasH, t, 0, 1.12 - t * 0.12);
      } else if (trans === 'soft-flash') {
        drawSlideWithMotion(
          ctx,
          t < 0.5 ? prevImg : currImg,
          t < 0.5 ? active.prevSlide : active.currentSlide,
          t < 0.5 ? 1 : active.currentProgress,
          canvasW,
          canvasH,
          1
        );
        const flashAlpha = (1 - Math.abs(t - 0.5) * 2) * 0.45;
        ctx.fillStyle = `rgba(244, 114, 182, ${flashAlpha})`;
        ctx.fillRect(0, 0, canvasW, canvasH);
      } else {
        drawSlideWithMotion(ctx, prevImg, active.prevSlide, 1, canvasW, canvasH, 1);
        drawSlideWithMotion(ctx, currImg, active.currentSlide, active.currentProgress, canvasW, canvasH, t);
      }
    } else {
      drawSlideWithMotion(ctx, currImg, active.currentSlide, active.currentProgress, canvasW, canvasH, 1);
    }
  }

  // Template-specific atmospheric grading overlays
  const template = project.reelTemplate || 'Romantic';
  if (template === 'Romantic') {
    const roseTint = ctx.createRadialGradient(
      canvasW * 0.5,
      canvasH * 0.3,
      canvasW * 0.1,
      canvasW * 0.5,
      canvasH * 0.5,
      canvasH * 0.72
    );
    roseTint.addColorStop(0, 'rgba(244, 114, 182, 0.14)');
    roseTint.addColorStop(1, 'rgba(26, 8, 34, 0.52)');
    ctx.fillStyle = roseTint;
    ctx.fillRect(0, 0, canvasW, canvasH);
  } else if (template === 'Sad') {
    const sadTint = ctx.createLinearGradient(0, 0, 0, canvasH);
    sadTint.addColorStop(0, 'rgba(15, 23, 42, 0.48)');
    sadTint.addColorStop(0.5, 'rgba(30, 41, 59, 0.24)');
    sadTint.addColorStop(1, 'rgba(8, 12, 24, 0.72)');
    ctx.fillStyle = sadTint;
    ctx.fillRect(0, 0, canvasW, canvasH);
  } else if (template === 'Royal') {
    const royalTint = ctx.createRadialGradient(
      canvasW * 0.5,
      canvasH * 0.5,
      canvasW * 0.18,
      canvasW * 0.5,
      canvasH * 0.5,
      canvasH * 0.78
    );
    royalTint.addColorStop(0, 'rgba(88, 28, 135, 0.10)');
    royalTint.addColorStop(1, 'rgba(12, 6, 20, 0.62)');
    ctx.fillStyle = royalTint;
    ctx.fillRect(0, 0, canvasW, canvasH);

    // Subtle double gold frame border
    const pad = Math.round(canvasW * 0.048);
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 199, 126, 0.48)';
    ctx.lineWidth = Math.max(1.5, (canvasW / 1080) * 3);
    ctx.strokeRect(pad, pad, canvasW - pad * 2, canvasH - pad * 2);
    const innerPad = pad + Math.round(canvasW * 0.014);
    ctx.strokeStyle = 'rgba(245, 199, 126, 0.24)';
    ctx.lineWidth = Math.max(1, (canvasW / 1080) * 1.5);
    ctx.strokeRect(innerPad, innerPad, canvasW - innerPad * 2, canvasH - innerPad * 2);
    ctx.restore();
  } else if (template === 'Cinematic') {
    const barH = Math.round(canvasH * 0.085);
    ctx.fillStyle = 'rgba(4, 3, 8, 0.92)';
    ctx.fillRect(0, 0, canvasW, barH);
    ctx.fillRect(0, canvasH - barH, canvasW, barH);
  }

  const scrim = ctx.createLinearGradient(0, 0, 0, canvasH);
  scrim.addColorStop(0, 'rgba(8, 5, 14, 0.45)');
  scrim.addColorStop(0.28, 'rgba(8, 5, 14, 0.06)');
  scrim.addColorStop(0.55, 'rgba(8, 5, 14, 0.32)');
  scrim.addColorStop(1, 'rgba(8, 5, 14, 0.80)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, canvasW, canvasH);

  const activeCue = project.subtitles.find((c) => timeSec >= c.startTime && timeSec <= c.endTime);
  if (activeCue) {
    renderSubtitleCue(ctx, activeCue, timeSec, project, canvasW, canvasH);
  }

  // Tasteful ReelSuno branding watermark (enabled by default)
  if (project.showBranding !== false) {
    const brandScale = canvasW / 1080;
    const brandFontSize = Math.round(28 * brandScale);
    const brandY = template === 'Cinematic' ? canvasH * 0.045 : canvasH * 0.095;
    ctx.save();
    ctx.font = `700 ${brandFontSize}px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = 10 * brandScale;
    ctx.fillStyle =
      template === 'Royal' ? 'rgba(245, 199, 126, 0.82)' : 'rgba(255, 255, 255, 0.72)';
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
