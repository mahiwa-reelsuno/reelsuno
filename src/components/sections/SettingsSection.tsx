import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  RefreshCw,
  Send,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  MusicCategory,
  ServerCapabilityStatus,
  StudioPreferences,
  VideoDuration,
  VideoResolution,
  VoiceGender,
  VoiceStyle,
} from '../../types/reel';
import { getConfiguredFirebaseProjectId } from '../../lib/firebaseOptional';

export interface IncomingChatGptDraft {
  id: string;
  receivedAt: string;
  source?: 'external_webhook' | 'local_schema_test';
  shayariText: string;
  title: string;
  caption: string;
  hashtags: string[];
  imageUrls: string[];
  duration: VideoDuration;
  voiceStyle: VoiceStyle;
  voiceGender: VoiceGender;
  musicStyle: MusicCategory;
}

interface SettingsSectionProps {
  preferences: StudioPreferences;
  serverStatus: ServerCapabilityStatus;
  firebaseConfigured: boolean;
  firebaseUser: User | null;
  onUpdatePreferences: (next: StudioPreferences) => void;
  onRefreshServerStatus: () => Promise<void>;
  onFirebaseSignIn: () => Promise<void>;
  onFirebaseSignOut: () => Promise<void>;
  onPullCloudProjects: () => Promise<void>;
  onImportChatGptDraft: (draft: IncomingChatGptDraft) => Promise<void>;
}

export function SettingsSection({
  preferences,
  serverStatus,
  firebaseConfigured,
  firebaseUser,
  onUpdatePreferences,
  onRefreshServerStatus,
  onFirebaseSignIn,
  onFirebaseSignOut,
  onPullCloudProjects,
  onImportChatGptDraft,
}: SettingsSectionProps) {
  const [refreshing, setRefreshing] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [pullBusy, setPullBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [pendingDrafts, setPendingDrafts] = useState<IncomingChatGptDraft[]>([]);
  const [loadingDrafts, setLoadingDrafts] = useState(false);
  const [testingWebhook, setTestingWebhook] = useState(false);

  const configuredProjectId = getConfiguredFirebaseProjectId();

  const loadPendingDrafts = useCallback(async () => {
    setLoadingDrafts(true);
    try {
      const res = await fetch('/api/integrations/chatgpt/pending');
      if (res.ok) {
        const data = (await res.json()) as { drafts?: IncomingChatGptDraft[] };
        setPendingDrafts(Array.isArray(data.drafts) ? data.drafts : []);
      }
    } catch {
      // Backend might be detached on static hosting without API rewrite
    } finally {
      setLoadingDrafts(false);
    }
  }, []);

  useEffect(() => {
    loadPendingDrafts();
  }, [loadPendingDrafts]);

  const handleRefresh = async () => {
    setRefreshing(true);
    setNotice(null);
    try {
      await onRefreshServerStatus();
      await loadPendingDrafts();
      setNotice({ type: 'ok', text: 'Server capability checks updated.' });
    } catch {
      setNotice({ type: 'err', text: 'Could not reach backend API status endpoint.' });
    } finally {
      setRefreshing(false);
    }
  };

  const handleSignIn = async () => {
    setAuthBusy(true);
    setNotice(null);
    try {
      await onFirebaseSignIn();
      setNotice({ type: 'ok', text: 'Signed in to your standalone Firebase project.' });
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Firebase sign-in failed.',
      });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    setNotice(null);
    try {
      await onFirebaseSignOut();
      setNotice({ type: 'ok', text: 'Signed out from Firebase.' });
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not sign out.',
      });
    } finally {
      setAuthBusy(false);
    }
  };

  const handlePullProjects = async () => {
    setPullBusy(true);
    setNotice(null);
    try {
      await onPullCloudProjects();
      setNotice({ type: 'ok', text: 'Pulled saved projects from Cloud Firestore into local storage.' });
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to pull cloud projects.',
      });
    } finally {
      setPullBusy(false);
    }
  };

  const handleLocalSchemaTest = async () => {
    setTestingWebhook(true);
    setNotice(null);
    try {
      const res = await fetch('/api/integrations/chatgpt/import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-ReelSuno-Local-Test': '1',
        },
        body: JSON.stringify({
          title: 'Khamosh Raat · Schema Test',
          shayariText:
            'ख़ामोश रात ने फिर तेरा नाम लिया,\nतन्हाई में भी तेरे ख़्वाबों ने थाम लिया।\nहमने जो लिखना चाहा काग़ज़ पर आज,\nहर लफ़्ज़ ने बस तेरा ही पैग़ाम दिया।',
          caption: 'Original Shayari schema test imported into ReelSuno.',
          hashtags: ['#ReelSuno', '#HindiShayari', '#ShayariReels'],
          duration: 30,
          voiceGender: 'Male',
          voiceStyle: 'Emotional',
          musicStyle: 'Romantic',
        }),
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || `HTTP ${res.status}`);
      }
      await loadPendingDrafts();
      await onRefreshServerStatus();
      setNotice({
        type: 'ok',
        text: 'Queued a local schema test draft in the inbox below.',
      });
    } catch (err) {
      setNotice({
        type: 'err',
        text:
          err instanceof Error
            ? `Webhook test failed: ${err.message}`
            : 'Webhook endpoint is unavailable on static-only hosting.',
      });
    } finally {
      setTestingWebhook(false);
    }
  };

  const handleDismissDraft = async (id: string) => {
    try {
      await fetch(`/api/integrations/chatgpt/pending/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      setPendingDrafts((prev) => prev.filter((d) => d.id !== id));
      await onRefreshServerStatus();
    } catch {
      setNotice({ type: 'err', text: 'Failed to remove draft from queue.' });
    }
  };

  const statusRows = [
    {
      label: 'AI Shayari Writer (Gemini Server API)',
      ok: serverStatus.geminiConfigured,
      note: serverStatus.geminiConfigured
        ? 'Configured on server'
        : 'Requires GEMINI_API_KEY in server environment',
    },
    {
      label: 'Hindi AI Voice Studio (TTS Server API)',
      ok: serverStatus.ttsConfigured,
      note: serverStatus.ttsConfigured
        ? 'Configured on server'
        : 'Requires GEMINI_API_KEY in server environment',
    },
    {
      label: 'Royalty-Free Stock Search (Pexels)',
      ok: serverStatus.imageSearchConfigured,
      note: serverStatus.imageSearchConfigured
        ? 'Configured on server'
        : 'Optional: set PEXELS_API_KEY on server',
    },
    {
      label: 'External Draft Webhook Secret',
      ok: serverStatus.chatgptSecretConfigured,
      note: serverStatus.chatgptSecretConfigured
        ? 'Bearer authentication active'
        : 'Optional: set CHATGPT_WEBHOOK_SECRET on server',
    },
  ];

  return (
    <div className="space-y-6 min-w-0 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-violet-300/12">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-semibold text-white">
            Settings <span className="text-zinc-500 text-base font-normal">· सेटिंग्स</span>
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Studio defaults, server capability checks, standalone Firebase sync, and secure draft import.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-violet-300/20 bg-[#150f23] hover:bg-violet-500/12 text-xs font-medium text-zinc-200 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Refresh Status</span>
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

      {/* Default Studio Preferences */}
      <section className="p-5 sm:p-6 rounded-2xl bg-[#120d1d] border border-violet-300/12 space-y-5">
        <h2 className="text-base font-semibold text-white">Studio Defaults · डिफ़ॉल्ट सेटिंग्स</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1.5 block">
            <span className="text-xs font-medium text-zinc-300">Default Video Resolution</span>
            <select
              value={preferences.defaultResolution}
              onChange={(e) =>
                onUpdatePreferences({
                  ...preferences,
                  defaultResolution: e.target.value as VideoResolution,
                })
              }
              className="w-full min-h-[42px] px-3 rounded-xl bg-[#0d0915] border border-violet-300/18 text-sm text-zinc-100 focus:outline-none focus:border-violet-400"
            >
              <option value="720p">720p Vertical (720×1280 — Fast Render)</option>
              <option value="1080p">1080p Full HD (1080×1920 — High Quality)</option>
            </select>
          </label>

          <label className="space-y-1.5 block">
            <span className="text-xs font-medium text-zinc-300">Default Reel Duration</span>
            <select
              value={preferences.defaultDuration}
              onChange={(e) =>
                onUpdatePreferences({
                  ...preferences,
                  defaultDuration: Number(e.target.value) as VideoDuration,
                })
              }
              className="w-full min-h-[42px] px-3 rounded-xl bg-[#0d0915] border border-violet-300/18 text-sm text-zinc-100 focus:outline-none focus:border-violet-400"
            >
              <option value={30}>30 seconds</option>
              <option value={45}>45 seconds</option>
              <option value={60}>60 seconds</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <label className="flex items-start gap-3 p-3.5 rounded-xl bg-[#0d0915] border border-violet-300/12 cursor-pointer">
            <input
              type="checkbox"
              checked={preferences.showHindiTips}
              onChange={(e) =>
                onUpdatePreferences({
                  ...preferences,
                  showHindiTips: e.target.checked,
                })
              }
              className="mt-0.5 w-4 h-4 accent-pink-500"
            />
            <span className="text-xs leading-relaxed">
              <span className="block font-medium text-zinc-100">Show Hindi Helper Tips</span>
              <span className="text-zinc-400">Display bilingual Hindi + English hints across steps.</span>
            </span>
          </label>

          <label className="flex items-start gap-3 p-3.5 rounded-xl bg-[#0d0915] border border-violet-300/12 cursor-pointer">
            <input
              type="checkbox"
              checked={preferences.lowEndOptimization}
              onChange={(e) =>
                onUpdatePreferences({
                  ...preferences,
                  lowEndOptimization: e.target.checked,
                })
              }
              className="mt-0.5 w-4 h-4 accent-pink-500"
            />
            <span className="text-xs leading-relaxed">
              <span className="block font-medium text-zinc-100">Low-Memory Export Mode</span>
              <span className="text-zinc-400">Use lighter render frame rate for older mobile devices.</span>
            </span>
          </label>
        </div>
      </section>

      {/* Server Security & Capabilities */}
      <section className="p-5 sm:p-6 rounded-2xl bg-[#120d1d] border border-violet-300/12 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-violet-400 shrink-0" />
          <h2 className="text-base font-semibold text-white">Server API Configuration</h2>
        </div>
        <p className="text-xs text-zinc-400 leading-relaxed">
          All API keys stay strictly on the server via environment variables and are never exposed or entered in the browser UI.
        </p>

        <div className="divide-y divide-violet-300/10 rounded-xl border border-violet-300/12 bg-[#0d0915]">
          {statusRows.map((row) => (
            <div
              key={row.label}
              className="px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5"
            >
              <div className="min-w-0">
                <div className="text-xs font-medium text-zinc-100">{row.label}</div>
                <div className="text-[11px] text-zinc-500">{row.note}</div>
              </div>
              <div
                className={`inline-flex items-center gap-1.5 text-xs font-medium shrink-0 ${
                  row.ok ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                {row.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                <span>{row.ok ? 'Ready' : 'Not Configured'}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Standalone New Firebase Project */}
      <section className="p-5 sm:p-6 rounded-2xl bg-[#120d1d] border border-violet-300/12 space-y-4">
        <div className="flex items-center gap-2">
          {firebaseConfigured ? (
            <Cloud className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <CloudOff className="w-4 h-4 text-zinc-400 shrink-0" />
          )}
          <h2 className="text-base font-semibold text-white">Standalone Firebase Cloud Sync</h2>
        </div>

        {!firebaseConfigured ? (
          <div className="p-4 rounded-xl bg-[#0d0915] border border-violet-300/12 text-xs text-zinc-300 space-y-2 leading-relaxed">
            <p>
              Linked to standalone Firebase project{' '}
              <span className="font-mono-num text-violet-200">{configuredProjectId || 'reelsuno-e37d8'}</span>.
              Local IndexedDB saving is active right now.
            </p>
            <p className="text-zinc-400">
              To activate Google Sign-In and cross-device Firestore sync, add your web app&apos;s{' '}
              <code className="text-violet-300">VITE_FIREBASE_API_KEY</code> to{' '}
              <code className="text-violet-300">.env.local</code> before building (see{' '}
              <code className="text-violet-300">FIREBASE_SETUP.md</code>).
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-zinc-400">
              Connected project: <span className="font-mono-num text-violet-200">{configuredProjectId}</span>
              {firebaseUser?.email ? ` · Signed in as ${firebaseUser.email}` : ' · Not signed in'}
            </p>

            <div className="flex flex-wrap items-center gap-2.5">
              {!firebaseUser ? (
                <button
                  type="button"
                  onClick={handleSignIn}
                  disabled={authBusy}
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-gradient-to-r from-violet-600 to-pink-600 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                >
                  {authBusy ? 'Signing in...' : 'Sign in with Google'}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handlePullProjects}
                    disabled={pullBusy}
                    className="min-h-[40px] px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                  >
                    {pullBusy ? 'Syncing...' : 'Pull Cloud Projects'}
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    disabled={authBusy}
                    className="min-h-[40px] px-4 py-2 rounded-lg border border-violet-300/20 text-xs font-medium text-zinc-200 hover:bg-violet-500/10 cursor-pointer disabled:opacity-50"
                  >
                    Sign Out
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </section>

      {/* External Shayari Draft Inbox */}
      <section className="p-5 sm:p-6 rounded-2xl bg-[#120d1d] border border-violet-300/12 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white">External Draft Inbox</h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Endpoint: <code className="text-violet-300">POST /api/integrations/chatgpt/import</code> (Bearer auth required externally)
            </p>
          </div>
          <button
            type="button"
            onClick={handleLocalSchemaTest}
            disabled={testingWebhook}
            className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-violet-300/20 bg-[#150f23] hover:bg-violet-500/12 text-xs font-medium text-violet-200 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{testingWebhook ? 'Testing...' : 'Queue Test Draft'}</span>
          </button>
        </div>

        {loadingDrafts ? (
          <p className="text-xs text-zinc-500">Checking incoming queue...</p>
        ) : pendingDrafts.length === 0 ? (
          <p className="text-xs text-zinc-500 p-4 rounded-xl bg-[#0d0915] border border-violet-300/10">
            No pending external drafts queued right now.
          </p>
        ) : (
          <div className="space-y-2.5">
            {pendingDrafts.map((draft) => (
              <div
                key={draft.id}
                className="p-4 rounded-xl bg-[#0d0915] border border-violet-300/12 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-white truncate">{draft.title}</div>
                  <p className="text-xs text-zinc-400 line-clamp-2 mt-0.5">{draft.shayariText}</p>
                  <div className="text-[11px] text-zinc-500 mt-1 font-mono-num">
                    {draft.duration}s · {draft.voiceGender} {draft.voiceStyle} · {draft.musicStyle}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onImportChatGptDraft(draft)}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Open in Studio</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDismissDraft(draft.id)}
                    aria-label="Dismiss draft"
                    className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-rose-400/15 bg-[#161024] hover:bg-rose-500/15 text-zinc-400 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
