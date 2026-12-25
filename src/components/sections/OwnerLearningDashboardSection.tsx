import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Brain,
  CheckCircle2,
  Clock,
  Download,
  Layers,
  Lightbulb,
  Lock,
  Music,
  RefreshCw,
  ShieldCheck,
  Sliders,
  Sparkles,
  ThumbsDown,
  TrendingUp,
  Upload,
} from 'lucide-react';
import type {
  CreativePreferencesState,
  GlobalCreativeIntelligence,
  UserFeedbackItem,
} from '../../types/reel';
import { EMOTION_PRESETS, REEL_TEMPLATES } from '../../lib/creativeDirector';
import {
  MIN_GLOBAL_CONFIDENCE,
  MIN_GLOBAL_SAMPLES,
  getCommonlyRejectedEffects,
  getTopMusicPreferences,
  getTopSuccessfulEffects,
  getTopTemplateRanking,
  isVerifiedOwnerAccount,
} from '../../lib/learningEngine';
import {
  buildPreferencesExportPayload,
  validateImportedPreferencesPayload,
} from '../../lib/preferencesPortability';

interface OwnerLearningDashboardSectionProps {
  ownerEmail: string | null;
  emailVerified: boolean;
  globalIntelligence: GlobalCreativeIntelligence;
  preferences: CreativePreferencesState;
  feedbackList: UserFeedbackItem[];
  syncState: 'local-only' | 'unsynced' | 'syncing' | 'synced' | 'error';
  lastSyncedAt: string | null;
  syncDiagnostics: string;
  onRefreshFromCloud: () => Promise<void>;
  onPublishOwnerSnapshot: () => Promise<void>;
  onImportPreferences: (
    nextPrefs: CreativePreferencesState,
    nextFeedback: UserFeedbackItem[]
  ) => Promise<void>;
  onSyncCloud: () => Promise<void>;
}

export const OwnerLearningDashboardSection: React.FC<OwnerLearningDashboardSectionProps> = ({
  ownerEmail,
  emailVerified,
  globalIntelligence,
  preferences,
  feedbackList,
  syncState,
  lastSyncedAt,
  syncDiagnostics,
  onRefreshFromCloud,
  onPublishOwnerSnapshot,
  onImportPreferences,
  onSyncCloud,
}) => {
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [advNotice, setAdvNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [pendingImport, setPendingImport] = useState<{
    fileName: string;
    prefs: CreativePreferencesState;
    feedback: UserFeedbackItem[];
    summary: string;
  } | null>(null);

  const authorized = isVerifiedOwnerAccount(ownerEmail, emailVerified);

  const topTemplates = useMemo(
    () => getTopTemplateRanking(globalIntelligence.templatePerformance).slice(0, 6),
    [globalIntelligence.templatePerformance]
  );

  const topEffects = useMemo(
    () => getTopSuccessfulEffects(globalIntelligence.effectPerformance).slice(0, 6),
    [globalIntelligence.effectPerformance]
  );

  const rejectedEffects = useMemo(
    () => getCommonlyRejectedEffects(globalIntelligence.effectPerformance).slice(0, 6),
    [globalIntelligence.effectPerformance]
  );

  const musicPrefs = useMemo(
    () => getTopMusicPreferences(globalIntelligence.musicPreferences).slice(0, 6),
    [globalIntelligence.musicPreferences]
  );

  const popularMoods = useMemo(
    () =>
      Object.entries(globalIntelligence.moodCounts)
        .filter(([, count]) => (count || 0) > 0)
        .sort((a, b) => (b[1] || 0) - (a[1] || 0))
        .slice(0, 6),
    [globalIntelligence.moodCounts]
  );

  const requestedImprovements = useMemo(
    () =>
      Object.entries(globalIntelligence.improvementRequestCounts)
        .filter(([, count]) => count > 0)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6),
    [globalIntelligence.improvementRequestCounts]
  );

  if (!authorized) {
    return (
      <div className="p-8 rounded-2xl bg-[#141418] border border-amber-400/25 text-center space-y-3">
        <Lock className="w-8 h-8 text-amber-400 mx-auto" />
        <h1 className="text-lg font-bold text-white">Owner Access Required</h1>
        <p className="text-xs text-zinc-400 max-w-md mx-auto leading-relaxed">
          The ReelSuno Owner Learning Dashboard is restricted strictly to the verified project
          owner account (<span className="text-amber-300">mahiwa.co@gmail.com</span>). No private
          user Shayari, media, or personal data is ever displayed here.
        </p>
      </div>
    );
  }

  const handleRefresh = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      await onRefreshFromCloud();
      setStatusMsg({
        ok: true,
        text: 'Refreshed aggregated non-PII global learning statistics from Firestore.',
      });
    } catch (err) {
      setStatusMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Could not refresh cloud learning intelligence.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handlePublishSnapshot = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      await onPublishOwnerSnapshot();
      setStatusMsg({
        ok: true,
        text: `Published verified owner snapshot (${globalIntelligence.assistantVersion}) to ownerDashboard/summary.`,
      });
    } catch (err) {
      setStatusMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Could not write owner dashboard summary.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 min-w-0">
      {/* Header */}
      <div className="pb-4 border-b border-white/10 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-300 mb-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Owner-Only Creative Intelligence · Aggregated Non-PII Data</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight flex items-center gap-2">
            <Brain className="w-5 h-5 text-amber-400 shrink-0" />
            <span>ReelSuno Learning Dashboard</span>
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            Real-time overview of what ReelSuno&apos;s AI Creative Director is learning across
            templates, effects, moods, music, and feedback — strictly without private Shayari or
            uploaded media.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={busy}
            onClick={handleRefresh}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 rounded-xl border border-white/12 bg-[#16161b] hover:border-amber-400/45 text-xs font-medium text-zinc-200 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-amber-400 ${busy ? 'animate-spin' : ''}`} />
            <span>Refresh Cloud Stats</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handlePublishSnapshot}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-105 text-xs font-bold text-zinc-950 cursor-pointer disabled:opacity-50"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Save Owner Snapshot</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          role="status"
          className={`p-3 rounded-xl border text-xs ${
            statusMsg.ok
              ? 'bg-emerald-950/35 border-emerald-500/35 text-emerald-200'
              : 'bg-rose-950/40 border-rose-500/40 text-rose-200'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {/* Top KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-[#141418] border border-white/10">
          <div className="text-[11px] text-zinc-400">Total Learning Events</div>
          <div className="text-2xl font-bold text-white font-mono-num mt-1">
            {globalIntelligence.totalEvents}
          </div>
          <div className="text-[10px] text-zinc-500 mt-0.5">
            Across {Math.max(1, globalIntelligence.contributorCount)} creator scope(s)
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#141418] border border-white/10">
          <div className="text-[11px] text-zinc-400">Active Global Rules</div>
          <div className="text-2xl font-bold text-amber-300 font-mono-num mt-1">
            {globalIntelligence.creativeRules.length}
          </div>
          <div className="text-[10px] text-zinc-500 mt-0.5">
            Gate: &ge;{MIN_GLOBAL_SAMPLES} samples · &ge;{Math.round(MIN_GLOBAL_CONFIDENCE * 100)}% conf
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#141418] border border-white/10">
          <div className="text-[11px] text-zinc-400">Detected Friction Points</div>
          <div className="text-2xl font-bold text-orange-300 font-mono-num mt-1">
            {globalIntelligence.detectedProblems.length}
          </div>
          <div className="text-[10px] text-zinc-500 mt-0.5">
            From manual removals &amp; tweaks
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#141418] border border-white/10">
          <div className="text-[11px] text-zinc-400">Current Rule Version</div>
          <div className="text-sm font-bold text-emerald-300 font-mono-num mt-2 truncate">
            {globalIntelligence.assistantVersion}
          </div>
          <div className="text-[10px] text-zinc-500 mt-1 truncate">
            Updated {new Date(globalIntelligence.updatedAt).toLocaleDateString()}
          </div>
        </div>
      </div>

      {/* SECTION A: MEASURED STATISTICS */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-amber-400" />
            <span>Measured Creative Statistics</span>
          </h2>
          <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 font-semibold">
            Measured Data
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Popular Templates */}
          <div className="p-4 rounded-2xl bg-[#141418] border border-white/10 space-y-3">
            <h3 className="text-xs font-semibold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" />
              <span>Most Popular Templates</span>
            </h3>
            {topTemplates.length === 0 ? (
              <p className="text-xs text-zinc-500">
                No template sessions recorded yet. Generate and save reels to populate metrics.
              </p>
            ) : (
              <div className="space-y-2">
                {topTemplates.map((tpl) => (
                  <div
                    key={tpl.templateId}
                    className="p-2.5 rounded-xl bg-[#0c0c10] border border-white/8 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-white truncate">{tpl.name}</div>
                      <div className="text-[10px] text-zinc-400 font-mono-num">
                        {tpl.uses} uses · {tpl.saves} saves · {tpl.downloads} exports · {tpl.loveCount} loves
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-bold text-amber-300 font-mono-num">
                        {Math.round(tpl.confidence * 100)}%
                      </div>
                      <div className="text-[10px] text-zinc-500">score {tpl.netScore}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Most Successful Effects */}
          <div className="p-4 rounded-2xl bg-[#141418] border border-white/10 space-y-3">
            <h3 className="text-xs font-semibold text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Most Successful Effects</span>
            </h3>
            {topEffects.length === 0 ? (
              <p className="text-xs text-zinc-500">No positive effect telemetry recorded yet.</p>
            ) : (
              <div className="space-y-2">
                {topEffects.map((eff) => (
                  <div
                    key={eff.effectKey}
                    className="p-2.5 rounded-xl bg-[#0c0c10] border border-white/8 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-white capitalize truncate">{eff.label}</div>
                      <div className="text-[10px] text-zinc-400 font-mono-num">
                        {eff.appliedCount} applied · {eff.keptCount} kept · {eff.manualAddCount} added manually
                      </div>
                    </div>
                    <span className="text-xs font-bold text-emerald-300 font-mono-num shrink-0">
                      +{eff.netScore} ({Math.round(eff.confidence * 100)}%)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Commonly Rejected Effects */}
          <div className="p-4 rounded-2xl bg-[#141418] border border-white/10 space-y-3">
            <h3 className="text-xs font-semibold text-rose-300 uppercase tracking-wider flex items-center gap-1.5">
              <ThumbsDown className="w-3.5 h-3.5" />
              <span>Commonly Rejected / Removed Effects</span>
            </h3>
            {rejectedEffects.length === 0 ? (
              <p className="text-xs text-zinc-500">
                No effects are being repeatedly removed by creators right now.
              </p>
            ) : (
              <div className="space-y-2">
                {rejectedEffects.map((eff) => (
                  <div
                    key={eff.effectKey}
                    className="p-2.5 rounded-xl bg-[#0c0c10] border border-rose-500/20 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-rose-100 capitalize truncate">{eff.label}</div>
                      <div className="text-[10px] text-zinc-400 font-mono-num">
                        {eff.manualRemoveCount} manual removals · {eff.adjustCount} tweak ratings
                      </div>
                    </div>
                    <span className="text-xs font-bold text-rose-300 font-mono-num shrink-0">
                      score {eff.netScore}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Popular Moods + Music Preferences */}
          <div className="p-4 rounded-2xl bg-[#141418] border border-white/10 space-y-4">
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Popular Shayari Moods</span>
              </h3>
              {popularMoods.length === 0 ? (
                <p className="text-xs text-zinc-500">No mood distribution collected yet.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {popularMoods.map(([mood, count]) => {
                    const preset = EMOTION_PRESETS[mood as keyof typeof EMOTION_PRESETS];
                    return (
                      <span
                        key={mood}
                        className="px-2.5 py-1 rounded-lg bg-[#0c0c10] border border-white/10 text-xs text-zinc-200 font-mono-num"
                      >
                        {preset?.emoji || '✨'} {preset?.label || mood}: <strong>{count}</strong>
                      </span>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-2 pt-3 border-t border-white/8">
              <h3 className="text-xs font-semibold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                <Music className="w-3.5 h-3.5" />
                <span>Music Category Preferences</span>
              </h3>
              {musicPrefs.length === 0 ? (
                <p className="text-xs text-zinc-500">No music telemetry recorded yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {musicPrefs.map((m) => (
                    <div
                      key={m.category}
                      className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-[#0c0c10] border border-white/8"
                    >
                      <span className="text-zinc-200 font-medium">{m.category}</span>
                      <span className="text-[11px] text-zinc-400 font-mono-num">
                        {m.uses} uses · {m.keeps} kept · {Math.round(m.confidence * 100)}% conf
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION B: AI-GENERATED SUGGESTIONS & LEARNED RULES */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
            <Lightbulb className="w-4 h-4 text-orange-400" />
            <span>AI-Generated Insights, Problems &amp; Promoted Rules</span>
          </h2>
          <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-amber-300 font-semibold">
            AI Analysis (Confidence-Gated)
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Common Creative Problems & Requested Improvements */}
          <div className="p-4 rounded-2xl bg-[#141418] border border-amber-400/20 space-y-3">
            <h3 className="text-xs font-semibold text-orange-300 uppercase tracking-wider flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Detected Problems &amp; Most Requested Improvements</span>
            </h3>
            {globalIntelligence.detectedProblems.length === 0 && requestedImprovements.length === 0 ? (
              <p className="text-xs text-zinc-500">
                No recurring creative friction detected yet. Repeated rejections or tweak requests
                will appear here automatically.
              </p>
            ) : (
              <div className="space-y-2">
                {globalIntelligence.detectedProblems.map((prob) => (
                  <div
                    key={prob.id}
                    className="p-3 rounded-xl bg-[#0c0c10] border border-orange-500/25 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-orange-200">{prob.title}</span>
                      <span className="text-[10px] font-mono-num text-zinc-400">
                        {prob.evidenceCount} signals · {Math.round(prob.confidence * 100)}%
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400">{prob.recommendation}</p>
                  </div>
                ))}

                {requestedImprovements.length > 0 && (
                  <div className="pt-2 border-t border-white/8 space-y-1.5">
                    <div className="text-[10px] uppercase tracking-wider text-zinc-400">
                      Most Requested Improvements
                    </div>
                    {requestedImprovements.map(([label, count]) => (
                      <div
                        key={label}
                        className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-[#0c0c10]"
                      >
                        <span className="text-zinc-200 truncate">{label}</span>
                        <span className="text-amber-300 font-mono-num shrink-0">{count}×</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Suggested New Templates/Effects + Promoted Global Rules */}
          <div className="p-4 rounded-2xl bg-[#141418] border border-amber-400/20 space-y-3">
            <h3 className="text-xs font-semibold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Suggested Templates/Effects &amp; Active Global Rules</span>
            </h3>

            {globalIntelligence.suggestedAdditions.length === 0 &&
            globalIntelligence.creativeRules.length === 0 ? (
              <p className="text-xs text-zinc-500">
                Global rules promote only after reaching &ge;{MIN_GLOBAL_SAMPLES} sessions with
                &ge;{Math.round(MIN_GLOBAL_CONFIDENCE * 100)}% confidence so one user&apos;s outlier
                preference never shifts global defaults.
              </p>
            ) : (
              <div className="space-y-2.5">
                {globalIntelligence.suggestedAdditions.map((sug) => (
                  <div
                    key={sug.id}
                    className="p-3 rounded-xl bg-[#0c0c10] border border-amber-400/20 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-amber-200">{sug.title}</span>
                      <span className="text-[10px] font-mono-num text-emerald-300">
                        {Math.round(sug.confidence * 100)}% conf · {sug.supportCount} sessions
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400">{sug.rationale}</p>
                  </div>
                ))}

                {globalIntelligence.creativeRules.map((rule) => {
                  const tplName =
                    REEL_TEMPLATES.find((t) => t.id === rule.recommendedTemplateId)?.name ||
                    rule.recommendedTemplateId;
                  return (
                    <div
                      key={rule.id}
                      className="p-2.5 rounded-xl bg-[#0c0c10] border border-emerald-500/25 text-xs space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-white capitalize">
                          Rule: {rule.emotion} → {tplName}
                        </span>
                        <span className="text-[10px] font-mono-num text-emerald-300">
                          {Math.round(rule.confidence * 100)}% · {rule.sampleCount} samples
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400">{rule.reason}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* SECTION C: RECENT LEARNING UPDATES */}
      <section className="p-4 rounded-2xl bg-[#141418] border border-white/10 space-y-3">
        <h2 className="text-sm font-semibold text-white flex items-center gap-2">
          <Clock className="w-4 h-4 text-amber-400" />
          <span>Recent Learning Updates ({globalIntelligence.learningHistory.length})</span>
        </h2>

        {globalIntelligence.learningHistory.length === 0 ? (
          <p className="text-xs text-zinc-500">
            Rule promotion and confidence-update logs will appear here as ReelSuno evaluates more
            creative sessions.
          </p>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {globalIntelligence.learningHistory.map((entry) => (
              <div
                key={entry.id}
                className="p-3 rounded-xl bg-[#0c0c10] border border-white/8 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="text-zinc-100 font-medium">{entry.summary}</div>
                  <div className="text-[10px] text-zinc-500">
                    Source: {entry.source} · Version: {entry.ruleVersion}
                  </div>
                </div>
                <span className="text-[10px] text-zinc-400 font-mono-num shrink-0">
                  {new Date(entry.timestamp).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* SECTION D: ADVANCED SETTINGS (OWNER ONLY — JSON PORTABILITY & SYNC DIAGNOSTICS) */}
      <section className="p-4 sm:p-5 rounded-2xl bg-[#141418] border border-amber-400/25 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-amber-300 flex items-center gap-2">
              <Sliders className="w-4 h-4" />
              <span>Advanced Settings (Authorized Owner Only)</span>
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Import/Export creative preference JSON backups and inspect Firestore sync diagnostics.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                setAdvNotice(null);
                if (file.size > 1024 * 1024) {
                  setAdvNotice({ ok: false, text: 'Import rejected: file exceeds 1 MB limit.' });
                  return;
                }
                try {
                  const text = await file.text();
                  const parsed = JSON.parse(text) as unknown;
                  const validated = validateImportedPreferencesPayload(parsed, preferences);
                  setPendingImport({ fileName: file.name, ...validated });
                } catch (err) {
                  setPendingImport(null);
                  setAdvNotice({
                    ok: false,
                    text: err instanceof Error ? err.message : 'Could not parse imported JSON file.',
                  });
                }
              }}
              className="hidden"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/12 bg-[#0c0c0f] hover:border-amber-400/40 text-xs text-zinc-200 cursor-pointer disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5 text-amber-400" />
              <span>Import JSON</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const jsonStr = buildPreferencesExportPayload(preferences, feedbackList);
                const blob = new Blob([jsonStr], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `reelsuno-preferences-${new Date().toISOString().slice(0, 10)}.json`;
                document.body.appendChild(a);
                a.click();
                a.remove();
                URL.revokeObjectURL(url);
                setAdvNotice({ ok: true, text: 'Exported creative preferences and feedback JSON.' });
              }}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/12 bg-[#0c0c0f] hover:border-amber-400/40 text-xs text-zinc-200 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-amber-400" />
              <span>Export JSON</span>
            </button>
          </div>
        </div>

        {advNotice && (
          <div
            role="status"
            className={`p-3 rounded-xl border text-xs ${
              advNotice.ok
                ? 'bg-emerald-950/35 border-emerald-500/35 text-emerald-200'
                : 'bg-rose-950/40 border-rose-500/40 text-rose-200'
            }`}
          >
            {advNotice.text}
          </div>
        )}

        {pendingImport && (
          <div className="p-4 rounded-xl bg-[#0c0c0f] border border-amber-400/45 space-y-3 text-xs">
            <div>
              <div className="font-semibold text-amber-200">
                Confirm Import Overwrite ({pendingImport.fileName})
              </div>
              <p className="text-zinc-300 mt-1">{pendingImport.summary}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setAdvNotice(null);
                  try {
                    await onImportPreferences(pendingImport.prefs, pendingImport.feedback);
                    await onSyncCloud();
                    setPendingImport(null);
                    setAdvNotice({ ok: true, text: 'Imported JSON preferences and synced to Firestore.' });
                  } catch (err) {
                    setAdvNotice({
                      ok: false,
                      text:
                        err instanceof Error
                          ? `Imported locally; cloud sync pending (${err.message}).`
                          : 'Imported locally; cloud sync pending.',
                    });
                  } finally {
                    setBusy(false);
                  }
                }}
                className="min-h-[36px] px-3.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold cursor-pointer disabled:opacity-50"
              >
                Confirm &amp; Sync
              </button>
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="min-h-[36px] px-3.5 rounded-lg border border-white/15 text-zinc-300 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        <div className="p-3 rounded-xl bg-[#0c0c0f] border border-white/10 text-[11px] text-zinc-400 space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-zinc-200">Developer Sync Diagnostics</span>
            <span className="font-mono-num text-amber-300">
              State: {syncState}
              {lastSyncedAt ? ` · ${new Date(lastSyncedAt).toLocaleString()}` : ''}
            </span>
          </div>
          <p className="break-words text-zinc-400">
            {syncDiagnostics || 'No pending Firestore diagnostic errors.'}
          </p>
        </div>
      </section>
    </div>
  );
};
