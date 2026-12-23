import React from 'react';
import { Film, Mic2, Music2, Pause, Play, VolumeX } from 'lucide-react';
import type { VideoSceneMarker } from '../../types/reel';

interface VideoTimelineEditorProps {
  videoDurationSec: number;
  currentTimeSec: number;
  voiceStartSec: number;
  voiceDurationSec: number;
  voiceSpeed: number;
  musicEnabled: boolean;
  musicLabel: string;
  removeOriginalAudio: boolean;
  scenes: VideoSceneMarker[];
  isPreviewingMix: boolean;
  canPreviewMix: boolean;
  onSeek: (timeSec: number) => void;
  onVoiceStartChange: (nextStartSec: number) => void;
  onToggleMixPreview: () => void;
}

function fmtSec(sec: number): string {
  const safe = Math.max(0, Number.isFinite(sec) ? sec : 0);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export const VideoTimelineEditor: React.FC<VideoTimelineEditorProps> = ({
  videoDurationSec,
  currentTimeSec,
  voiceStartSec,
  voiceDurationSec,
  voiceSpeed,
  musicEnabled,
  musicLabel,
  removeOriginalAudio,
  scenes,
  isPreviewingMix,
  canPreviewMix,
  onSeek,
  onVoiceStartChange,
  onToggleMixPreview,
}) => {
  const safeDuration = Math.max(1, videoDurationSec);
  const effectiveVoiceDur = voiceDurationSec > 0 ? voiceDurationSec / Math.max(0.5, voiceSpeed) : 0;
  const voiceEndSec = voiceStartSec + effectiveVoiceDur;
  const overflows = voiceDurationSec > 0 && voiceEndSec > safeDuration + 0.15;

  const playheadPct = Math.max(0, Math.min(100, (currentTimeSec / safeDuration) * 100));
  const voiceLeftPct = Math.max(0, Math.min(100, (voiceStartSec / safeDuration) * 100));
  const voiceWidthPct =
    effectiveVoiceDur > 0
      ? Math.max(2, Math.min(100 - voiceLeftPct, (effectiveVoiceDur / safeDuration) * 100))
      : 0;

  const handleTrackClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onSeek(Number((ratio * safeDuration).toFixed(2)));
  };

  return (
    <div className="p-4 rounded-xl bg-[#0e0a17] border border-violet-300/15 space-y-3.5 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-semibold text-white">
            Video & Audio Timeline · टाइमलाइन
          </h4>
          <p className="text-[11px] text-zinc-400">
            Click any track or scene marker to seek. Preview mixed audio before rendering final MP4.
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleMixPreview}
          disabled={!canPreviewMix}
          className={`min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 ${
            isPreviewingMix
              ? 'bg-pink-600 hover:bg-pink-500 text-white'
              : 'bg-gradient-to-r from-violet-600 to-amber-500/90 hover:from-violet-500 hover:to-amber-400 text-white'
          }`}
        >
          {isPreviewingMix ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span>{isPreviewingMix ? 'Stop Preview' : 'Preview Mixed Audio'}</span>
        </button>
      </div>

      {/* Ruler */}
      <div className="flex items-center justify-between text-[10px] font-mono-num text-zinc-500 px-1">
        <span>0:00.0</span>
        <span>{fmtSec(safeDuration * 0.25)}</span>
        <span>{fmtSec(safeDuration * 0.5)}</span>
        <span>{fmtSec(safeDuration * 0.75)}</span>
        <span>{fmtSec(safeDuration)}</span>
      </div>

      {/* Tracks Container */}
      <div className="space-y-2.5">
        {/* Track 1: Video + Scene Markers */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] text-zinc-300">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Film className="w-3.5 h-3.5 text-violet-400" />
              Video Track ({fmtSec(safeDuration)})
            </span>
            {removeOriginalAudio && (
              <span className="inline-flex items-center gap-1 text-[10px] text-amber-300">
                <VolumeX className="w-3 h-3" /> Original Audio Removed
              </span>
            )}
          </div>
          <div
            onClick={handleTrackClick}
            className="relative h-10 rounded-lg bg-[#191229] border border-violet-300/18 overflow-hidden cursor-pointer select-none"
          >
            {/* Scene Markers */}
            {scenes.length > 0 ? (
              scenes.map((scene, idx) => {
                const left = Math.max(0, Math.min(100, (scene.startSec / safeDuration) * 100));
                const width = Math.max(
                  2,
                  Math.min(100 - left, ((scene.endSec - scene.startSec) / safeDuration) * 100)
                );
                return (
                  <button
                    key={`${scene.label}-${idx}`}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSeek(scene.startSec);
                    }}
                    title={`${scene.label} (${scene.startSec}s–${scene.endSec}s): ${scene.description}`}
                    style={{ left: `${left}%`, width: `${width}%` }}
                    className={`absolute top-0 bottom-0 px-1.5 text-left text-[10px] font-medium truncate border-r border-violet-200/25 cursor-pointer transition-colors ${
                      idx % 2 === 0
                        ? 'bg-violet-600/28 hover:bg-violet-500/40 text-violet-100'
                        : 'bg-purple-800/35 hover:bg-purple-700/45 text-purple-100'
                    }`}
                  >
                    {scene.label}
                  </button>
                );
              })
            ) : (
              <div className="h-full flex items-center px-3 text-[11px] text-zinc-400">
                Full Video Visuals (Analyze video to add scene markers)
              </div>
            )}

            {/* Playhead */}
            <div
              style={{ left: `${playheadPct}%` }}
              className="absolute top-0 bottom-0 w-0.5 bg-amber-300 pointer-events-none z-10"
            />
          </div>
        </div>

        {/* Track 2: AI Voice Track */}
        <div className="space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-300">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Mic2 className="w-3.5 h-3.5 text-pink-400" />
              AI Voice Track
            </span>
            <span
              className={`font-mono-num text-[10px] ${
                overflows ? 'text-rose-300 font-semibold' : 'text-zinc-400'
              }`}
            >
              {voiceDurationSec > 0
                ? `${fmtSec(voiceStartSec)} → ${fmtSec(voiceEndSec)} (${effectiveVoiceDur.toFixed(1)}s at ${voiceSpeed.toFixed(2)}x)${overflows ? ' · Exceeds video!' : ''}`
                : 'No voice generated yet'}
            </span>
          </div>
          <div
            onClick={handleTrackClick}
            className="relative h-9 rounded-lg bg-[#161024] border border-violet-300/15 overflow-hidden cursor-pointer"
          >
            {voiceDurationSec > 0 && (
              <div
                style={{ left: `${voiceLeftPct}%`, width: `${voiceWidthPct}%` }}
                className={`absolute top-1 bottom-1 rounded-md px-2 flex items-center text-[10px] font-semibold truncate border ${
                  overflows
                    ? 'bg-rose-500/35 border-rose-400/70 text-rose-100'
                    : 'bg-gradient-to-r from-violet-600/65 to-pink-600/65 border-pink-300/50 text-white'
                }`}
              >
                AI Narration ({effectiveVoiceDur.toFixed(1)}s)
              </div>
            )}
            <div
              style={{ left: `${playheadPct}%` }}
              className="absolute top-0 bottom-0 w-0.5 bg-amber-300 pointer-events-none z-10"
            />
          </div>
          <div className="flex items-center gap-2 pt-0.5">
            <label className="text-[10px] text-zinc-400 whitespace-nowrap shrink-0">
              Voice Start Time:
            </label>
            <input
              type="range"
              min={0}
              max={Math.max(0, Number((safeDuration - 0.5).toFixed(1)))}
              step={0.1}
              value={Math.min(voiceStartSec, Math.max(0, safeDuration - 0.5))}
              onChange={(e) => onVoiceStartChange(Number(e.target.value))}
              className="flex-1 accent-pink-500"
            />
            <span className="text-[10px] font-mono-num text-violet-300 w-10 text-right">
              {voiceStartSec.toFixed(1)}s
            </span>
          </div>
        </div>

        {/* Track 3: Background Music */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] text-zinc-300">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Music2 className="w-3.5 h-3.5 text-amber-300" />
              Background Music
            </span>
            <span className="text-[10px] text-zinc-400 truncate max-w-[60%]">
              {musicEnabled ? musicLabel : 'Off'}
            </span>
          </div>
          <div
            onClick={handleTrackClick}
            className="relative h-7 rounded-lg bg-[#161024] border border-violet-300/15 overflow-hidden cursor-pointer"
          >
            {musicEnabled ? (
              <div className="absolute inset-y-1 left-0 right-0 rounded-md bg-amber-500/22 border border-amber-300/35 px-2 flex items-center text-[10px] text-amber-100 truncate">
                {musicLabel}
              </div>
            ) : (
              <div className="h-full flex items-center px-3 text-[10px] text-zinc-500">
                Disabled — voice only
              </div>
            )}
            <div
              style={{ left: `${playheadPct}%` }}
              className="absolute top-0 bottom-0 w-0.5 bg-amber-300 pointer-events-none z-10"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
