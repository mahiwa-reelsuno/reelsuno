import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { useViewport } from '../hooks/useViewport';

interface AdaptiveSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  desktopMaxWidthClass?: string;
  mobileVariant?: 'bottom-sheet' | 'fullscreen';
}

export const AdaptiveSheet: React.FC<AdaptiveSheetProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  desktopMaxWidthClass = 'lg:max-w-2xl',
  mobileVariant = 'bottom-sheet',
}) => {
  const { isMobile, keyboardOpen, visualHeight } = useViewport();

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const isFullscreenMobile = isMobile && mobileVariant === 'fullscreen';
  const dynamicHeightStyle: React.CSSProperties | undefined = isMobile
    ? isFullscreenMobile
      ? { height: keyboardOpen ? `${visualHeight}px` : '100dvh' }
      : {
          maxHeight: keyboardOpen
            ? `${Math.max(280, visualHeight - 16)}px`
            : '90dvh',
        }
    : undefined;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end lg:items-center justify-center lg:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        style={dynamicHeightStyle}
        className={`w-full bg-[#111115] border border-white/12 shadow-2xl flex flex-col overflow-hidden ${
          isFullscreenMobile
            ? 'rounded-none border-0'
            : `rounded-t-3xl lg:rounded-2xl lg:max-h-[86vh] ${desktopMaxWidthClass}`
        }`}
      >
        {/* Drag handle indicator on mobile bottom-sheet */}
        {!isFullscreenMobile && (
          <div className="lg:hidden shrink-0 pt-2.5 pb-1 flex justify-center bg-[#141418]">
            <span className="w-10 h-1 rounded-full bg-white/20" />
          </div>
        )}

        {/* Header */}
        <div className="shrink-0 px-4 py-3 border-b border-white/10 bg-[#141418] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-semibold text-white truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-[11px] text-amber-300/80 truncate mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.06] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
          {children}
        </div>

        {/* Optional Fixed Footer */}
        {footer && (
          <div className="shrink-0 px-4 py-3 border-t border-white/10 bg-[#141418] pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
