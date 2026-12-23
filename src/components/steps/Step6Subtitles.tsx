import React from 'react';
import { ArrowLeft, ArrowRight, Plus, RefreshCw, Trash2 } from 'lucide-react';
import type { HindiSubtitleFont, ReelProject, SubtitleCue } from '../../types/reel';
import { splitShayariIntoSubtitleCues } from '../../lib/sampleTemplates';

interface Step6SubtitlesProps {
  project: ReelProject;
  showHindiTips: boolean;
  onChange: (updater: (prev: ReelProject) => ReelProject) => void;
  onSeekPreview: (timeSec: number) => void;
  onPrevStep: () => void;
  onNextStep: () => void;
}

const HINDI_FONT_OPTIONS: Array<{ font: HindiSubtitleFont; label: string }> = [
  { font: 'Tiro Devanagari Hindi', label: 'Tiro Devanagari (Poetic Classic · काव्य)' },
  { font: 'Noto Sans Devanagari', label: 'Noto Sans Devanagari (Clean Modern · आधुनिक)' },
  { font: 'Kalam', label: 'Kalam (Handwritten Diary · हस्तलिखित)' },
  { font: 'Rozha One', label: 'Rozha One (Bold Editorial · बोल्ड)' },
  { font: 'Hind', label: 'Hind (Crisp Reel Subtitle · स्पष्ट)' },
  { font: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans (Hinglish Contemporary)' },
];

export const Step6Subtitles: React.FC<Step6SubtitlesProps> = ({
  project,
  showHindiTips,
  onChange,
  onSeekPreview,
  onPrevStep,
  onNextStep,
}) => {
  const handleAutoDivideFromShayari = () => {
    onChange((prev) => ({
      ...prev,
      subtitles: splitShayariIntoSubtitleCues(prev.shayariText, prev.duration),
    }));
  };

  const handleUpdateCue = (id: string, patch: Partial<SubtitleCue>) => {
    onChange((prev) => ({
      ...prev,
      subtitles: prev.subtitles.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  };

  const handleAddCue = () => {
    onChange((prev) => {
      const lastEnd =
        prev.subtitles.length > 0
          ? prev.subtitles[prev.subtitles.length - 1].endTime
          : 0.5;
      const start = Number(Math.min(prev.duration - 2, lastEnd + 0.2).toFixed(2));
      const end = Number(Math.min(prev.duration - 0.3, start + 3.5).toFixed(2));
      const nextCue: SubtitleCue = {
        id: `cue-${Date.now()}`,
        text: 'नई शायरी लाइन यहाँ लिखें',
        startTime: Math.max(0, start),
        endTime: Math.max(start + 0.8, end),
        highlightWords: '',
      };
      return {
        ...prev,
        subtitles: [...prev.subtitles, nextCue],
      };
    });
  };

  const handleDeleteCue = (id: string) => {
    onChange((prev) => ({
      ...prev,
      subtitles: prev.subtitles.filter((c) => c.id !== id),
    }));
  };

  return (
    <div className="space-y-6 min-w-0">
      <div>
        <h2 className="text-lg sm:text-xl font-semibold text-white">
          06. Hindi Text & Safe-Zone Subtitles · सबटाइटल और फ़ॉन्ट
        </h2>
        {showHindiTips && (
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            आपकी शायरी अपने-आप सबटाइटल लाइनों में बँट गई है। यहाँ देवनागरी फ़ॉन्ट, रंग, पोज़िशन, ख़ास शब्दों का हाइलाइट और समय बदलें।
          </p>
        )}
      </div>

      <div className="p-4 sm:p-5 rounded-xl bg-[#161024] border border-violet-300/12 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-zinc-300">
              Devanagari / Hinglish Font · फ़ॉन्ट चुनें
            </label>
            <select
              value={project.subtitleStyle.fontFamily}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  subtitleStyle: {
                    ...prev.subtitleStyle,
                    fontFamily: e.target.value as HindiSubtitleFont,
                  },
                }))
              }
              className="w-full min-h-[42px] px-3 py-2 rounded-lg bg-[#0d0915] border border-violet-300/15 text-sm text-zinc-100"
            >
              {HINDI_FONT_OPTIONS.map((opt) => (
                <option key={opt.font} value={opt.font}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-300">Text Color</label>
              <div className="flex items-center gap-2 min-h-[42px] px-3 py-1.5 rounded-lg bg-[#0d0915] border border-violet-300/15">
                <input
                  type="color"
                  value={project.subtitleStyle.textColor}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      subtitleStyle: { ...prev.subtitleStyle, textColor: e.target.value },
                    }))
                  }
                  className="w-6 h-6 rounded cursor-pointer bg-transparent border-0 shrink-0"
                />
                <span className="text-xs font-mono-num text-zinc-300 truncate">
                  {project.subtitleStyle.textColor}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-300">Highlight</label>
              <div className="flex items-center gap-2 min-h-[42px] px-3 py-1.5 rounded-lg bg-[#0d0915] border border-violet-300/15">
                <input
                  type="color"
                  value={project.subtitleStyle.highlightColor}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      subtitleStyle: {
                        ...prev.subtitleStyle,
                        highlightColor: e.target.value,
                      },
                    }))
                  }
                  className="w-6 h-6 rounded cursor-pointer bg-transparent border-0 shrink-0"
                />
                <span className="text-xs font-mono-num text-zinc-300 truncate">
                  {project.subtitleStyle.highlightColor}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <div className="flex justify-between text-xs text-zinc-400 mb-1">
              <span>Font Size</span>
              <span className="font-mono-num">{project.subtitleStyle.fontSize}px</span>
            </div>
            <input
              type="range"
              min={34}
              max={82}
              step={2}
              value={project.subtitleStyle.fontSize}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  subtitleStyle: {
                    ...prev.subtitleStyle,
                    fontSize: Number(e.target.value),
                  },
                }))
              }
              className="w-full accent-violet-500"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs text-zinc-400 mb-1">
              <span>Safe Position (Y)</span>
              <span className="font-mono-num">{project.subtitleStyle.verticalPosition}%</span>
            </div>
            <input
              type="range"
              min={20}
              max={76}
              step={1}
              value={project.subtitleStyle.verticalPosition}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  subtitleStyle: {
                    ...prev.subtitleStyle,
                    verticalPosition: Number(e.target.value),
                  },
                }))
              }
              className="w-full accent-violet-500"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs text-zinc-400 mb-1">
              <span>Text Shadow</span>
              <span className="font-mono-num">{project.subtitleStyle.shadowIntensity}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={project.subtitleStyle.shadowIntensity}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  subtitleStyle: {
                    ...prev.subtitleStyle,
                    shadowIntensity: Number(e.target.value),
                  },
                }))
              }
              className="w-full accent-violet-500"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs text-zinc-400 mb-1">
              <span>Backdrop Box</span>
              <span className="font-mono-num">{project.subtitleStyle.backdropOpacity}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={85}
              step={5}
              value={project.subtitleStyle.backdropOpacity}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  subtitleStyle: {
                    ...prev.subtitleStyle,
                    backdropOpacity: Number(e.target.value),
                  },
                }))
              }
              className="w-full accent-violet-500"
            />
          </div>
        </div>

        <label className="flex items-start sm:items-center gap-2.5 text-xs text-zinc-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={project.subtitleStyle.showSafeZoneGuide}
            onChange={(e) =>
              onChange((prev) => ({
                ...prev,
                subtitleStyle: {
                  ...prev.subtitleStyle,
                  showSafeZoneGuide: e.target.checked,
                },
              }))
            }
            className="rounded accent-violet-500 w-4 h-4 mt-0.5 sm:mt-0 shrink-0"
          />
          <span>
            Preview Instagram Reels Safe Area Boundary (Guide is hidden automatically in final MP4)
          </span>
        </label>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-zinc-200">
            Subtitle Lines ({project.subtitles.length})
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleAutoDivideFromShayari}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg border border-violet-300/20 bg-[#150f23] hover:bg-violet-500/10 text-zinc-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Re-split from Shayari</span>
            </button>
            <button
              type="button"
              onClick={handleAddCue}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Line</span>
            </button>
          </div>
        </div>

        {project.subtitles.length === 0 ? (
          <div className="p-6 rounded-xl bg-[#150f23] border border-violet-300/12 text-center text-xs text-zinc-400">
            No subtitle lines yet. Enter Shayari in Step 1 or click &ldquo;Add Line&rdquo;.
          </div>
        ) : (
          <div className="space-y-2.5">
            {project.subtitles.map((cue, idx) => (
              <div
                key={cue.id}
                onClick={() => onSeekPreview(cue.startTime + 0.25)}
                className="p-3.5 rounded-xl bg-[#150f23] border border-violet-300/12 hover:border-violet-300/25 space-y-2.5"
              >
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono-num text-violet-300 shrink-0">
                    #{idx + 1}
                  </span>
                  <input
                    type="text"
                    value={cue.text}
                    onChange={(e) => handleUpdateCue(cue.id, { text: e.target.value })}
                    placeholder="हिंदी या Hinglish सबटाइटल लाइन..."
                    className="flex-1 min-w-0 min-h-[40px] px-3 py-1.5 rounded-lg bg-[#0d0915] border border-violet-300/15 text-sm text-zinc-100"
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteCue(cue.id);
                    }}
                    aria-label="Delete subtitle line"
                    className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-rose-400 hover:bg-rose-500/10 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-zinc-400 shrink-0 w-14">Start (s):</span>
                    <input
                      type="number"
                      min={0}
                      max={project.duration}
                      step={0.1}
                      value={cue.startTime}
                      onChange={(e) =>
                        handleUpdateCue(cue.id, { startTime: Number(e.target.value) })
                      }
                      className="w-full min-h-[36px] px-2.5 py-1 rounded bg-[#0d0915] border border-violet-300/15 font-mono-num text-zinc-100"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-zinc-400 shrink-0 w-14">End (s):</span>
                    <input
                      type="number"
                      min={0.2}
                      max={project.duration}
                      step={0.1}
                      value={cue.endTime}
                      onChange={(e) =>
                        handleUpdateCue(cue.id, { endTime: Number(e.target.value) })
                      }
                      className="w-full min-h-[36px] px-2.5 py-1 rounded bg-[#0d0915] border border-violet-300/15 font-mono-num text-zinc-100"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-zinc-400 shrink-0 w-14">Highlight:</span>
                    <input
                      type="text"
                      value={cue.highlightWords}
                      onChange={(e) =>
                        handleUpdateCue(cue.id, { highlightWords: e.target.value })
                      }
                      placeholder="शाम, यादें..."
                      className="w-full min-h-[36px] px-2.5 py-1 rounded bg-[#0d0915] border border-violet-300/15 text-zinc-100"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-3 border-t border-violet-300/10">
        <button
          type="button"
          onClick={onPrevStep}
          className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-lg border border-violet-300/20 text-zinc-300 hover:text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <button
          type="button"
          onClick={onNextStep}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>Next: Timeline Video Editor · टाइमलाइन एडिटर</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
