import React, { useState } from 'react';
import {
  CheckCircle2,
  CloudOff,
  CloudUpload,
  Loader2,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type {
  CreativePreferencesState,
  HindiSubtitleFont,
  IndividualCreativeMemory,
  SlideTransition,
  TextAlignment,
  TextAnimationStyle,
  UserFeedbackItem,
  VideoDuration,
} from '../../types/reel';
import {
  HINDI_FONT_OPTIONS,
  REEL_TEMPLATES,
  TEXT_ANIMATION_OPTIONS,
} from '../../lib/creativeDirector';
import {
  getCommonlyRejectedEffects,
  getTopTemplateRanking,
} from '../../lib/learningEngine';
import {
  FRIENDLY_SYNC_PENDING_HI,
  FRIENDLY_SYNC_SUCCESS_HI,
} from '../../lib/firebaseOptional';

export type SyncBadgeState = 'local-only' | 'unsynced' | 'syncing' | 'synced' | 'error';

interface LearningPreferencesSectionProps {
  preferences: CreativePreferencesState;
  individualMemory?: IndividualCreativeMemory | null;
  feedbackList: UserFeedbackItem[];
  isSignedIn: boolean;
  syncState: SyncBadgeState;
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
  individualMemory,
  feedbackList,
  isSignedIn,
  syncState,
  onUpdatePreferences,
  onDeleteEntry,
  onResetMemory,
  onDeleteFeedback,
  onSyncCloud,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [statusNotice, setStatusNotice] = useState<{ kind: 'success' | 'pending'; text: string } | null>(
    null
  );

  const personalTopTemplates = individualMemory
    ? getTopTemplateRanking(individualMemory.templatePerformance).slice(0, 3)
    : [];
  const personalAvoidEffects = individualMemory
    ? getCommonlyRejectedEffects(individualMemory.effectPerformance).slice(0, 3)
    : [];

  const handleCloudSync = async () => {
    if (!isSignedIn) {
      setStatusNotice({
        kind: 'pending',
        text: FRIENDLY_SYNC_PENDING_HI,
      });
      return;
    }
    setSyncing(true);
    setStatusNotice(null);
    try {
      await onSyncCloud();
      setStatusNotice({
        kind: 'success',
        text: FRIENDLY_SYNC_SUCCESS_HI,
      });
    } catch {
      setStatusNotice({
        kind: 'pending',
        text: FRIENDLY_SYNC_PENDING_HI,
      });
    } finally {
      setSyncing(false);
    }
  };

  const syncStatus = (() => {
    if (!isSignedIn) {
      return {
        message: 'आपकी पसंद अभी इस डिवाइस में सुरक्षित है।',
        subLabel: 'Local Device',
        cls: 'bg-[#1a1a20] border-white/12 text-zinc-300',
        icon: <CloudOff className="w-4 h-4 text-zinc-400 shrink-0" />,
      };
    }
    if (syncState === 'syncing' || syncing) {
      return {
        message: 'आपकी पसंद Cloud पर Sync हो रही है...',
        subLabel: 'Syncing...',
        cls: 'bg-amber-500/12 border-amber-400/35 text-amber-200',
        icon: <Loader2 className="w-4 h-4 animate-spin text-amber-400 shrink-0" />,
      };
    }
    if (syncState === 'synced') {
      return {
        message: FRIENDLY_SYNC_SUCCESS_HI,
        subLabel: 'Synced',
        cls: 'bg-emerald-500/12 border-emerald-400/35 text-emerald-200',
        icon: <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />,
      };
    }
    return {
      message: FRIENDLY_SYNC_PENDING_HI,
      subLabel: 'Saved Locally',
      cls: 'bg-amber-500/10 border-amber-400/30 text-amber-200',
      icon: <CloudUpload className="w-4 h-4 text-amber-400 shrink-0" />,
    };
  })();

  return (
    <div className="space-y-5 min-w-0">
      {/* Header */}
      <div className="pb-4 border-b border-white/10 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            My Learning Preferences{' '}
            <span className="text-amber-300/80 text-base font-normal">· मेरी पसंद मेमोरी</span>
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            यहाँ आपकी पसंदीदा शायरी फॉन्ट, एनीमेशन, म्यूज़िक वॉल्यूम और सेव किए गए क्रिएटिव रूल्स सुरक्षित रहते हैं।
          </p>
        </div>

        <button
          type="button"
          disabled={syncing || !isSignedIn}
          onClick={handleCloudSync}
          className="min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-105 text-xs font-bold text-zinc-950 cursor-pointer disabled:opacity-50 shrink-0"
        >
          {syncing ? <Loader2 className="w-4 h-4 animate-spin" /> : <CloudUpload className="w-4 h-4" />}
          <span>{syncing ? 'Syncing...' : 'Sync to Account'}</span>
        </button>
      </div>

      {/* Simple User-Friendly Cloud Synchronization Status */}
      <div
        role="status"
        className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${syncStatus.cls}`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {syncStatus.icon}
          <span className="font-medium leading-relaxed">
            {statusNotice ? statusNotice.text : syncStatus.message}
          </span>
        </div>
        <span className="text-[11px] font-medium opacity-80 shrink-0">{syncStatus.subLabel}</span>
      </div>

      {/* Simple Hindi Memory Enabled / Memory Paused Control */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#141418] border border-white/10 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-sm font-semibold text-white">Apply Saved Creative Defaults</div>
          <p className="text-xs text-amber-200/90 font-medium">
            {preferences.learningEnabled
              ? 'आपकी Creative Memory चालू है।'
              : 'आपकी Creative Memory अभी रुकी हुई है।'}
          </p>
          <p className="text-xs text-zinc-400">
            {preferences.learningEnabled
              ? 'नई रील्स बनाते समय आपकी पसंद के फॉन्ट, रंग और स्टाइल अपने-आप लागू होंगे।'
              : 'आपकी सेव सेटिंग्स सुरक्षित हैं, लेकिन नई रील्स अभी सामान्य प्रीसेट से बनेंगी।'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            const nextState = !preferences.learningEnabled;
            onUpdatePreferences((prev) => ({ ...prev, learningEnabled: nextState }));
            setStatusNotice(null);
          }}
          className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold border cursor-pointer transition-colors shrink-0 ${
            preferences.learningEnabled
              ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
              : 'bg-amber-500/15 border-amber-400/35 text-amber-200'
          }`}
        >
          {preferences.learningEnabled ? 'Memory Active (Pause)' : 'Memory Paused (Enable)'}
        </button>
      </div>

      {/* Personal Learned Creative Summary (No Internal Versions or UIDs) */}
      {individualMemory && (
        <div className="p-4 sm:p-5 rounded-2xl bg-[#141418] border border-amber-400/20 space-y-3">
          <div>
            <h2 className="text-sm font-semibold text-amber-300">
              Your Personal Learned Creative Memory
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              {individualMemory.totalEvents} creative sessions · {individualMemory.creativeRules.length} learned mood styles
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-[#0c0c0f] border border-white/8 space-y-1">
              <div className="text-[11px] font-semibold text-zinc-300">Top Personal Templates</div>
              {personalTopTemplates.length === 0 ? (
                <p className="text-[11px] text-zinc-500">Create &amp; save reels to learn favorites.</p>
              ) : (
                personalTopTemplates.map((t) => (
                  <div key={t.templateId} className="text-[11px] text-zinc-200 flex justify-between gap-2">
                    <span className="truncate">{t.name}</span>
                    <span className="text-amber-300 font-mono-num shrink-0">{Math.round(t.confidence * 100)}%</span>
                  </div>
                ))
              )}
            </div>

            <div className="p-3 rounded-xl bg-[#0c0c0f] border border-white/8 space-y-1">
              <div className="text-[11px] font-semibold text-zinc-300">Learned Mood Rules</div>
              {individualMemory.creativeRules.length === 0 ? (
                <p className="text-[11px] text-zinc-500">Need 2+ consistent sessions per mood.</p>
              ) : (
                individualMemory.creativeRules.slice(0, 3).map((r) => {
                  const tplName =
                    REEL_TEMPLATES.find((t) => t.id === r.recommendedTemplateId)?.name ||
                    r.recommendedTemplateId;
                  return (
                    <div key={r.id} className="text-[11px] text-zinc-200 capitalize truncate">
                      {r.emotion} → <span className="text-amber-300">{tplName}</span> ({Math.round(r.confidence * 100)}%)
                    </div>
                  );
                })
              )}
            </div>

            <div className="p-3 rounded-xl bg-[#0c0c0f] border border-white/8 space-y-1">
              <div className="text-[11px] font-semibold text-zinc-300">Voice &amp; Avoided Effects</div>
              <p className="text-[11px] text-zinc-400">
                {individualMemory.voiceTimingLessons.sampleCount > 0
                  ? `Voice offset ${individualMemory.voiceTimingLessons.avgStartOffsetSec}s · ${individualMemory.voiceTimingLessons.preferredMusicVolumeWithVoice}% ducked music`
                  : 'Upload voice narration to learn timing defaults.'}
              </p>
              {personalAvoidEffects.length > 0 && (
                <p className="text-[10px] text-orange-300">
                  Skipping removed: {personalAvoidEffects.map((e) => e.label).join(', ')}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Saved Default Settings */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#141418] border border-white/10 space-y-4">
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
              className="w-full min-h-[40px] px-3 rounded-lg bg-[#0c0c0f] border border-white/12 focus:border-amber-400 focus:outline-none text-zinc-100"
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
              className="w-full min-h-[40px] px-3 rounded-lg bg-[#0c0c0f] border border-white/12 focus:border-amber-400 focus:outline-none text-zinc-100"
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
              className="w-full min-h-[40px] px-3 rounded-lg bg-[#0c0c0f] border border-white/12 focus:border-amber-400 focus:outline-none text-zinc-100"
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
              className="w-full min-h-[40px] px-3 rounded-lg bg-[#0c0c0f] border border-white/12 focus:border-amber-400 focus:outline-none text-zinc-100 font-mono-num"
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
              className="w-full min-h-[40px] px-3 rounded-lg bg-[#0c0c0f] border border-white/12 focus:border-amber-400 focus:outline-none text-zinc-100"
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
                className="h-9 w-11 rounded bg-transparent border border-white/15 cursor-pointer"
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
                className="h-9 w-11 rounded bg-transparent border border-white/15 cursor-pointer"
              />
              <input
                type="color"
                aria-label="Preferred glow color"
                value={preferences.preferredGlowColor}
                onChange={(e) =>
                  onUpdatePreferences((prev) => ({ ...prev, preferredGlowColor: e.target.value }))
                }
                className="h-9 w-11 rounded bg-transparent border border-white/15 cursor-pointer"
              />
            </div>
          </div>

          <label className="space-y-1.5">
            <div className="flex justify-between text-zinc-400">
              <span>Font Size</span>
              <span className="font-mono-num text-amber-300">{preferences.preferredFontSize}px</span>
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
              className="w-full accent-amber-400"
            />
          </label>

          <label className="space-y-1.5">
            <div className="flex justify-between text-zinc-400">
              <span>Music Volume</span>
              <span className="font-mono-num text-orange-300">{preferences.preferredMusicVolume}%</span>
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
              className="w-full accent-orange-500"
            />
          </label>

          <label className="space-y-1.5">
            <div className="flex justify-between text-zinc-400">
              <span>Effect Intensity</span>
              <span className="font-mono-num text-amber-300">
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
            className="accent-amber-400"
          />
          <span>Include mood emojis on generated Shayari lines</span>
        </label>
      </div>

      {/* Approved Memory Rules */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#141418] border border-white/10 space-y-3">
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
                  try {
                    await onResetMemory();
                    setConfirmReset(false);
                    setStatusNotice({
                      kind: 'success',
                      text: isSignedIn
                        ? FRIENDLY_SYNC_SUCCESS_HI
                        : 'आपकी पसंद अभी इस डिवाइस में रीसेट हो गई है।',
                    });
                  } catch {
                    setConfirmReset(false);
                    setStatusNotice({
                      kind: 'pending',
                      text: FRIENDLY_SYNC_PENDING_HI,
                    });
                  }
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
            No approved memory rules yet. Chat with Creative Companion and save any suggested style to store it here.
          </p>
        ) : (
          <div className="space-y-2">
            {preferences.savedEntries.map((entry) => (
              <div
                key={entry.id}
                className="p-3 rounded-xl bg-[#0c0c0f] border border-white/8 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-medium text-zinc-100">{entry.label}</div>
                  <div className="text-zinc-400 mt-0.5 break-words">
                    Value: <span className="text-amber-300 font-mono-num">{String(entry.value)}</span>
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
      <div className="p-4 sm:p-5 rounded-2xl bg-[#141418] border border-white/10 space-y-3">
        <h2 className="text-sm font-semibold text-white">
          Feedback History ({feedbackList.length})
        </h2>
        {feedbackList.length === 0 ? (
          <p className="text-xs text-zinc-400">
            No feedback saved yet. Rate any reel inside Creative Companion to keep track of what works best.
          </p>
        ) : (
          <div className="space-y-2">
            {feedbackList.map((fb) => (
              <div
                key={fb.id}
                className="p-3 rounded-xl bg-[#0c0c0f] border border-white/8 flex items-start justify-between gap-3 text-xs"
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
                  onClick={async () => {
                    try {
                      await onDeleteFeedback(fb.id);
                    } catch {
                      setStatusNotice({
                        kind: 'pending',
                        text: FRIENDLY_SYNC_PENDING_HI,
                      });
                    }
                  }}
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
