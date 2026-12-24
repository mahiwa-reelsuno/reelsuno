import React, { useState } from 'react';
import {
  CheckCircle2,
  CloudUpload,
  Download,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type {
  CreativePreferencesState,
  HindiSubtitleFont,
  SlideTransition,
  TextAlignment,
  TextAnimationStyle,
  UserFeedbackItem,
  VideoDuration,
} from '../../types/reel';
import {
  HINDI_FONT_OPTIONS,
  TEXT_ANIMATION_OPTIONS,
} from '../../lib/creativeDirector';

interface LearningPreferencesSectionProps {
  preferences: CreativePreferencesState;
  feedbackList: UserFeedbackItem[];
  signedInEmail: string | null;
  onUpdatePreferences: (updater: (prev: CreativePreferencesState) => CreativePreferencesState) => void;
  onDeleteEntry: (entryId: string) => void;
  onResetMemory: () => Promise<void>;
  onDeleteFeedback: (feedbackId: string) => Promise<void>;
  onSyncCloud: () => Promise<void>;
}

const TRANSITION_OPTIONS: SlideTransition[] = [
  'crossfade',
  'slide-up',
  'zoom-dissolve',
  'soft-flash',
];

export const LearningPreferencesSection: React.FC<LearningPreferencesSectionProps> = ({
  preferences,
  feedbackList,
  signedInEmail,
  onUpdatePreferences,
  onDeleteEntry,
  onResetMemory,
  onDeleteFeedback,
  onSyncCloud,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      preferences,
      feedback: feedbackList,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'reelsuno-creative-preferences.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setStatusMsg('Downloaded preferences & feedback backup as JSON.');
  };

  const handleCloudSync = async () => {
    setSyncing(true);
    setStatusMsg('');
    try {
      await onSyncCloud();
      setStatusMsg('Saved your creative preferences & memory to your reelsuno-e37d8 account.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Cloud sync failed.');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-5 min-w-0">
      <div className="pb-4 border-b border-violet-300/12 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-white">
            My Learning Preferences{' '}
            <span className="text-zinc-500 text-base font-normal">· मेरी पसंद मेमोरी</span>
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            Yahaan aap apni approved style preferences aur feedback dekh, edit ya delete kar sakte
            hain. Yeh deterministic user-saved defaults hain — koi external AI model train nahi hota.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportJson}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-violet-300/20 bg-[#161024] hover:bg-violet-500/15 text-xs text-zinc-200 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </button>
          {signedInEmail && (
            <button
              type="button"
              disabled={syncing}
              onClick={handleCloudSync}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
            >
              <CloudUpload className="w-3.5 h-3.5" />
              <span>{syncing ? 'Syncing...' : 'Sync to Account'}</span>
            </button>
          )}
        </div>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-xl bg-emerald-950/35 border border-emerald-500/35 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Master Toggle */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#120d1d] border border-violet-300/15 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-sm font-semibold text-white">Apply Saved Creative Defaults</div>
          <p className="text-xs text-zinc-400 mt-0.5">
            When enabled, new Shayari reels automatically start with your preferred font, glow,
            animation, and audio balance.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            onUpdatePreferences((prev) => ({ ...prev, learningEnabled: !prev.learningEnabled }))
          }
          className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
            preferences.learningEnabled
              ? 'bg-emerald-600/20 border-emerald-400/40 text-emerald-200'
              : 'bg-zinc-900 border-zinc-700 text-zinc-400'
          }`}
        >
          {preferences.learningEnabled ? 'Memory Active' : 'Memory Paused'}
        </button>
      </div>

      {/* Editable Style Defaults */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#120d1d] border border-violet-300/15 space-y-4">
        <h2 className="text-sm font-semibold text-white">Saved Default Settings</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          <label className="space-y-1.5">
            <span className="text-zinc-400">Preferred Hindi Font</span>
            <select
              value={preferences.preferredFont}
              onChange={(e) =>
                onUpdatePreferences((prev) => ({
                  ...prev,
                  preferredFont: e.target.value as HindiSubtitleFont,
                }))
              }
              className="w-full min-h-[40px] px-3 rounded-lg bg-[#0a0712] border border-violet-300/20 text-zinc-100"
            >
              {HINDI_FONT_OPTIONS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="text-zinc-400">Preferred Text Animation</span>
            <select
              value={preferences.preferredAnimation}
              onChange={(e) =>
                onUpdatePreferences((prev) => ({
                  ...prev,
                  preferredAnimation: e.target.value as TextAnimationStyle,
                }))
              }
              className="w-full min-h-[40px] px-3 rounded-lg bg-[#0a0712] border border-violet-300/20 text-zinc-100"
            >
              {TEXT_ANIMATION_OPTIONS.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label} · {a.labelHindi}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="text-zinc-400">Preferred Transition</span>
            <select
              value={preferences.preferredTransition}
              onChange={(e) =>
                onUpdatePreferences((prev) => ({
                  ...prev,
                  preferredTransition: e.target.value as SlideTransition,
                }))
              }
              className="w-full min-h-[40px] px-3 rounded-lg bg-[#0a0712] border border-violet-300/20 text-zinc-100"
            >
              {TRANSITION_OPTIONS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="text-zinc-400">Preferred Duration</span>
            <select
              value={preferences.preferredDuration}
              onChange={(e) =>
                onUpdatePreferences((prev) => ({
                  ...prev,
                  preferredDuration: Number(e.target.value) as VideoDuration,
                }))
              }
              className="w-full min-h-[40px] px-3 rounded-lg bg-[#0a0712] border border-violet-300/20 text-zinc-100 font-mono-num"
            >
              <option value={15}>15 seconds</option>
              <option value={30}>30 seconds</option>
              <option value={45}>45 seconds</option>
              <option value={60}>60 seconds</option>
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="text-zinc-400">Text Alignment</span>
            <select
              value={preferences.preferredTextAlign}
              onChange={(e) =>
                onUpdatePreferences((prev) => ({
                  ...prev,
                  preferredTextAlign: e.target.value as TextAlignment,
                }))
              }
              className="w-full min-h-[40px] px-3 rounded-lg bg-[#0a0712] border border-violet-300/20 text-zinc-100"
            >
              <option value="center">Center</option>
              <option value="left">Left</option>
              <option value="right">Right</option>
            </select>
          </label>

          <div className="space-y-1.5">
            <span className="text-zinc-400 block">Colors (Text · Highlight · Glow)</span>
            <div className="flex items-center gap-2">
              <input
                type="color"
                aria-label="Preferred text color"
                value={preferences.preferredTextColor}
                onChange={(e) =>
                  onUpdatePreferences((prev) => ({ ...prev, preferredTextColor: e.target.value }))
                }
                className="h-9 w-11 rounded bg-transparent border border-violet-300/20 cursor-pointer"
              />
              <input
                type="color"
                aria-label="Preferred highlight color"
                value={preferences.preferredHighlightColor}
                onChange={(e) =>
                  onUpdatePreferences((prev) => ({
                    ...prev,
                    preferredHighlightColor: e.target.value,
                  }))
                }
                className="h-9 w-11 rounded bg-transparent border border-violet-300/20 cursor-pointer"
              />
              <input
                type="color"
                aria-label="Preferred glow color"
                value={preferences.preferredGlowColor}
                onChange={(e) =>
                  onUpdatePreferences((prev) => ({ ...prev, preferredGlowColor: e.target.value }))
                }
                className="h-9 w-11 rounded bg-transparent border border-violet-300/20 cursor-pointer"
              />
            </div>
          </div>

          <label className="space-y-1.5">
            <div className="flex justify-between text-zinc-400">
              <span>Font Size</span>
              <span className="font-mono-num text-zinc-200">{preferences.preferredFontSize}px</span>
            </div>
            <input
              type="range"
              min={36}
              max={84}
              value={preferences.preferredFontSize}
              onChange={(e) =>
                onUpdatePreferences((prev) => ({
                  ...prev,
                  preferredFontSize: Number(e.target.value),
                }))
              }
              className="w-full accent-violet-500"
            />
          </label>

          <label className="space-y-1.5">
            <div className="flex justify-between text-zinc-400">
              <span>Music Volume</span>
              <span className="font-mono-num text-zinc-200">{preferences.preferredMusicVolume}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={preferences.preferredMusicVolume}
              onChange={(e) =>
                onUpdatePreferences((prev) => ({
                  ...prev,
                  preferredMusicVolume: Number(e.target.value),
                }))
              }
              className="w-full accent-pink-500"
            />
          </label>

          <label className="space-y-1.5">
            <div className="flex justify-between text-zinc-400">
              <span>Effect Intensity</span>
              <span className="font-mono-num text-zinc-200">
                {preferences.preferredEffectIntensity}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={preferences.preferredEffectIntensity}
              onChange={(e) =>
                onUpdatePreferences((prev) => ({
                  ...prev,
                  preferredEffectIntensity: Number(e.target.value),
                }))
              }
              className="w-full accent-amber-400"
            />
          </label>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={preferences.preferredUseEmojis}
            onChange={(e) =>
              onUpdatePreferences((prev) => ({ ...prev, preferredUseEmojis: e.target.checked }))
            }
            className="accent-violet-500"
          />
          <span>Include mood emojis on generated Shayari lines</span>
        </label>
      </div>

      {/* Saved Approved Rules / Entries */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#120d1d] border border-violet-300/15 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-white">
            Approved Memory Rules ({preferences.savedEntries.length})
          </h2>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="min-h-[34px] inline-flex items-center gap-1.5 px-3 rounded-lg border border-rose-400/25 text-xs text-rose-300 hover:bg-rose-500/10 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset All</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  await onResetMemory();
                  setConfirmReset(false);
                  setStatusMsg('Reset all saved creative preferences back to defaults.');
                }}
                className="min-h-[34px] px-3 rounded-lg bg-rose-600 text-xs font-semibold text-white cursor-pointer"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[34px] px-3 rounded-lg border border-zinc-700 text-xs text-zinc-300 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        {preferences.savedEntries.length === 0 ? (
          <p className="text-xs text-zinc-400">
            No approved memory rules yet. Chat in &ldquo;My AI Creative Assistant&rdquo; and click
            &ldquo;Save Preference&rdquo; on any proposal to store it here.
          </p>
        ) : (
          <div className="space-y-2">
            {preferences.savedEntries.map((entry) => (
              <div
                key={entry.id}
                className="p-3 rounded-xl bg-[#0a0712] border border-violet-300/12 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-medium text-zinc-100">{entry.label}</div>
                  <div className="text-zinc-400 mt-0.5 break-words">
                    Value: <span className="text-violet-300 font-mono-num">{String(entry.value)}</span>
                    {entry.sourceCommand ? ` · From "${entry.sourceCommand}"` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteEntry(entry.id)}
                  aria-label={`Delete ${entry.label}`}
                  className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg border border-rose-400/20 text-rose-300 hover:bg-rose-500/10 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Feedback History */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#120d1d] border border-violet-300/15 space-y-3">
        <h2 className="text-sm font-semibold text-white">
          Feedback History ({feedbackList.length})
        </h2>
        {feedbackList.length === 0 ? (
          <p className="text-xs text-zinc-400">
            No feedback saved yet. Rate any reel inside &ldquo;My AI Creative Assistant&rdquo; to
            keep track of what works best.
          </p>
        ) : (
          <div className="space-y-2">
            {feedbackList.map((fb) => (
              <div
                key={fb.id}
                className="p-3 rounded-xl bg-[#0a0712] border border-violet-300/12 flex items-start justify-between gap-3 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="text-zinc-200 font-medium capitalize">
                    {fb.rating} · {fb.projectTitle || 'Reel Project'}
                  </div>
                  {fb.note && <p className="text-zinc-400 break-words">{fb.note}</p>}
                  <div className="text-[10px] text-zinc-500">
                    {new Date(fb.createdAt).toLocaleString()}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteFeedback(fb.id)}
                  aria-label="Delete feedback entry"
                  className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg border border-rose-400/20 text-rose-300 hover:bg-rose-500/10 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
