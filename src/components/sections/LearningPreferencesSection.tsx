import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CloudOff,
  CloudUpload,
  Download,
  Loader2,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  CreativePreferenceEntry,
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

export type SyncBadgeState = 'local-only' | 'unsynced' | 'syncing' | 'synced' | 'error';

interface LearningPreferencesSectionProps {
  preferences: CreativePreferencesState;
  individualMemory?: IndividualCreativeMemory | null;
  feedbackList: UserFeedbackItem[];
  signedInEmail: string | null;
  syncState: SyncBadgeState;
  lastSyncedAt: string | null;
  syncError: string;
  onUpdatePreferences: (updater: (prev: CreativePreferencesState) => CreativePreferencesState) => void;
  onDeleteEntry: (entryId: string) => void;
  onResetMemory: () => Promise<void>;
  onDeleteFeedback: (feedbackId: string) => Promise<void>;
  onSyncCloud: () => Promise<void>;
  onImportPreferences: (
    nextPrefs: CreativePreferencesState,
    nextFeedback: UserFeedbackItem[]
  ) => Promise<void>;
}

const TRANSITION_OPTIONS: SlideTransition[] = [
  'crossfade',
  'slide-up',
  'zoom-dissolve',
  'soft-flash',
];

const ALLOWED_FONTS = new Set(HINDI_FONT_OPTIONS.map((f) => f.id));
const ALLOWED_ANIMATIONS = new Set(TEXT_ANIMATION_OPTIONS.map((a) => a.id));
const ALLOWED_TRANSITIONS = new Set<SlideTransition>(TRANSITION_OPTIONS);
const ALLOWED_DURATIONS = new Set<VideoDuration>([15, 30, 45, 60]);
const ALLOWED_ALIGNS = new Set<TextAlignment>(['center', 'left', 'right']);
const COLOR_HEX_RE = /^#[0-9a-fA-F]{6}$/;

function validateImportedPayload(
  raw: unknown,
  currentPrefs: CreativePreferencesState
): {
  prefs: CreativePreferencesState;
  feedback: UserFeedbackItem[];
  summary: string;
} {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Invalid JSON structure: expected an object exported by ReelSuno.');
  }
  const obj = raw as Record<string, unknown>;
  const rawPrefs =
    obj.preferences && typeof obj.preferences === 'object' && !Array.isArray(obj.preferences)
      ? (obj.preferences as Record<string, unknown>)
      : null;

  if (!rawPrefs) {
    throw new Error('Missing "preferences" section. Choose a valid ReelSuno preferences JSON file.');
  }

  // Reject files containing secret/API key fields
  const forbiddenKeys = ['apiKey', 'api_key', 'geminiApiKey', 'openaiApiKey', 'token', 'password', 'secret'];
  for (const fk of forbiddenKeys) {
    if (fk in obj || fk in rawPrefs) {
      throw new Error(`Rejected JSON file: unexpected secret field "${fk}".`);
    }
  }

  const nextFont =
    typeof rawPrefs.preferredFont === 'string' && ALLOWED_FONTS.has(rawPrefs.preferredFont as HindiSubtitleFont)
      ? (rawPrefs.preferredFont as HindiSubtitleFont)
      : currentPrefs.preferredFont;
  const nextAnimation =
    typeof rawPrefs.preferredAnimation === 'string' &&
    ALLOWED_ANIMATIONS.has(rawPrefs.preferredAnimation as TextAnimationStyle)
      ? (rawPrefs.preferredAnimation as TextAnimationStyle)
      : currentPrefs.preferredAnimation;
  const nextTransition =
    typeof rawPrefs.preferredTransition === 'string' &&
    ALLOWED_TRANSITIONS.has(rawPrefs.preferredTransition as SlideTransition)
      ? (rawPrefs.preferredTransition as SlideTransition)
      : currentPrefs.preferredTransition;
  const nextDuration =
    typeof rawPrefs.preferredDuration === 'number' &&
    ALLOWED_DURATIONS.has(rawPrefs.preferredDuration as VideoDuration)
      ? (rawPrefs.preferredDuration as VideoDuration)
      : currentPrefs.preferredDuration;
  const nextAlign =
    typeof rawPrefs.preferredTextAlign === 'string' &&
    ALLOWED_ALIGNS.has(rawPrefs.preferredTextAlign as TextAlignment)
      ? (rawPrefs.preferredTextAlign as TextAlignment)
      : currentPrefs.preferredTextAlign;

  const clamp = (val: unknown, min: number, max: number, fallback: number): number =>
    typeof val === 'number' && Number.isFinite(val) ? Math.max(min, Math.min(max, val)) : fallback;

  const nextEntries: CreativePreferenceEntry[] = [];
  if (Array.isArray(rawPrefs.savedEntries)) {
    for (const item of rawPrefs.savedEntries.slice(0, 80)) {
      if (!item || typeof item !== 'object') continue;
      const e = item as Record<string, unknown>;
      if (typeof e.label !== 'string' || typeof e.key !== 'string') continue;
      const val = e.value;
      if (typeof val !== 'string' && typeof val !== 'number' && typeof val !== 'boolean') continue;
      nextEntries.push({
        id: typeof e.id === 'string' && e.id ? e.id.slice(0, 80) : `imp-${Date.now()}-${nextEntries.length}`,
        key: e.key.slice(0, 60),
        label: e.label.slice(0, 140),
        value: typeof val === 'string' ? val.slice(0, 120) : val,
        category:
          e.category === 'font' ||
          e.category === 'color' ||
          e.category === 'audio' ||
          e.category === 'animation' ||
          e.category === 'effect' ||
          e.category === 'duration'
            ? e.category
            : 'general',
        ...(typeof e.sourceCommand === 'string' ? { sourceCommand: e.sourceCommand.slice(0, 200) } : {}),
        approvedAt: typeof e.approvedAt === 'string' ? e.approvedAt.slice(0, 64) : new Date().toISOString(),
      });
    }
  }

  const nextFeedback: UserFeedbackItem[] = [];
  if (Array.isArray(obj.feedback)) {
    for (const item of obj.feedback.slice(0, 100)) {
      if (!item || typeof item !== 'object') continue;
      const f = item as Record<string, unknown>;
      const rating = f.rating === 'love' || f.rating === 'adjust' ? f.rating : f.rating === 'good' ? 'good' : null;
      if (!rating) continue;
      nextFeedback.push({
        id: typeof f.id === 'string' && f.id ? f.id.slice(0, 100) : `fb-imp-${Date.now()}-${nextFeedback.length}`,
        ...(typeof f.projectId === 'string' ? { projectId: f.projectId.slice(0, 120) } : {}),
        ...(typeof f.projectTitle === 'string' ? { projectTitle: f.projectTitle.slice(0, 200) } : {}),
        rating,
        note: typeof f.note === 'string' ? f.note.slice(0, 600) : '',
        tags: Array.isArray(f.tags) ? f.tags.slice(0, 20).map((t) => String(t).slice(0, 40)) : [],
        createdAt: typeof f.createdAt === 'string' ? f.createdAt.slice(0, 64) : new Date().toISOString(),
      });
    }
  }

  const prefs: CreativePreferencesState = {
    id: 'default',
    learningEnabled:
      typeof rawPrefs.learningEnabled === 'boolean'
        ? rawPrefs.learningEnabled
        : currentPrefs.learningEnabled,
    preferredFont: nextFont,
    preferredFontSize: Math.round(clamp(rawPrefs.preferredFontSize, 24, 100, currentPrefs.preferredFontSize)),
    preferredTextAlign: nextAlign,
    preferredTextColor:
      typeof rawPrefs.preferredTextColor === 'string' && COLOR_HEX_RE.test(rawPrefs.preferredTextColor)
        ? rawPrefs.preferredTextColor
        : currentPrefs.preferredTextColor,
    preferredHighlightColor:
      typeof rawPrefs.preferredHighlightColor === 'string' && COLOR_HEX_RE.test(rawPrefs.preferredHighlightColor)
        ? rawPrefs.preferredHighlightColor
        : currentPrefs.preferredHighlightColor,
    preferredGlowColor:
      typeof rawPrefs.preferredGlowColor === 'string' && COLOR_HEX_RE.test(rawPrefs.preferredGlowColor)
        ? rawPrefs.preferredGlowColor
        : currentPrefs.preferredGlowColor,
    preferredAnimation: nextAnimation,
    preferredAnimationSpeed: clamp(rawPrefs.preferredAnimationSpeed, 0.5, 2.5, currentPrefs.preferredAnimationSpeed),
    preferredTransition: nextTransition,
    preferredMusicVolume: Math.round(clamp(rawPrefs.preferredMusicVolume, 0, 100, currentPrefs.preferredMusicVolume)),
    preferredVoiceVolume: Math.round(clamp(rawPrefs.preferredVoiceVolume, 0, 150, currentPrefs.preferredVoiceVolume)),
    preferredDuration: nextDuration,
    preferredUseEmojis:
      typeof rawPrefs.preferredUseEmojis === 'boolean'
        ? rawPrefs.preferredUseEmojis
        : currentPrefs.preferredUseEmojis,
    preferredEffectIntensity: Math.round(
      clamp(rawPrefs.preferredEffectIntensity, 0, 100, currentPrefs.preferredEffectIntensity)
    ),
    emotionEffects:
      rawPrefs.emotionEffects && typeof rawPrefs.emotionEffects === 'object' && !Array.isArray(rawPrefs.emotionEffects)
        ? (rawPrefs.emotionEffects as CreativePreferencesState['emotionEffects'])
        : currentPrefs.emotionEffects,
    savedEntries: nextEntries,
    updatedAt: new Date().toISOString(),
  };

  const summary = `Font: ${prefs.preferredFont} (${prefs.preferredFontSize}px), Animation: ${prefs.preferredAnimation}, Music: ${prefs.preferredMusicVolume}%, Rules: ${nextEntries.length}, Feedback: ${nextFeedback.length}, Learning: ${prefs.learningEnabled ? 'Active' : 'Paused'}.`;
  return { prefs, feedback: nextFeedback, summary };
}

export const LearningPreferencesSection: React.FC<LearningPreferencesSectionProps> = ({
  preferences,
  individualMemory,
  feedbackList,
  signedInEmail,
  syncState,
  lastSyncedAt,
  syncError,
  onUpdatePreferences,
  onDeleteEntry,
  onResetMemory,
  onDeleteFeedback,
  onSyncCloud,
  onImportPreferences,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [banner, setBanner] = useState<{ kind: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [pendingImport, setPendingImport] = useState<{
    fileName: string;
    prefs: CreativePreferencesState;
    feedback: UserFeedbackItem[];
    summary: string;
  } | null>(null);

  const personalTopTemplates = individualMemory
    ? getTopTemplateRanking(individualMemory.templatePerformance).slice(0, 3)
    : [];
  const personalAvoidEffects = individualMemory
    ? getCommonlyRejectedEffects(individualMemory.effectPerformance).slice(0, 3)
    : [];

  const handleExportJson = () => {
    const payload = {
      schemaVersion: 1,
      app: 'ReelSuno',
      exportedAt: new Date().toISOString(),
      accountScope: signedInEmail || 'guest-local',
      preferences,
      feedback: feedbackList,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reelsuno-creative-preferences-${signedInEmail ? signedInEmail.split('@')[0] : 'guest'}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setBanner({
      kind: 'success',
      text: 'Exported your current preferences, approved rules, and feedback as JSON.',
    });
  };

  const handleImportFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBanner(null);

    if (file.size > 1024 * 1024) {
      setBanner({ kind: 'error', text: 'Import rejected: file exceeds 1 MB limit.' });
      return;
    }

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const validated = validateImportedPayload(parsed, preferences);
      setPendingImport({
        fileName: file.name,
        ...validated,
      });
    } catch (err) {
      setPendingImport(null);
      setBanner({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Could not parse imported JSON file.',
      });
    }
  };

  const handleConfirmImport = async () => {
    if (!pendingImport) return;
    setBanner(null);
    setSyncing(true);
    try {
      await onImportPreferences(pendingImport.prefs, pendingImport.feedback);
      setPendingImport(null);
      setBanner({
        kind: 'success',
        text: signedInEmail
          ? 'Imported preferences locally. Click "Sync to Account" if not yet synced to Firestore.'
          : 'Imported preferences and feedback into your local guest workspace.',
      });
    } catch (err) {
      setBanner({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Failed to apply imported JSON.',
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleCloudSync = async () => {
    if (!signedInEmail) {
      setBanner({ kind: 'error', text: 'Sign in with your ReelSuno account first to sync to Firestore.' });
      return;
    }
    setSyncing(true);
    setBanner(null);
    try {
      await onSyncCloud();
      setBanner({
        kind: 'success',
        text: 'Confirmed: your creative preferences, approved rules, and feedback are synced to your reelsuno-e37d8 account.',
      });
    } catch (err) {
      setBanner({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Firestore sync failed. Your local changes are still safe in this browser.',
      });
    } finally {
      setSyncing(false);
    }
  };

  const activeErrorText = syncError && !banner ? syncError : banner?.kind === 'error' ? banner.text : '';
  const activeSuccessText = banner?.kind === 'success' ? banner.text : '';
  const activeInfoText = banner?.kind === 'info' ? banner.text : '';

  const syncPill = (() => {
    if (!signedInEmail) {
      return {
        label: 'Local Browser Only',
        cls: 'bg-zinc-900 border-zinc-700 text-zinc-300',
        icon: <CloudOff className="w-3.5 h-3.5" />,
      };
    }
    if (syncState === 'syncing' || syncing) {
      return {
        label: 'Syncing...',
        cls: 'bg-violet-500/15 border-violet-400/35 text-violet-200',
        icon: <Loader2 className="w-3.5 h-3.5 animate-spin" />,
      };
    }
    if (syncState === 'error') {
      return {
        label: 'Cloud Sync Error',
        cls: 'bg-rose-500/15 border-rose-400/35 text-rose-200',
        icon: <AlertCircle className="w-3.5 h-3.5" />,
      };
    }
    if (syncState === 'synced') {
      return {
        label: lastSyncedAt
          ? `Synced · ${new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
          : 'Synced to Account',
        cls: 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200',
        icon: <CheckCircle2 className="w-3.5 h-3.5" />,
      };
    }
    return {
      label: 'Unsynced Local Changes',
      cls: 'bg-amber-500/15 border-amber-400/35 text-amber-200',
      icon: <CloudUpload className="w-3.5 h-3.5" />,
    };
  })();

  return (
    <div className="space-y-5 min-w-0">
      <div className="pb-4 border-b border-violet-300/12 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-white">
            My Learning Preferences{' '}
            <span className="text-zinc-500 text-base font-normal">· मेरी पसंद मेमोरी</span>
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            View, edit, export, import, and sync your approved style defaults and feedback. Stored
            per Firebase UID as deterministic user preferences — no external AI model training.
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border ${syncPill.cls}`}>
              {syncPill.icon}
              <span>{syncPill.label}</span>
            </span>
            {signedInEmail && (
              <span className="text-[11px] text-zinc-400 truncate max-w-[240px]">
                Account: <span className="text-zinc-200">{signedInEmail}</span>
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFileSelected}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/12 bg-[#16161b] hover:border-amber-400/40 text-xs text-zinc-200 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-amber-400" />
            <span>Import JSON</span>
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/12 bg-[#16161b] hover:border-amber-400/40 text-xs text-zinc-200 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-amber-400" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            disabled={syncing || !signedInEmail}
            onClick={handleCloudSync}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-105 text-xs font-bold text-zinc-950 cursor-pointer disabled:opacity-50"
          >
            {syncing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CloudUpload className="w-3.5 h-3.5" />}
            <span>{syncing ? 'Syncing...' : 'Sync to Account'}</span>
          </button>
        </div>
      </div>

      {/* Clear Error / Success / Info Feedback Banners */}
      {activeErrorText && (
        <div role="alert" className="p-3.5 rounded-xl bg-rose-950/45 border border-rose-500/40 text-xs text-rose-100 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div className="space-y-1 min-w-0">
            <div className="font-semibold text-rose-100">Firestore Sync Error</div>
            <p className="text-rose-200/95 break-words">{activeErrorText}</p>
            <p className="text-[11px] text-rose-300/80">
              Your edits are saved locally in this browser only until Firestore rules are deployed and Sync succeeds.
            </p>
          </div>
        </div>
      )}

      {activeSuccessText && (
        <div role="status" className="p-3.5 rounded-xl bg-emerald-950/35 border border-emerald-500/35 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{activeSuccessText}</span>
        </div>
      )}

      {activeInfoText && (
        <div role="status" className="p-3.5 rounded-xl bg-violet-950/40 border border-violet-400/30 text-xs text-violet-100">
          {activeInfoText}
        </div>
      )}

      {/* Import Confirmation Modal / Inline Card */}
      {pendingImport && (
        <div className="p-4 sm:p-5 rounded-2xl bg-[#1b1230] border border-amber-400/45 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-sm font-semibold text-amber-200">
                Confirm Import Overwrite ({pendingImport.fileName})
              </div>
              <p className="text-xs text-zinc-300 mt-1">{pendingImport.summary}</p>
              <p className="text-[11px] text-amber-300/85 mt-1">
                Confirming will replace your current saved defaults, approved memory rules, and feedback list.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={syncing}
              onClick={handleConfirmImport}
              className="min-h-[38px] px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              Confirm &amp; Overwrite
            </button>
            <button
              type="button"
              onClick={() => setPendingImport(null)}
              className="min-h-[38px] px-4 rounded-lg border border-zinc-600 text-zinc-200 hover:text-white text-xs cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Apply Saved Creative Defaults Toggle */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#141418] border border-white/10 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-sm font-semibold text-white">Apply Saved Creative Defaults</div>
          <p className="text-xs text-zinc-400 mt-0.5">
            {preferences.learningEnabled
              ? 'Active: new Shayari reels and scene plans automatically apply your saved defaults and learned creative patterns.'
              : 'Paused: your saved defaults below are preserved, but new reels will use emotion presets instead until you re-enable this.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            const nextState = !preferences.learningEnabled;
            onUpdatePreferences((prev) => ({ ...prev, learningEnabled: nextState }));
            setBanner({
              kind: 'info',
              text: nextState
                ? 'Creative defaults & adaptive memory enabled locally. Click "Sync to Account" to save to your Firebase account.'
                : 'Memory paused locally. Click "Sync to Account" to save this status to your Firebase account.',
            });
          }}
          className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
            preferences.learningEnabled
              ? 'bg-emerald-600/20 border-emerald-400/40 text-emerald-200'
              : 'bg-amber-600/15 border-amber-400/35 text-amber-200'
          }`}
        >
          {preferences.learningEnabled ? 'Memory Active (Click to Pause)' : 'Memory Paused (Click to Enable)'}
        </button>
      </div>

      {/* Automatic Personal Creative Memory Summary */}
      {individualMemory && (
        <div className="p-4 sm:p-5 rounded-2xl bg-[#141418] border border-amber-400/20 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-amber-300">
                Your Personal Learned Creative Memory
              </h2>
              <p className="text-xs text-zinc-400">
                Isolated strictly to your account ({individualMemory.totalEvents} recorded creative
                events · {individualMemory.creativeRules.length} learned rules).
              </p>
            </div>
            <span className="text-[10px] font-mono-num text-zinc-400">
              {individualMemory.assistantVersion}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-[#0c0c10] border border-white/8 space-y-1">
              <div className="text-[11px] font-semibold text-zinc-300">Top Personal Templates</div>
              {personalTopTemplates.length === 0 ? (
                <p className="text-[11px] text-zinc-500">Create &amp; save reels to learn favorites.</p>
              ) : (
                personalTopTemplates.map((t) => (
                  <div key={t.templateId} className="text-[11px] text-zinc-200 flex justify-between">
                    <span className="truncate">{t.name}</span>
                    <span className="text-amber-300 font-mono-num">{Math.round(t.confidence * 100)}%</span>
                  </div>
                ))
              )}
            </div>

            <div className="p-3 rounded-xl bg-[#0c0c10] border border-white/8 space-y-1">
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

            <div className="p-3 rounded-xl bg-[#0c0c10] border border-white/8 space-y-1">
              <div className="text-[11px] font-semibold text-zinc-300">Voice &amp; Avoided Effects</div>
              <p className="text-[11px] text-zinc-400">
                {individualMemory.voiceTimingLessons.sampleCount > 0
                  ? `Voice offset ${individualMemory.voiceTimingLessons.avgStartOffsetSec}s · ${individualMemory.voiceTimingLessons.preferredMusicVolumeWithVoice}% ducked music`
                  : 'Upload voice narration to learn timing defaults.'}
              </p>
              {personalAvoidEffects.length > 0 && (
                <p className="text-[10px] text-rose-300">
                  Skipping removed: {personalAvoidEffects.map((e) => e.label).join(', ')}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Editable Style Defaults */}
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
                  try {
                    await onResetMemory();
                    setConfirmReset(false);
                    setBanner({
                      kind: 'success',
                      text: signedInEmail
                        ? 'Reset creative preferences locally and synced reset to your account.'
                        : 'Reset creative preferences back to defaults locally.',
                    });
                  } catch (err) {
                    setConfirmReset(false);
                    setBanner({
                      kind: 'error',
                      text:
                        err instanceof Error
                          ? `Reset locally, but cloud sync failed: ${err.message}`
                          : 'Reset locally, but cloud sync failed.',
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
                  onClick={async () => {
                    try {
                      await onDeleteFeedback(fb.id);
                    } catch (err) {
                      setBanner({
                        kind: 'error',
                        text: err instanceof Error ? err.message : 'Failed to delete feedback.',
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
