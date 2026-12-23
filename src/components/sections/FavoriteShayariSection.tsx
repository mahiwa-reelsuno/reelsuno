import React, { useState } from 'react';
import {
  Check,
  Copy,
  Film,
  Heart,
  Mic2,
  PlusCircle,
  Trash2,
} from 'lucide-react';
import type { FavoriteShayariItem, ShayariTheme } from '../../types/reel';

interface FavoriteShayariSectionProps {
  items: FavoriteShayariItem[];
  onOpenInReelCreator: (item: FavoriteShayariItem) => void;
  onSendToVoiceStudio: (item: FavoriteShayariItem) => void;
  onDeleteFavorite: (id: string) => Promise<void>;
  onGoToShayariStudio: () => void;
}

export function FavoriteShayariSection({
  items,
  onOpenInReelCreator,
  onSendToVoiceStudio,
  onDeleteFavorite,
  onGoToShayariStudio,
}: FavoriteShayariSectionProps) {
  const [filterTheme, setFilterTheme] = useState<'All' | ShayariTheme>('All');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const uniqueThemes = Array.from(new Set(items.map((i) => i.theme)));
  const visible =
    filterTheme === 'All' ? items : items.filter((i) => i.theme === filterTheme);

  const handleCopy = async (item: FavoriteShayariItem) => {
    try {
      await navigator.clipboard.writeText(item.shayariText);
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDeleteFavorite(id);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-violet-300/12">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-semibold text-white">
            Favourite Shayari <span className="text-zinc-500 text-base font-normal">· पसंदीदा शायरी</span>
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Your saved Hindi and Hinglish poetry collection, synced locally and to Firestore when signed in.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToShayariStudio}
          className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <PlusCircle className="w-3.5 h-3.5" />
          <span>Create Shayari</span>
        </button>
      </div>

      {items.length > 0 && uniqueThemes.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {(['All', ...uniqueThemes] as const).map((theme) => (
            <button
              key={theme}
              type="button"
              onClick={() => setFilterTheme(theme)}
              className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                filterTheme === theme
                  ? 'bg-violet-600 text-white'
                  : 'bg-[#150f23] border border-violet-300/12 text-zinc-300 hover:text-white'
              }`}
            >
              {theme}
            </button>
          ))}
        </div>
      )}

      {visible.length === 0 ? (
        <div className="p-8 sm:p-12 rounded-2xl bg-[#120d1d] border border-violet-300/12 text-center space-y-4">
          <Heart className="w-10 h-10 text-pink-400/70 mx-auto" />
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-white">No favourite Shayari yet</h2>
            <p className="text-sm text-zinc-400 max-w-md mx-auto">
              Generate or write Shayari in Create Shayari Studio and click &ldquo;Favourite&rdquo; to save it here.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToShayariStudio}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-gradient-to-r from-violet-600 to-pink-600 text-xs font-semibold text-white cursor-pointer"
          >
            Open Shayari Studio
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visible.map((item) => (
            <article
              key={item.id}
              className="p-5 rounded-2xl bg-[#120d1d] border border-violet-300/12 flex flex-col gap-3 min-w-0"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-white truncate">{item.title}</h3>
                  <div className="text-[11px] text-pink-300 mt-0.5">
                    {item.theme} · {item.lineCount} lines · {item.script}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(item)}
                  aria-label="Copy Shayari"
                  className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-violet-300/18 bg-[#161024] hover:bg-violet-500/15 text-zinc-200 cursor-pointer shrink-0"
                >
                  {copiedId === item.id ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              <p className="text-sm text-zinc-200 whitespace-pre-line leading-relaxed flex-1">
                {item.shayariText}
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-violet-300/10">
                <button
                  type="button"
                  onClick={() => onSendToVoiceStudio(item)}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-pink-600 text-white text-xs font-semibold cursor-pointer"
                >
                  <Mic2 className="w-3.5 h-3.5" />
                  <span>Voiceover</span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenInReelCreator(item)}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-violet-300/20 bg-[#161024] hover:bg-violet-500/15 text-zinc-200 text-xs font-medium cursor-pointer"
                >
                  <Film className="w-3.5 h-3.5" />
                  <span>Make Reel</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDelete(item.id)}
                  disabled={deletingId === item.id}
                  aria-label="Remove favourite"
                  className="min-h-[38px] min-w-[38px] ml-auto inline-flex items-center justify-center rounded-lg border border-rose-400/18 text-rose-400 hover:bg-rose-500/10 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
