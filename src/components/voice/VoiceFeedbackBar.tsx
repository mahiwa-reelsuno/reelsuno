import React, { useState } from 'react';
import { CheckCircle2, ThumbsDown, ThumbsUp } from 'lucide-react';
import type { AiProviderId, VoiceFeedbackTag } from '../../types/reel';
import { VOICE_FEEDBACK_META } from '../../lib/emotionDirector';

interface VoiceFeedbackBarProps {
  onSubmitFeedback: (
    tag: VoiceFeedbackTag,
    meta: {
      note?: string;
      providerUsed?: AiProviderId;
      voiceId?: string;
      emotionId?: string;
      contextLabel?: string;
    }
  ) => void;
  providerUsed?: AiProviderId;
  voiceId?: string;
  emotionId?: string;
  contextLabel?: string;
  learningEnabled?: boolean;
  compact?: boolean;
}

export const VoiceFeedbackBar: React.FC<VoiceFeedbackBarProps> = ({
  onSubmitFeedback,
  providerUsed,
  voiceId,
  emotionId,
  contextLabel,
  learningEnabled = true,
  compact = false,
}) => {
  const [note, setNote] = useState('');
  const [lastTag, setLastTag] = useState<VoiceFeedbackTag | null>(null);

  const handleClick = (tag: VoiceFeedbackTag) => {
    onSubmitFeedback(tag, {
      note: note.trim() || undefined,
      providerUsed,
      voiceId,
      emotionId,
      contextLabel,
    });
    setLastTag(tag);
    if (note.trim()) setNote('');
  };

  return (
    <div className={`rounded-xl border border-violet-300/15 bg-[#120d1d] ${compact ? 'p-3' : 'p-4'} space-y-2.5`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-violet-200">
          Voice Feedback & Local Refinement · प्रतिक्रिया दें
        </span>
        <span className="text-[11px] text-zinc-500">
          {learningEnabled
            ? 'Updates local direction prompts only (does not retrain AI models)'
            : 'Learning paused — feedback will not modify recommendations'}
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {VOICE_FEEDBACK_META.map((item) => {
          const isSelected = lastTag === item.tag;
          return (
            <button
              key={item.tag}
              type="button"
              title={item.hint}
              onClick={() => handleClick(item.tag)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                isSelected
                  ? item.positive
                    ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                    : 'bg-pink-500/20 border-pink-400/40 text-pink-200'
                  : 'bg-[#1a122a] border-violet-300/12 text-zinc-300 hover:border-violet-400/35 hover:text-white'
              }`}
            >
              {item.positive ? (
                <ThumbsUp className="w-3 h-3 shrink-0" />
              ) : (
                <ThumbsDown className="w-3 h-3 shrink-0" />
              )}
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {!compact && (
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional note (e.g., 'zindagi' word felt rushed)..."
            className="flex-1 px-3 py-2 rounded-lg bg-[#0d0915] border border-violet-300/15 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-pink-400/50"
          />
          {lastTag && (
            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300 px-2">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              Saved locally
            </span>
          )}
        </div>
      )}
    </div>
  );
};
