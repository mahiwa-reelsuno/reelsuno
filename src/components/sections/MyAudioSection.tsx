import React, { useRef, useState } from 'react';
import {
  Check,
  Download,
  Mic2,
  Pause,
  Play,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { SavedAudioItem } from '../../types/reel';
import { downloadDataUrlAsMp3, downloadDataUrlAsWav } from '../../lib/audioDownload';

interface MyAudioSectionProps {
  audioItems: SavedAudioItem[];
  activeAudioDataUrl: string;
  onAttachToReel: (item: SavedAudioItem) => void;
  onDeleteAudio: (id: string) => Promise<void>;
  onGoToVoiceStudio: () => void;
}

export function MyAudioSection({
  audioItems,
  activeAudioDataUrl,
  onAttachToReel,
  onDeleteAudio,
  onGoToVoiceStudio,
}: MyAudioSectionProps) {
  const playerRef = useRef<HTMLAudioElement | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [mp3BusyId, setMp3BusyId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleTogglePlay = async (item: SavedAudioItem) => {
    const el = playerRef.current;
    if (!el) return;
    setNotice(null);

    if (playingId === item.id && !el.paused) {
      el.pause();
      setPlayingId(null);
      return;
    }

    if (playingId !== item.id || el.src !== item.audioDataUrl) {
      el.src = item.audioDataUrl;
    }
    el.playbackRate = item.speed || 1;
    try {
      await el.play();
      setPlayingId(item.id);
    } catch {
      setNotice({ type: 'err', text: 'Could not play this audio clip in your browser.' });
      setPlayingId(null);
    }
  };

  const handleReplay = async (item: SavedAudioItem) => {
    const el = playerRef.current;
    if (!el) return;
    el.src = item.audioDataUrl;
    el.currentTime = 0;
    el.playbackRate = item.speed || 1;
    try {
      await el.play();
      setPlayingId(item.id);
    } catch {
      setPlayingId(null);
    }
  };

  const handleDownloadMp3 = async (item: SavedAudioItem) => {
    setMp3BusyId(item.id);
    setNotice(null);
    try {
      const res = await downloadDataUrlAsMp3(item.audioDataUrl, item.title, item.speed || 1);
      setNotice({
        type: 'ok',
        text: `Downloaded "${item.title}.mp3" (${Math.round(res.sizeBytes / 1024)} KB).`,
      });
    } catch (err) {
      setNotice({
        type: 'err',
        text:
          err instanceof Error
            ? `${err.message} You can use lossless WAV download instead.`
            : 'MP3 download failed.',
      });
    } finally {
      setMp3BusyId(null);
    }
  };

  const handleDelete = async (item: SavedAudioItem) => {
    setDeletingId(item.id);
    setNotice(null);
    if (playingId === item.id && playerRef.current) {
      playerRef.current.pause();
      setPlayingId(null);
    }
    try {
      await onDeleteAudio(item.id);
      setNotice({ type: 'ok', text: `Deleted "${item.title}".` });
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to delete audio clip.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-violet-300/12">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-semibold text-white">
            My Audio <span className="text-zinc-500 text-base font-normal">· मेरी आवाज़ें</span>
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Saved uploaded or recorded voiceovers ready to replay, download as MP3/WAV, or attach to any Reel.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToVoiceStudio}
          className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Mic2 className="w-3.5 h-3.5" />
          <span>Upload / Record Voice</span>
        </button>
      </div>

      {notice && (
        <div
          className={`px-4 py-3 rounded-xl text-xs border ${
            notice.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-400/25 text-emerald-200'
              : 'bg-rose-500/10 border-rose-400/25 text-rose-200'
          }`}
        >
          {notice.text}
        </div>
      )}

      <audio
        ref={playerRef}
        onEnded={() => setPlayingId(null)}
        className="hidden"
      />

      {audioItems.length === 0 ? (
        <div className="p-8 sm:p-12 rounded-2xl bg-[#120d1d] border border-violet-300/12 text-center space-y-4">
          <Mic2 className="w-10 h-10 text-violet-400/70 mx-auto" />
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-white">No saved audio clips yet</h2>
            <p className="text-sm text-zinc-400 max-w-md mx-auto">
              Upload a voice recording or record straight from your mic in Voice Upload Studio and click &ldquo;Save&rdquo; to keep it here.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToVoiceStudio}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-gradient-to-r from-violet-600 to-pink-600 text-xs font-semibold text-white cursor-pointer"
          >
            Open Voice Studio
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {audioItems.map((item) => {
            const isPlaying = playingId === item.id;
            const isAttached = activeAudioDataUrl === item.audioDataUrl;
            const createdLabel = new Date(item.createdAt).toLocaleString(undefined, {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <article
                key={item.id}
                className={`p-4 sm:p-5 rounded-2xl bg-[#120d1d] border transition-colors flex flex-col gap-3.5 min-w-0 ${
                  isAttached
                    ? 'border-emerald-400/40'
                    : 'border-violet-300/12 hover:border-violet-300/25'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-white truncate">{item.title}</h3>
                    <div className="text-xs text-violet-300 mt-0.5 truncate">
                      {item.voiceLabel}
                      {item.gender ? ` · ${item.gender}` : ''}
                      {item.style ? ` · ${item.style}` : ''}
                    </div>
                  </div>
                  <span className="text-[11px] font-mono-num text-zinc-400 shrink-0">
                    {item.durationSec.toFixed(1)}s
                  </span>
                </div>

                {item.shayariText && (
                  <p className="text-xs text-zinc-400 line-clamp-2 whitespace-pre-line leading-relaxed">
                    {item.shayariText}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1 mt-auto border-t border-violet-300/10">
                  <button
                    type="button"
                    onClick={() => handleTogglePlay(item)}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer"
                  >
                    {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{isPlaying ? 'Pause' : 'Play'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleReplay(item)}
                    aria-label="Replay audio"
                    className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-violet-300/18 bg-[#161024] hover:bg-violet-500/15 text-zinc-200 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onAttachToReel(item)}
                    className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                      isAttached
                        ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                        : 'bg-[#161024] border-violet-300/18 hover:bg-violet-500/15 text-zinc-200'
                    }`}
                  >
                    {isAttached && <Check className="w-3.5 h-3.5" />}
                    <span>{isAttached ? 'Active on Reel' : 'Use in Reel'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownloadMp3(item)}
                    disabled={mp3BusyId === item.id}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-pink-400/25 bg-pink-500/10 hover:bg-pink-500/20 text-xs text-pink-200 disabled:opacity-50 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{mp3BusyId === item.id ? '...' : 'MP3'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => downloadDataUrlAsWav(item.audioDataUrl, item.title)}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-violet-300/18 bg-[#161024] hover:bg-violet-500/15 text-xs text-zinc-200 cursor-pointer"
                  >
                    <span>WAV</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(item)}
                    disabled={deletingId === item.id}
                    aria-label={`Delete ${item.title}`}
                    className="min-h-[38px] min-w-[38px] ml-auto inline-flex items-center justify-center rounded-lg border border-rose-400/18 text-rose-400 hover:bg-rose-500/10 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="text-[10px] text-zinc-500 flex items-center justify-between gap-2">
                  <span>
                    Speed {(item.speed || 1).toFixed(2)}x
                    {typeof item.pitch === 'number' && item.pitch !== 0
                      ? ` · Pitch ${item.pitch > 0 ? `+${item.pitch}` : item.pitch} st`
                      : ''}
                  </span>
                  <span>{createdLabel}</span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
