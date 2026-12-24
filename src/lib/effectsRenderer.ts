import type { ParticleKind, ReelEmotion } from '../types/reel';

// Deterministic seeded PRNG so exported video frames never flicker or jitter
function seededRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function drawHeartPath(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.3);
  ctx.bezierCurveTo(x, y, x - size * 0.6, y, x - size * 0.6, y + size * 0.35);
  ctx.bezierCurveTo(x - size * 0.6, y + size * 0.72, x, y + size * 0.96, x, y + size * 1.15);
  ctx.bezierCurveTo(x, y + size * 0.96, x + size * 0.6, y + size * 0.72, x + size * 0.6, y + size * 0.35);
  ctx.bezierCurveTo(x + size * 0.6, y, x, y, x, y + size * 0.3);
  ctx.closePath();
}

export function renderEmotionLightingOverlay(
  ctx: CanvasRenderingContext2D,
  canvasW: number,
  canvasH: number,
  emotion: ReelEmotion,
  intensity01: number,
  timeSec: number,
  customLightingColor?: string
): void {
  if (intensity01 <= 0.02) return;
  ctx.save();
  const pulse = 0.88 + Math.sin(timeSec * 1.4) * 0.12;
  const alphaScale = intensity01 * pulse;

  if (emotion === 'romantic') {
    const grad = ctx.createRadialGradient(
      canvasW * 0.5, canvasH * 0.28, canvasW * 0.08,
      canvasW * 0.5, canvasH * 0.5, canvasH * 0.78
    );
    grad.addColorStop(0, `rgba(244, 114, 182, ${0.28 * alphaScale})`);
    grad.addColorStop(0.55, `rgba(251, 191, 36, ${0.14 * alphaScale})`);
    grad.addColorStop(1, `rgba(28, 6, 30, ${0.42 * intensity01})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, canvasH);
  } else if (emotion === 'sad') {
    const grad = ctx.createLinearGradient(0, 0, 0, canvasH);
    grad.addColorStop(0, `rgba(14, 30, 62, ${0.48 * intensity01})`);
    grad.addColorStop(0.5, `rgba(59, 130, 246, ${0.18 * alphaScale})`);
    grad.addColorStop(1, `rgba(4, 9, 22, ${0.62 * intensity01})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, canvasH);
  } else if (emotion === 'heartbreak') {
    const grad = ctx.createRadialGradient(
      canvasW * 0.5, canvasH * 0.45, canvasW * 0.1,
      canvasW * 0.5, canvasH * 0.5, canvasH * 0.76
    );
    grad.addColorStop(0, `rgba(225, 29, 72, ${0.26 * alphaScale})`);
    grad.addColorStop(0.7, `rgba(69, 10, 10, ${0.42 * intensity01})`);
    grad.addColorStop(1, `rgba(4, 2, 4, ${0.74 * intensity01})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, canvasH);
  } else if (emotion === 'anger') {
    const grad = ctx.createRadialGradient(
      canvasW * 0.5, canvasH * 0.6, canvasW * 0.08,
      canvasW * 0.5, canvasH * 0.5, canvasH * 0.78
    );
    grad.addColorStop(0, `rgba(239, 68, 68, ${0.32 * alphaScale})`);
    grad.addColorStop(0.5, `rgba(249, 115, 22, ${0.16 * alphaScale})`);
    grad.addColorStop(1, `rgba(12, 2, 2, ${0.72 * intensity01})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, canvasH);
  } else if (emotion === 'hope') {
    const grad = ctx.createRadialGradient(
      canvasW * 0.5, canvasH * 0.22, canvasW * 0.06,
      canvasW * 0.5, canvasH * 0.44, canvasH * 0.82
    );
    grad.addColorStop(0, `rgba(253, 230, 138, ${0.32 * alphaScale})`);
    grad.addColorStop(0.48, `rgba(245, 158, 11, ${0.16 * alphaScale})`);
    grad.addColorStop(1, `rgba(16, 11, 7, ${0.44 * intensity01})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, canvasH);
  } else if (emotion === 'peace') {
    const grad = ctx.createRadialGradient(
      canvasW * 0.5, canvasH * 0.34, canvasW * 0.08,
      canvasW * 0.5, canvasH * 0.5, canvasH * 0.82
    );
    grad.addColorStop(0, `rgba(45, 212, 191, ${0.22 * alphaScale})`);
    grad.addColorStop(0.55, `rgba(147, 197, 253, ${0.12 * alphaScale})`);
    grad.addColorStop(1, `rgba(5, 14, 16, ${0.48 * intensity01})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, canvasH);
  } else if (emotion === 'nostalgia' || emotion === 'memories') {
    const grad = ctx.createRadialGradient(
      canvasW * 0.5, canvasH * 0.38, canvasW * 0.08,
      canvasW * 0.5, canvasH * 0.48, canvasH * 0.8
    );
    grad.addColorStop(0, `rgba(217, 119, 6, ${0.26 * alphaScale})`);
    grad.addColorStop(0.55, `rgba(120, 53, 15, ${0.22 * intensity01})`);
    grad.addColorStop(1, `rgba(16, 10, 18, ${0.62 * intensity01})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, canvasH);
  } else if (emotion === 'motivation' || emotion === 'motivational') {
    const grad = ctx.createRadialGradient(
      canvasW * 0.5, canvasH * 0.18, canvasW * 0.05,
      canvasW * 0.5, canvasH * 0.35, canvasH * 0.85
    );
    grad.addColorStop(0, `rgba(253, 224, 71, ${0.34 * alphaScale})`);
    grad.addColorStop(0.45, `rgba(245, 158, 11, ${0.22 * alphaScale})`);
    grad.addColorStop(1, `rgba(15, 8, 2, ${0.48 * intensity01})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, canvasH);
  } else if (emotion === 'attitude') {
    const grad = ctx.createLinearGradient(0, 0, canvasW, canvasH);
    grad.addColorStop(0, `rgba(225, 29, 72, ${0.26 * alphaScale})`);
    grad.addColorStop(0.5, `rgba(9, 9, 11, ${0.25 * intensity01})`);
    grad.addColorStop(1, `rgba(245, 158, 11, ${0.24 * alphaScale})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, canvasH);
  } else if (emotion === 'spiritual' || emotion === 'devotional') {
    const grad = ctx.createRadialGradient(
      canvasW * 0.5, canvasH * 0.32, canvasW * 0.06,
      canvasW * 0.5, canvasH * 0.45, canvasH * 0.72
    );
    grad.addColorStop(0, `rgba(254, 240, 138, ${0.34 * alphaScale})`);
    grad.addColorStop(0.5, `rgba(217, 119, 6, ${0.22 * alphaScale})`);
    grad.addColorStop(1, `rgba(20, 8, 2, ${0.46 * intensity01})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, canvasH);
  } else if (emotion === 'mixed') {
    const grad = ctx.createRadialGradient(
      canvasW * 0.5, canvasH * 0.4, canvasW * 0.08,
      canvasW * 0.5, canvasH * 0.5, canvasH * 0.8
    );
    grad.addColorStop(0, `rgba(245, 158, 11, ${0.22 * alphaScale})`);
    grad.addColorStop(0.6, `rgba(28, 22, 20, ${0.20 * intensity01})`);
    grad.addColorStop(1, `rgba(10, 9, 12, ${0.54 * intensity01})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, canvasH);
  } else if (emotion === 'friendship') {
    const grad = ctx.createRadialGradient(
      canvasW * 0.35, canvasH * 0.3, canvasW * 0.06,
      canvasW * 0.5, canvasH * 0.5, canvasH * 0.8
    );
    grad.addColorStop(0, `rgba(251, 146, 60, ${0.24 * alphaScale})`);
    grad.addColorStop(1, `rgba(18, 10, 4, ${0.46 * intensity01})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, canvasH);
  } else if (emotion === 'patriotic') {
    const grad = ctx.createLinearGradient(0, 0, 0, canvasH);
    grad.addColorStop(0, `rgba(251, 146, 60, ${0.26 * alphaScale})`);
    grad.addColorStop(0.5, `rgba(255, 255, 255, ${0.07 * alphaScale})`);
    grad.addColorStop(1, `rgba(22, 163, 74, ${0.28 * alphaScale})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, canvasH);
  } else if (emotion === 'nature') {
    const grad = ctx.createLinearGradient(0, 0, canvasW, canvasH);
    grad.addColorStop(0, `rgba(16, 185, 129, ${0.22 * alphaScale})`);
    grad.addColorStop(0.5, `rgba(250, 204, 21, ${0.10 * alphaScale})`);
    grad.addColorStop(1, `rgba(6, 32, 24, ${0.45 * intensity01})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, canvasH);
  } else if (emotion === 'suspense') {
    const grad = ctx.createRadialGradient(
      canvasW * 0.5, canvasH * 0.42, canvasW * 0.08,
      canvasW * 0.5, canvasH * 0.5, canvasH * 0.65
    );
    grad.addColorStop(0, `rgba(20, 184, 166, ${0.18 * alphaScale})`);
    grad.addColorStop(1, `rgba(2, 4, 10, ${0.78 * intensity01})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, canvasH);
  } else if (emotion === 'funny') {
    const grad = ctx.createLinearGradient(0, 0, canvasW, canvasH);
    grad.addColorStop(0, `rgba(56, 189, 248, ${0.22 * alphaScale})`);
    grad.addColorStop(1, `rgba(232, 121, 249, ${0.22 * alphaScale})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, canvasH);
  } else if (customLightingColor) {
    ctx.fillStyle = customLightingColor;
    ctx.globalAlpha = 0.55 * intensity01;
    ctx.fillRect(0, 0, canvasW, canvasH);
  }

  ctx.restore();
}

export function renderMovingLightSweep(
  ctx: CanvasRenderingContext2D,
  canvasW: number,
  canvasH: number,
  timeSec: number,
  intensity01: number,
  tintRgb = '253, 224, 71'
): void {
  if (intensity01 <= 0.02) return;
  const s = canvasW / 1080;
  ctx.save();
  const cycle = (timeSec * 0.28) % 1.8;
  const sweepX = -canvasW * 0.35 + cycle * canvasW * 1.15;
  const grad = ctx.createLinearGradient(sweepX - 180 * s, 0, sweepX + 180 * s, canvasH * 0.85);
  grad.addColorStop(0, `rgba(${tintRgb}, 0)`);
  grad.addColorStop(0.5, `rgba(${tintRgb}, ${0.16 * intensity01})`);
  grad.addColorStop(1, `rgba(${tintRgb}, 0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvasW, canvasH);
  ctx.restore();
}

export function renderLightRaysAndFlare(
  ctx: CanvasRenderingContext2D,
  canvasW: number,
  canvasH: number,
  timeSec: number,
  intensity01: number,
  includeRays = true,
  includeFlare = true
): void {
  if (intensity01 <= 0.02) return;
  const s = canvasW / 1080;
  ctx.save();

  if (includeRays) {
    const originX = canvasW * (0.24 + Math.sin(timeSec * 0.18) * 0.12);
    const originY = canvasH * 0.06;
    for (let i = 0; i < 6; i++) {
      const angle = 0.38 + i * 0.16 + Math.sin(timeSec * 0.25 + i) * 0.04;
      ctx.save();
      ctx.translate(originX, originY);
      ctx.rotate(angle);
      const grad = ctx.createLinearGradient(0, 0, 0, canvasH * 1.1);
      grad.addColorStop(0, `rgba(254, 240, 138, ${0.17 * intensity01})`);
      grad.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-18 * s, 0);
      ctx.lineTo(18 * s, 0);
      ctx.lineTo(120 * s, canvasH * 1.1);
      ctx.lineTo(-120 * s, canvasH * 1.1);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  if (includeFlare) {
    const fx = canvasW * (0.5 + Math.cos(timeSec * 0.24) * 0.24);
    const fy = canvasH * 0.22;
    const flareR = (220 + Math.sin(timeSec * 1.3) * 30) * s;
    const flareGrad = ctx.createRadialGradient(fx, fy, 4 * s, fx, fy, flareR);
    flareGrad.addColorStop(0, `rgba(255, 251, 235, ${0.42 * intensity01})`);
    flareGrad.addColorStop(0.28, `rgba(251, 191, 36, ${0.18 * intensity01})`);
    flareGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = flareGrad;
    ctx.beginPath();
    ctx.arc(fx, fy, flareR, 0, Math.PI * 2);
    ctx.fill();

    // Subtle anamorphic streak
    const streakGrad = ctx.createLinearGradient(fx - 340 * s, fy, fx + 340 * s, fy);
    streakGrad.addColorStop(0, 'rgba(253, 224, 71, 0)');
    streakGrad.addColorStop(0.5, `rgba(253, 224, 71, ${0.24 * intensity01})`);
    streakGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = streakGrad;
    ctx.fillRect(fx - 340 * s, fy - 4 * s, 680 * s, 8 * s);
  }

  ctx.restore();
}

export function renderParticleEffects(
  ctx: CanvasRenderingContext2D,
  canvasW: number,
  canvasH: number,
  particleType: ParticleKind,
  intensity01: number,
  timeSec: number,
  beatStrength = 0
): void {
  if (particleType === 'none' || intensity01 <= 0.02) return;
  const s = canvasW / 1080;
  ctx.save();

  switch (particleType) {
    case 'rose-petals': {
      const count = Math.round(14 + 20 * intensity01);
      for (let i = 0; i < count; i++) {
        const seed = i + 1;
        const speed = 42 + seededRand(seed) * 55;
        const x = ((seededRand(seed * 3.1) * canvasW) + Math.sin(timeSec * 0.9 + seed) * 55 * s + canvasW) % canvasW;
        const y = ((seededRand(seed * 7.3) * canvasH) + timeSec * speed * s) % (canvasH + 60) - 30;
        const rx = (10 + seededRand(seed * 2.7) * 14) * s;
        const ry = rx * 0.62;
        const rot = timeSec * (0.8 + seededRand(seed * 5.1)) + seed;

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.fillStyle =
          i % 3 === 0
            ? `rgba(244, 63, 94, ${0.58 * intensity01})`
            : `rgba(244, 114, 182, ${0.52 * intensity01})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      break;
    }

    case 'hearts': {
      const count = Math.round(10 + 14 * intensity01);
      for (let i = 0; i < count; i++) {
        const seed = i + 40;
        const speed = 38 + seededRand(seed) * 48;
        const x = ((seededRand(seed * 2.3) * canvasW) + Math.sin(timeSec * 1.2 + seed) * 32 * s + canvasW) % canvasW;
        const y = canvasH - (((seededRand(seed * 5.7) * canvasH) + timeSec * speed * s) % (canvasH + 80));
        const size = (14 + seededRand(seed * 9.1) * 18) * s * (1 + beatStrength * 0.14);

        ctx.fillStyle = i % 2 === 0
          ? `rgba(244, 114, 182, ${0.52 * intensity01})`
          : `rgba(251, 113, 133, ${0.44 * intensity01})`;
        drawHeartPath(ctx, x, y, size);
        ctx.fill();
      }
      break;
    }

    case 'rain': {
      const count = Math.round(42 + 65 * intensity01);
      ctx.strokeStyle = `rgba(186, 230, 253, ${0.34 * intensity01})`;
      ctx.lineWidth = Math.max(1, 2.2 * s);
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const seed = i + 101;
        const speed = 640 + seededRand(seed * 1.7) * 420;
        const len = (36 + seededRand(seed * 3.3) * 42) * s;
        const x = ((seededRand(seed * 4.1) * (canvasW + 200)) - timeSec * 120 * s + (canvasW + 200)) % (canvasW + 200) - 100;
        const y = ((seededRand(seed * 6.9) * canvasH) + timeSec * speed * s) % (canvasH + 100) - 50;
        ctx.moveTo(x, y);
        ctx.lineTo(x - len * 0.22, y + len);
      }
      ctx.stroke();

      const mistGrad = ctx.createLinearGradient(0, canvasH * 0.65, 0, canvasH);
      mistGrad.addColorStop(0, 'rgba(148, 163, 184, 0)');
      mistGrad.addColorStop(1, `rgba(148, 163, 184, ${0.22 * intensity01})`);
      ctx.fillStyle = mistGrad;
      ctx.fillRect(0, canvasH * 0.65, canvasW, canvasH * 0.35);
      break;
    }

    case 'mist':
    case 'fog': {
      const count = Math.round(6 + 6 * intensity01);
      for (let i = 0; i < count; i++) {
        const seed = i + 201;
        const drift = Math.sin(timeSec * 0.28 + seed) * 140 * s;
        const x = seededRand(seed * 2.5) * canvasW + drift;
        const y = canvasH * (0.25 + seededRand(seed * 3.9) * 0.65);
        const r = (240 + seededRand(seed * 4.7) * 260) * s;
        const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
        const col = particleType === 'fog' ? '148, 163, 184' : '226, 232, 240';
        grad.addColorStop(0, `rgba(${col}, ${0.14 * intensity01})`);
        grad.addColorStop(1, `rgba(${col}, 0)`);
        ctx.fillStyle = grad;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      break;
    }

    case 'dust': {
      // Soft atmospheric smoke clouds + glowing floating dust motes
      for (let i = 0; i < 5; i++) {
        const seed = i + 260;
        const x = seededRand(seed * 2.1) * canvasW + Math.sin(timeSec * 0.35 + seed) * 90 * s;
        const y = canvasH * (0.2 + seededRand(seed * 4.3) * 0.65);
        const r = (200 + seededRand(seed * 5.2) * 180) * s;
        const haze = ctx.createRadialGradient(x, y, 0, x, y, r);
        haze.addColorStop(0, `rgba(217, 179, 130, ${0.11 * intensity01})`);
        haze.addColorStop(1, 'rgba(217, 179, 130, 0)');
        ctx.fillStyle = haze;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      const motes = Math.round(28 + 32 * intensity01);
      for (let i = 0; i < motes; i++) {
        const seed = i + 275;
        const x = (seededRand(seed * 3.1) * canvasW + Math.sin(timeSec * 0.65 + seed) * 48 * s + canvasW) % canvasW;
        const y = (seededRand(seed * 5.7) * canvasH - timeSec * (18 + seededRand(seed) * 26) * s + canvasH) % canvasH;
        const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(timeSec * 1.4 + seed));
        const r = (1.6 + seededRand(seed * 8.1) * 3.4) * s;
        ctx.fillStyle = `rgba(254, 243, 199, ${0.55 * twinkle * intensity01})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'broken-glass': {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.26 * intensity01})`;
      ctx.lineWidth = Math.max(1, 2 * s);
      const originX = canvasW * 0.52;
      const originY = canvasH * 0.36;
      const crackBranches = 9;
      for (let b = 0; b < crackBranches; b++) {
        const angle = (b / crackBranches) * Math.PI * 2 + 0.2;
        ctx.beginPath();
        ctx.moveTo(originX, originY);
        let cx = originX;
        let cy = originY;
        for (let seg = 1; seg <= 4; seg++) {
          const step = (90 + seededRand(b * 10 + seg) * 120) * s;
          const jitter = (seededRand(b * 20 + seg) - 0.5) * 0.35;
          cx += Math.cos(angle + jitter) * step;
          cy += Math.sin(angle + jitter) * step;
          ctx.lineTo(cx, cy);
        }
        ctx.stroke();
      }
      ctx.restore();

      const shards = Math.round(12 + 16 * intensity01);
      for (let i = 0; i < shards; i++) {
        const seed = i + 301;
        const speed = 28 + seededRand(seed) * 40;
        const x = seededRand(seed * 3.1) * canvasW;
        const y = ((seededRand(seed * 5.2) * canvasH) + timeSec * speed * s) % canvasH;
        const sz = (8 + seededRand(seed * 7.4) * 18) * s;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(timeSec * 0.6 + seed);
        ctx.fillStyle = i % 2 === 0
          ? `rgba(254, 205, 211, ${0.32 * intensity01})`
          : `rgba(225, 29, 72, ${0.35 * intensity01})`;
        ctx.beginPath();
        ctx.moveTo(0, -sz);
        ctx.lineTo(sz * 0.75, sz * 0.6);
        ctx.lineTo(-sz * 0.6, sz * 0.45);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      break;
    }

    case 'lens-flare': {
      renderLightRaysAndFlare(ctx, canvasW, canvasH, timeSec, intensity01, true, true);
      const count = Math.round(10 + 12 * intensity01);
      for (let i = 0; i < count; i++) {
        const seed = i + 380;
        const x = (seededRand(seed * 2.4) * canvasW + Math.sin(timeSec * 0.4 + seed) * 45 * s + canvasW) % canvasW;
        const y = (seededRand(seed * 5.1) * canvasH + Math.cos(timeSec * 0.35 + seed) * 35 * s + canvasH) % canvasH;
        const r = (18 + seededRand(seed * 3.9) * 36) * s;
        const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, `rgba(255, 251, 235, ${0.34 * intensity01})`);
        grad.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'rays': {
      ctx.save();
      ctx.translate(canvasW * 0.5, canvasH * 0.08);
      ctx.rotate(timeSec * 0.04);
      const rayCount = 12;
      for (let i = 0; i < rayCount; i++) {
        const angle = (i / rayCount) * Math.PI * 2;
        ctx.save();
        ctx.rotate(angle);
        const grad = ctx.createLinearGradient(0, 0, 0, canvasH * 1.15);
        grad.addColorStop(0, `rgba(254, 240, 138, ${0.20 * intensity01})`);
        grad.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(-20 * s, 0);
        ctx.lineTo(20 * s, 0);
        ctx.lineTo(130 * s, canvasH * 1.15);
        ctx.lineTo(-130 * s, canvasH * 1.15);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      const sparks = Math.round(16 + 22 * intensity01);
      for (let i = 0; i < sparks; i++) {
        const seed = i + 401;
        const x = seededRand(seed * 2.9) * canvasW;
        const y = canvasH - (((seededRand(seed * 6.3) * canvasH) + timeSec * (55 + seededRand(seed) * 75) * s) % canvasH);
        const r = (2 + seededRand(seed * 4.4) * 5) * s * (1 + beatStrength * 0.25);
        ctx.fillStyle = `rgba(253, 224, 71, ${0.65 * intensity01})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'smoke': {
      for (let i = 0; i < 8; i++) {
        const seed = i + 501;
        const x = seededRand(seed * 2.1) * canvasW + Math.sin(timeSec * 0.5 + seed) * 70 * s;
        const y = canvasH - (((seededRand(seed * 3.7) * canvasH * 0.9) + timeSec * 36 * s) % canvasH);
        const r = (180 + seededRand(seed * 5.9) * 180) * s;
        const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, `rgba(15, 15, 20, ${0.42 * intensity01})`);
        grad.addColorStop(1, 'rgba(15, 15, 20, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      const sparks = Math.round(18 + 26 * intensity01);
      for (let i = 0; i < sparks; i++) {
        const seed = i + 530;
        const x = ((seededRand(seed * 4.2) * canvasW) + Math.sin(timeSec * 2 + seed) * 28 * s + canvasW) % canvasW;
        const y = canvasH - (((seededRand(seed * 7.8) * canvasH) + timeSec * (95 + seededRand(seed) * 110) * s) % canvasH);
        const r = (2 + seededRand(seed * 3.1) * 4.5) * s * (1 + beatStrength * 0.28);
        ctx.fillStyle = i % 2 === 0
          ? `rgba(251, 113, 133, ${0.78 * intensity01})`
          : `rgba(253, 186, 116, ${0.72 * intensity01})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'sparks':
    case 'embers': {
      const count = Math.round(20 + 28 * intensity01);
      for (let i = 0; i < count; i++) {
        const seed = i + 601;
        const speed = particleType === 'embers' ? 40 + seededRand(seed) * 55 : 65 + seededRand(seed) * 80;
        const x = ((seededRand(seed * 3.3) * canvasW) + Math.sin(timeSec * 1.1 + seed) * 38 * s + canvasW) % canvasW;
        const y = canvasH - (((seededRand(seed * 5.9) * canvasH) + timeSec * speed * s) % canvasH);
        const r = (2 + seededRand(seed * 6.7) * 5.5) * s * (1 + beatStrength * 0.25);
        ctx.fillStyle = particleType === 'embers'
          ? `rgba(249, 115, 22, ${0.65 * intensity01})`
          : `rgba(253, 224, 71, ${0.68 * intensity01})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'bokeh':
    case 'diya-gold': {
      const count = Math.round(12 + 16 * intensity01);
      for (let i = 0; i < count; i++) {
        const seed = i + 701;
        const x = seededRand(seed * 2.7) * canvasW + Math.sin(timeSec * 0.45 + seed) * 35 * s;
        const y =
          particleType === 'diya-gold'
            ? canvasH - (((seededRand(seed * 4.5) * canvasH) + timeSec * (24 + seededRand(seed) * 30) * s) % canvasH)
            : seededRand(seed * 4.5) * canvasH + Math.cos(timeSec * 0.4 + seed) * 28 * s;
        const r = (particleType === 'diya-gold' ? 14 + seededRand(seed * 3.2) * 36 : 22 + seededRand(seed * 3.2) * 48) * s;
        const flicker = 0.72 + Math.sin(timeSec * 3.1 + seed) * 0.28;
        const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, `rgba(254, 240, 138, ${0.52 * intensity01 * flicker})`);
        grad.addColorStop(0.5, `rgba(245, 158, 11, ${0.22 * intensity01 * flicker})`);
        grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'fireflies': {
      const count = Math.round(16 + 22 * intensity01);
      for (let i = 0; i < count; i++) {
        const seed = i + 801;
        const x = (seededRand(seed * 2.2) * canvasW + Math.sin(timeSec * 0.7 + seed) * 65 * s + canvasW) % canvasW;
        const y = (seededRand(seed * 4.9) * canvasH + Math.cos(timeSec * 0.55 + seed * 1.3) * 55 * s + canvasH) % canvasH;
        const glow = Math.max(0.15, Math.sin(timeSec * 2.4 + seed * 2.1) * 0.5 + 0.5);
        const r = (12 + seededRand(seed * 3.8) * 14) * s;
        const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, `rgba(190, 242, 100, ${0.85 * glow * intensity01})`);
        grad.addColorStop(1, 'rgba(16, 185, 129, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'confetti': {
      const colors = ['#F472B6', '#38BDF8', '#FACC15', '#34D399', '#A78BFA'];
      const count = Math.round(22 + 28 * intensity01);
      for (let i = 0; i < count; i++) {
        const seed = i + 901;
        const x = (seededRand(seed * 3.4) * canvasW + Math.sin(timeSec * 1.4 + seed) * 40 * s + canvasW) % canvasW;
        const y = ((seededRand(seed * 6.1) * canvasH) + timeSec * (75 + seededRand(seed) * 65) * s) % canvasH;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(timeSec * 2.1 + seed);
        ctx.fillStyle = colors[i % colors.length];
        ctx.globalAlpha = 0.65 * intensity01;
        ctx.fillRect(-6 * s, -3 * s, 12 * s, 6 * s);
        ctx.restore();
      }
      break;
    }

    case 'tricolor': {
      const bands = [
        { y: canvasH * 0.16, color: 'rgba(249, 115, 22, 0.22)' },
        { y: canvasH * 0.5, color: 'rgba(255, 255, 255, 0.12)' },
        { y: canvasH * 0.84, color: 'rgba(34, 197, 94, 0.22)' },
      ];
      bands.forEach((band, bi) => {
        ctx.save();
        ctx.globalAlpha = intensity01;
        ctx.fillStyle = band.color;
        ctx.beginPath();
        ctx.moveTo(0, band.y - 60 * s);
        for (let x = 0; x <= canvasW; x += 60 * s) {
          const wave = Math.sin(x * 0.008 + timeSec * 1.4 + bi) * 26 * s;
          ctx.lineTo(x, band.y - 36 * s + wave);
        }
        for (let x = canvasW; x >= 0; x -= 60 * s) {
          const wave = Math.sin(x * 0.008 + timeSec * 1.4 + bi) * 26 * s;
          ctx.lineTo(x, band.y + 36 * s + wave);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });
      break;
    }
  }

  ctx.restore();
}
