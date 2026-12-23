import React from 'react';
import { ArrowLeft, ArrowRight, Sparkles } from 'lucide-react';
import type {
  ReelProject,
  SlideEffect,
  SlideTransition,
  VideoDuration,
  VideoResolution,
} from '../../types/reel';
import {
  distributeSlidesAcrossDuration,
  splitShayariIntoSubtitleCues,
} from '../../lib/sampleTemplates';

interface Step3VideoSettingsProps {
  project: ReelProject;
  showHindiTips: boolean;
  onChange: (updater: (prev: ReelProject) => ReelProject) => void;
  onPrevStep: () => void;
  onNextStep: () => void;
}

export const Step3VideoSettings: React.FC<Step3VideoSettingsProps> = ({
  project,
  showHindiTips,
  onChange,
  onPrevStep,
  onNextStep,
}) => {
  const handleDurationChange = (newDuration: VideoDuration) => {
    onChange((prev) => ({
      ...prev,
      duration: newDuration,
      slides: distributeSlidesAcrossDuration(prev.slides, newDuration),
      subtitles:
        prev.shayariText.trim().length > 0
          ? splitShayariIntoSubtitleCues(prev.shayariText, newDuration)
          : prev.subtitles,
    }));
  };

  const handleResolutionChange = (res: VideoResolution) => {
    onChange((prev) => ({ ...prev, resolution: res }));
  };

  const handleApplyEffectAll = (effect: SlideEffect) => {
    onChange((prev) => ({
      ...prev,
      globalEffect: effect,
      slides: prev.slides.map((s) => ({ ...s, effect })),
    }));
  };

  const handleApplyTransitionAll = (transition: SlideTransition) => {
    onChange((prev) => ({
      ...prev,
      globalTransition: transition,
      slides: prev.slides.map((s) => ({ ...s, transition })),
    }));
  };

  return (
    <div className="space-y-6 min-w-0">
      <div>
        <h2 className="text-lg sm:text-xl font-semibold text-white">
          03. Video Settings · वीडियो की लंबाई और क्वालिटी
        </h2>
        {showHindiTips && (
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            इंस्टाग्राम रील्स के लिए 9:16 वर्टिकल साइज सेट है। अपनी पसंद की अवधि (30, 45 या 60 सेकंड) और क्वालिटी (720p या 1080p) चुनें।
          </p>
        )}
      </div>

      <div className="p-4 rounded-xl bg-[#161024] border border-violet-300/12 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-300">
        <div>
          <span className="font-semibold text-white">Aspect Ratio: 9:16 Vertical</span>
          <span className="mx-2 text-zinc-500">·</span>
          <span>Reels, Shorts & Status Ready</span>
        </div>
        <div className="font-mono-num text-violet-300">
          Total: {project.duration}.0s · {project.slides.length} slides
        </div>
      </div>

      <div className="space-y-2">
        <label className="block text-xs font-medium text-zinc-300">
          Reel Duration · कुल वीडियो समय
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {([30, 45, 60] as VideoDuration[]).map((dur) => {
            const active = project.duration === dur;
            const perSlide =
              project.slides.length > 0 ? (dur / project.slides.length).toFixed(1) : dur;
            return (
              <button
                key={dur}
                type="button"
                onClick={() => handleDurationChange(dur)}
                className={`p-3.5 min-h-[60px] rounded-xl border text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-violet-600/20 border-pink-500 text-white'
                    : 'bg-[#150f23] border-violet-300/12 text-zinc-300 hover:border-violet-300/30'
                }`}
              >
                <div className="text-base font-semibold font-mono-num">{dur} Seconds</div>
                <div className="text-[11px] text-zinc-400 mt-0.5 font-mono-num">
                  {project.slides.length > 0
                    ? `~${perSlide}s per image`
                    : 'Auto-distributes images'}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <label className="block text-xs font-medium text-zinc-300">
          Output Resolution · वीडियो रेज़ोल्यूशन
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(
            [
              {
                res: '720p' as VideoResolution,
                dims: '720 × 1280 px',
                desc: 'Fast rendering · Recommended for mobile & low-end PCs',
              },
              {
                res: '1080p' as VideoResolution,
                dims: '1080 × 1920 px',
                desc: 'Full HD crisp Devanagari text · Larger MP4 file',
              },
            ] as const
          ).map((item) => {
            const active = project.resolution === item.res;
            return (
              <button
                key={item.res}
                type="button"
                onClick={() => handleResolutionChange(item.res)}
                className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-violet-600/20 border-pink-500 text-white'
                    : 'bg-[#150f23] border-violet-300/12 text-zinc-300 hover:border-violet-300/30'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold font-mono-num">{item.res}</span>
                  <span className="text-xs text-zinc-400 font-mono-num">{item.dims}</span>
                </div>
                <p className="text-xs text-zinc-400 mt-1">{item.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className="block text-xs font-medium text-zinc-300">
            Animation Effect · एनिमेशन इफ़ेक्ट
          </label>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { id: 'zoom-in', label: 'Zoom-In' },
                { id: 'zoom-out', label: 'Zoom-Out' },
                { id: 'fade', label: 'Soft Fade' },
                { id: 'slow-motion', label: 'Slow-Motion' },
              ] as Array<{ id: SlideEffect; label: string }>
            ).map((eff) => (
              <button
                key={eff.id}
                type="button"
                onClick={() => handleApplyEffectAll(eff.id)}
                className={`min-h-[42px] px-3 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  project.globalEffect === eff.id
                    ? 'bg-violet-600 text-white border-violet-400'
                    : 'bg-[#150f23] border-violet-300/12 text-zinc-300 hover:text-white'
                }`}
              >
                {eff.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-medium text-zinc-300">
            Slide Transition · ट्रांज़िशन
          </label>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { id: 'crossfade', label: 'Crossfade' },
                { id: 'zoom-dissolve', label: 'Zoom Dissolve' },
                { id: 'slide-up', label: 'Slide-Up' },
                { id: 'soft-flash', label: 'Warm Glow' },
              ] as Array<{ id: SlideTransition; label: string }>
            ).map((tr) => (
              <button
                key={tr.id}
                type="button"
                onClick={() => handleApplyTransitionAll(tr.id)}
                className={`min-h-[42px] px-3 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  project.globalTransition === tr.id
                    ? 'bg-violet-600 text-white border-violet-400'
                    : 'bg-[#150f23] border-violet-300/12 text-zinc-300 hover:text-white'
                }`}
              >
                {tr.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {project.slides.length > 0 && (
        <button
          type="button"
          onClick={() =>
            onChange((prev) => ({
              ...prev,
              slides: distributeSlidesAcrossDuration(prev.slides, prev.duration),
            }))
          }
          className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg border border-violet-300/20 bg-[#150f23] hover:bg-violet-500/10 text-xs text-zinc-200 font-medium transition-colors cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5 text-violet-400" />
          <span>Re-balance Slide Durations Evenly ({project.duration}s)</span>
        </button>
      )}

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
          <span>Next: Hindi Voice Studio · आवाज़ जोड़ें</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
