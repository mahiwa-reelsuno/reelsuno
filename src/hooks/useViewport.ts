import { useEffect, useState } from 'react';

export type DeviceTier =
  | 'small-phone'
  | 'phone'
  | 'large-phone'
  | 'tablet'
  | 'laptop'
  | 'desktop';

export interface ViewportState {
  width: number;
  height: number;
  visualHeight: number;
  keyboardHeight: number;
  keyboardOpen: boolean;
  deviceTier: DeviceTier;
  isSmallPhone: boolean;
  isPhone: boolean;
  isTablet: boolean;
  isMobile: boolean;
  isLaptop: boolean;
  isDesktop: boolean;
  isLandscape: boolean;
  isCoarsePointer: boolean;
}

export function resolveDeviceTier(width: number): DeviceTier {
  if (width < 360) return 'small-phone';
  if (width < 430) return 'phone';
  if (width < 768) return 'large-phone';
  if (width < 1024) return 'tablet';
  if (width < 1366) return 'laptop';
  return 'desktop';
}

export function computeViewportSnapshot(params: {
  width: number;
  height: number;
  visualHeight?: number;
  isCoarsePointer?: boolean;
}): ViewportState {
  const width = Math.max(240, Math.round(params.width));
  const height = Math.max(320, Math.round(params.height));
  const visualHeight = Math.max(
    240,
    Math.round(params.visualHeight && params.visualHeight > 0 ? params.visualHeight : height)
  );
  const rawKeyboardHeight = Math.max(0, height - visualHeight);
  // Virtual keyboards typically consume >= 110px of vertical height on touch devices
  const keyboardOpen = width < 1024 && rawKeyboardHeight >= 110;
  const keyboardHeight = keyboardOpen ? rawKeyboardHeight : 0;
  const deviceTier = resolveDeviceTier(width);

  return {
    width,
    height,
    visualHeight,
    keyboardHeight,
    keyboardOpen,
    deviceTier,
    isSmallPhone: width < 360,
    isPhone: width < 768,
    isTablet: width >= 768 && width < 1024,
    isMobile: width < 1024,
    isLaptop: width >= 1024 && width < 1366,
    isDesktop: width >= 1024,
    isLandscape: width > height,
    isCoarsePointer: Boolean(params.isCoarsePointer),
  };
}

function readBrowserViewport(): ViewportState {
  if (typeof window === 'undefined') {
    return computeViewportSnapshot({ width: 1366, height: 768 });
  }
  const coarse =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(pointer: coarse)').matches
      : false;
  return computeViewportSnapshot({
    width: window.innerWidth,
    height: window.innerHeight,
    visualHeight: window.visualViewport?.height ?? window.innerHeight,
    isCoarsePointer: coarse,
  });
}

export function useViewport(): ViewportState {
  const [viewport, setViewport] = useState<ViewportState>(() => readBrowserViewport());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId: number | null = null;

    const scheduleUpdate = () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        rafId = null;
        const next = readBrowserViewport();
        setViewport((prev) => {
          if (
            prev.width === next.width &&
            prev.height === next.height &&
            prev.visualHeight === next.visualHeight &&
            prev.keyboardOpen === next.keyboardOpen &&
            prev.isCoarsePointer === next.isCoarsePointer
          ) {
            return prev;
          }
          return next;
        });
      });
    };

    window.addEventListener('resize', scheduleUpdate, { passive: true });
    window.addEventListener('orientationchange', scheduleUpdate, { passive: true });

    const vv = window.visualViewport;
    if (vv) {
      vv.addEventListener('resize', scheduleUpdate, { passive: true });
      vv.addEventListener('scroll', scheduleUpdate, { passive: true });
    }

    const pointerMq =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: coarse)')
        : null;
    if (pointerMq && typeof pointerMq.addEventListener === 'function') {
      pointerMq.addEventListener('change', scheduleUpdate);
    }

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', scheduleUpdate);
      window.removeEventListener('orientationchange', scheduleUpdate);
      if (vv) {
        vv.removeEventListener('resize', scheduleUpdate);
        vv.removeEventListener('scroll', scheduleUpdate);
      }
      if (pointerMq && typeof pointerMq.removeEventListener === 'function') {
        pointerMq.removeEventListener('change', scheduleUpdate);
      }
    };
  }, []);

  return viewport;
}
