import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Film,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import type { ReelProject, SubtitleCue } from '../../types/reel';
import { distributeSlidesAcrossDuration } from '../../lib/sampleTemplates';

interface Step7VideoEditorProps {
  project: ReelProject;
  showHindiTips: boolean;
  currentTime: number;
  isPlaying: boolean;
  onTimeChange: (t: number) => void;
  onPlayingChange: (playing: boolean) => void;
  onChange: (updater: (prev: ReelProject) => ReelProject) => void;
  onPrevStep: () => void;
  onProceedToRender: () => void;
  compactDock?: boolean;
  onCollapseDock?: () => void;
}

export const Step7VideoEditor: React.FC<Step7VideoEditorProps> = ({
  project,
  showHindiTips,
  currentTime,
  isPlaying,
  onTimeChange,
  onPlayingChange,
  onChange,
  onPrevStep,
  onProceedToRender,
  compactDock = false,
  onCollapseDock,
}) => {
  const [selectedCueId, setSelectedCueId] = useState<string>(
    project.subtitles[0]?.id || ''
  );

  const totalSlidesSec = Number(
    project.slides.reduce((acc, s) => acc + s.duration, 0).toFixed(2)
  );

  const handleSlideDurationEdit = (slideId: string, newDur: number) => {
    const clamped = Math.max(1, Math.min(project.duration, Number(newDur) || 1));
    onChange((prev) => ({
      ...prev,
      slides: prev.slides.map((s) => (s.id === slideId ? { ...s, duration: clamped } : s)),
    }));
  };

  const handleSwapSlideOrder = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= project.slides.length) return;
    onChange((prev) => {
      const next = [...prev.slides];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return { ...prev, slides: next };
    });
  };

  const handleUpdateCue = (id: string, patch: Partial<SubtitleCue>) => {
    onChange((prev) => ({
      ...prev,
      subtitles: prev.subtitles.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  };

  const activeCue =
    project.subtitles.find((c) => c.id === selectedCueId) || project.subtitles[0] || null;

  const playheadPct = Math.max(0, Math.min(100, (currentTime / project.duration) * 100));

  const handleTimelineClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onTimeChange(Number((ratio * project.duration).toFixed(2)));
  };

  return (
    <div className={`${compactDock ? 'space-y-4' : 'space-y-6'} min-w-0`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className={`${compactDock ? 'text-sm sm:text-base' : 'text-lg sm:text-xl'} font-semibold text-white truncate`}>
            {compactDock
              ? 'Timeline Dock · मल्टी-ट्रैक टाइमलाइन'
              : '07. Multi-Track Video Editor · टाइमलाइन वीडियो एडिटर'}
          </h2>
          {!compactDock && showHindiTips && (
            <p className="text-xs sm:text-sm text-zinc-400 mt-1">
              तस्वीरों का समय व क्रम बदलें, सबटाइटल टाइमिंग एडजस्ट करें, आवाज़ व संगीत का बैलेंस जाँचें और MP4 रेंडर करें।
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {compactDock && onCollapseDock && (
            <button
              type="button"
              onClick={onCollapseDock}
              className="min-h-[38px] px-3 rounded-xl border border-white/12 bg-[#1a1a20] text-xs text-zinc-300 hover:text-white cursor-pointer"
            >
              Collapse
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onPlayingChange(false);
              onProceedToRender();
            }}
            className="inline-flex items-center gap-2 min-h-[38px] px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-105 text-zinc-950 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Film className="w-4 h-4" />
            <span>Render Video</span>
          </button>
        </div>
      </div>

      <div className="p-3.5 rounded-2xl bg-[#141418] border border-white/10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onPlayingChange(!isPlaying)}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-105 text-zinc-950 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Pause' : 'Play Preview'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onPlayingChange(false);
              onTimeChange(0);
            }}
            className="inline-flex items-center gap-1 min-h-[40px] px-2.5 py-1.5 rounded-xl border border-white/12 text-zinc-300 hover:text-white hover:border-amber-400/40 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>0:00</span>
          </button>
        </div>

        <div className="text-xs text-zinc-300 font-mono-num">
          {currentTime.toFixed(1)}s / {project.duration}.0s
        </div>
      </div>

      <div className="p-3.5 sm:p-4 rounded-2xl bg-[#141418] border border-white/10 space-y-3 overflow-x-auto">
        <div className="min-w-[280px] space-y-3">
          <div
            onClick={handleTimelineClick}
            className="relative h-7 bg-[#0c0c0f] rounded border border-white/10 cursor-pointer select-none flex items-center justify-between px-2 text-[10px] font-mono-num text-zinc-500"
          >
            <span>0s</span>
            <span>{Math.round(project.duration * 0.25)}s</span>
            <span>{Math.round(project.duration * 0.5)}s</span>
            <span>{Math.round(project.duration * 0.75)}s</span>
            <span>{project.duration}s</span>
            <div
              style={{ left: `${playheadPct}%` }}
              className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-amber-400"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span>Images ({project.slides.length})</span>
              <span className="font-mono-num">
                {totalSlidesSec}s / {project.duration}s
              </span>
            </div>
            <div
              onClick={handleTimelineClick}
              className="relative h-12 bg-[#0c0c0f] rounded-lg border border-white/10 overflow-hidden flex cursor-pointer"
            >
              {project.slides.length === 0 ? (
                <div className="w-full flex items-center justify-center text-xs text-zinc-500">
                  No images added yet (Add in Step 2)
                </div>
              ) : (
                project.slides.map((slide, idx) => {
                  const widthPct = Math.max(4, (slide.duration / project.duration) * 100);
                  return (
                    <div
                      key={slide.id}
                      style={{ width: `${widthPct}%` }}
                      className="h-full border-r border-white/15 bg-amber-500/12 px-1 flex items-center gap-1 overflow-hidden"
                    >
                      {slide.imageUrl ? (
                        <img
                          src={slide.imageUrl}
                          alt={slide.name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-5 h-7 object-cover rounded shrink-0"
                        />
                      ) : null}
                      <span className="text-[10px] text-zinc-200 truncate hidden sm:inline">
                        #{idx + 1} ({slide.duration}s)
                      </span>
                    </div>
                  );
                })
              )}
              <div
                style={{ left: `${playheadPct}%` }}
                className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-amber-400"
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-[11px] text-zinc-400">
              Subtitles ({project.subtitles.length} cues — tap to edit)
            </div>
            <div className="relative h-9 bg-[#0c0c0f] rounded-lg border border-white/10 overflow-hidden">
              {project.subtitles.map((cue) => {
                const leftPct = Math.max(0, (cue.startTime / project.duration) * 100);
                const widthPct = Math.max(
                  3,
                  ((cue.endTime - cue.startTime) / project.duration) * 100
                );
                const isSelected = activeCue?.id === cue.id;
                return (
                  <button
                    key={cue.id}
                    type="button"
                    onClick={() => {
                      setSelectedCueId(cue.id);
                      onTimeChange(cue.startTime + 0.15);
                    }}
                    style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                    className={`absolute top-1 bottom-1 rounded px-1.5 text-[10px] truncate text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-amber-400 text-zinc-950 font-semibold'
                        : 'bg-amber-500/20 border border-amber-400/25 text-amber-100 hover:bg-amber-500/35'
                    }`}
                  >
                    {cue.text}
                  </button>
                );
              })}
              <div
                style={{ left: `${playheadPct}%` }}
                className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-amber-400"
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-[11px] text-zinc-400">Voice Track · हिंदी वॉयसओवर</div>
            <div className="relative h-8 bg-[#0c0c0f] rounded-lg border border-white/10 overflow-hidden flex items-center px-2">
              {project.voiceover.source !== 'none' && project.voiceover.audioDataUrl ? (
                <div
                  style={{
                    left: `${(0.45 / project.duration) * 100}%`,
                    width: `${Math.min(
                      96,
                      ((project.voiceover.durationSec / project.voiceover.speed) /
                        project.duration) *
                        100
                    )}%`,
                  }}
                  className="absolute top-1 bottom-1 rounded bg-emerald-600/45 border border-emerald-400/40 px-2 flex items-center text-[10px] text-emerald-100 truncate"
                >
                  {project.voiceover.label} · {project.voiceover.volume}%
                </div>
              ) : (
                <span className="text-[11px] text-zinc-500">
                  No voiceover (Optional — Step 4)
                </span>
              )}
              <div
                style={{ left: `${playheadPct}%` }}
                className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-amber-400"
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-[11px] text-zinc-400">Music Track · बैकग्राउंड संगीत</div>
            <div className="relative h-8 bg-[#0c0c0f] rounded-lg border border-white/10 overflow-hidden flex items-center">
              {project.music.source !== 'none' ? (
                <div className="w-full mx-1 h-6 rounded bg-amber-500/25 border border-amber-400/35 px-2 flex items-center justify-between text-[10px] text-amber-100 gap-2">
                  <span className="truncate">{project.music.title}</span>
                  <span className="font-mono-num shrink-0">
                    {project.music.volume}%{' '}
                    {project.music.autoDuckWhenVoicePlays ? '· Duck' : ''}
                  </span>
                </div>
              ) : (
                <span className="px-2 text-[11px] text-zinc-500">Music Muted</span>
              )}
              <div
                style={{ left: `${playheadPct}%` }}
                className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-amber-400"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-4 rounded-2xl bg-[#141418] border border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-white">
              Image Order & Duration
            </span>
            {project.slides.length > 0 && Math.abs(totalSlidesSec - project.duration) > 0.2 && (
              <button
                type="button"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    slides: distributeSlidesAcrossDuration(prev.slides, prev.duration),
                  }))
                }
                className="text-[11px] text-amber-300 hover:text-amber-200 underline cursor-pointer shrink-0"
              >
                Auto-fit {project.duration}s
              </button>
            )}
          </div>

          {project.slides.length === 0 ? (
            <p className="text-xs text-zinc-500">No slides added yet.</p>
          ) : (
            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {project.slides.map((slide, idx) => (
                <div
                  key={slide.id}
                  className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[#0c0c0f] border border-white/10 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {slide.imageUrl ? (
                      <img
                        src={slide.imageUrl}
                        alt={slide.name}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-7 h-9 object-cover rounded shrink-0"
                      />
                    ) : null}
                    <span className="text-zinc-200 truncate">
                      {idx + 1}. {slide.name}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <input
                      type="number"
                      min={1}
                      max={project.duration}
                      step={0.5}
                      value={slide.duration}
                      onChange={(e) =>
                        handleSlideDurationEdit(slide.id, Number(e.target.value))
                      }
                      aria-label={`Slide ${idx + 1} duration`}
                      className="w-14 min-h-[34px] px-1.5 py-1 rounded bg-[#141418] border border-white/12 font-mono-num text-zinc-100 text-right"
                    />
                    <span className="text-zinc-500">s</span>
                    <button
                      type="button"
                      disabled={idx === 0}
                      aria-label="Move earlier"
                      onClick={() => handleSwapSlideOrder(idx, -1)}
                      className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded hover:bg-amber-500/15 text-zinc-300 disabled:opacity-30 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === project.slides.length - 1}
                      aria-label="Move later"
                      onClick={() => handleSwapSlideOrder(idx, 1)}
                      className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded hover:bg-amber-500/15 text-zinc-300 disabled:opacity-30 cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-4 rounded-2xl bg-[#141418] border border-white/10 space-y-4">
          <div className="space-y-3">
            <span className="text-xs font-semibold text-white">Quick Audio Mixer</span>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex justify-between text-[11px] text-zinc-400 mb-1">
                  <span>Voice</span>
                  <span className="font-mono-num">{project.voiceover.volume}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={150}
                  step={5}
                  value={project.voiceover.volume}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      voiceover: {
                        ...prev.voiceover,
                        volume: Number(e.target.value),
                      },
                    }))
                  }
                  className="w-full accent-amber-500"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-zinc-400 mb-1">
                  <span>Music</span>
                  <span className="font-mono-num">{project.music.volume}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={project.music.volume}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      music: { ...prev.music, volume: Number(e.target.value) },
                    }))
                  }
                  className="w-full accent-amber-500"
                />
              </div>
            </div>
          </div>

          {activeCue && (
            <div className="pt-3 border-t border-white/10 space-y-2">
              <span className="text-xs font-semibold text-white">Selected Subtitle Cue</span>
              <input
                type="text"
                value={activeCue.text}
                onChange={(e) => handleUpdateCue(activeCue.id, { text: e.target.value })}
                className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-[#0c0c0f] border border-white/12 text-xs text-zinc-100 focus:border-amber-400/60 focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="text-zinc-400 shrink-0">Start:</span>
                  <input
                    type="number"
                    min={0}
                    max={project.duration}
                    step={0.1}
                    value={activeCue.startTime}
                    onChange={(e) =>
                      handleUpdateCue(activeCue.id, {
                        startTime: Number(e.target.value),
                      })
                    }
                    className="w-full min-h-[34px] px-2 py-1 rounded bg-[#0c0c0f] border border-white/12 font-mono-num text-zinc-100"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-zinc-400 shrink-0">End:</span>
                  <input
                    type="number"
                    min={0.2}
                    max={project.duration}
                    step={0.1}
                    value={activeCue.endTime}
                    onChange={(e) =>
                      handleUpdateCue(activeCue.id, {
                        endTime: Number(e.target.value),
                      })
                    }
                    className="w-full min-h-[34px] px-2 py-1 rounded bg-[#0c0c0f] border border-white/12 font-mono-num text-zinc-100"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-3 border-t border-white/10">
        <button
          type="button"
          onClick={onPrevStep}
          className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-xl border border-white/15 text-zinc-300 hover:text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onPlayingChange(false);
            onProceedToRender();
          }}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-105 text-zinc-950 text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>Next: Export MP4 · MP4 एक्सपोर्ट</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
