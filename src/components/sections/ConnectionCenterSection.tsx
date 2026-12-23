import React, { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  BarChart3,
  Camera,
  CheckCircle2,
  Database,
  Download,
  FileAudio,
  FileVideo,
  KeyRound,
  Lock,
  LogOut,
  Mic,
  RefreshCw,
  ShieldCheck,
  Volume2,
  XCircle,
} from 'lucide-react';
import type {
  ConnectionCenterStatusResponse,
  ReadinessStatusLabel,
  ServerCapabilityStatus,
  UserProfileRecord,
  UserUsageDashboardResponse,
} from '../../types/reel';
import {
  REELSUNO_FIREBASE_DEFAULTS,
  getCurrentUserIdToken,
  isStandaloneFirebaseConfigured,
  markUserSetupCompletedInFirestore,
  registerWithEmailNewFirebase,
  sendPasswordResetNewFirebase,
  signInWithEmailNewFirebase,
  signInWithGoogleNewFirebase,
  signOutNewFirebase,
  syncConnectionMetaToFirestore,
  verifyFirebaseConnectivity,
} from '../../lib/firebaseOptional';
import { parseApiJsonSafe } from '../../lib/voiceCatalog';

interface ConnectionCenterSectionProps {
  firebaseUser: User | null;
  userProfile: UserProfileRecord | null;
  serverStatus: ServerCapabilityStatus;
  showHindiTips: boolean;
  onProfileUpdated: (profile: UserProfileRecord | null) => void;
  onFinishSetup: () => void;
}

type WizardStep = 'A' | 'B' | 'C' | 'D' | 'E';

const GeminiLogo: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-6 h-6 shrink-0" aria-hidden="true">
    <defs>
      <linearGradient id="rsGeminiGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#60A5FA" />
        <stop offset="50%" stopColor="#A855F7" />
        <stop offset="100%" stopColor="#F472B6" />
      </linearGradient>
    </defs>
    <path
      fill="url(#rsGeminiGrad)"
      d="M12 2c.7 5.2 4.8 9.3 10 10-5.2.7-9.3 4.8-10 10-.7-5.2-4.8-9.3-10-10 5.2-.7 9.3-4.8 10-10Z"
    />
  </svg>
);

const OpenAiLogo: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-6 h-6 shrink-0 text-emerald-300" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
    <circle cx="12" cy="12" r="9" opacity="0.35" />
    <path d="M12 4.5a4.5 4.5 0 0 1 3.9 2.25l-2.6 4.5M18.5 8.5a4.5 4.5 0 0 1 0 4.5l-5.2 0M18.5 15.5a4.5 4.5 0 0 1-3.9 2.25l-2.6-4.5M12 19.5a4.5 4.5 0 0 1-3.9-2.25l2.6-4.5M5.5 15.5a4.5 4.5 0 0 1 0-4.5l5.2 0M5.5 8.5a4.5 4.5 0 0 1 3.9-2.25l2.6 4.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

function statusBadgeClass(status: ReadinessStatusLabel): string {
  switch (status) {
    case 'Connected':
      return 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200';
    case 'Quota Limit':
      return 'bg-amber-500/15 border-amber-400/35 text-amber-200';
    case 'Permission Required':
      return 'bg-violet-500/15 border-violet-400/35 text-violet-200';
    case 'Service Unavailable':
      return 'bg-rose-500/15 border-rose-400/35 text-rose-200';
    default:
      return 'bg-zinc-500/15 border-zinc-400/25 text-zinc-300';
  }
}

export const ConnectionCenterSection: React.FC<ConnectionCenterSectionProps> = ({
  firebaseUser,
  userProfile,
  serverStatus,
  showHindiTips,
  onProfileUpdated,
  onFinishSetup,
}) => {
  const firebaseConfigured = isStandaloneFirebaseConfigured();
  const [viewMode, setViewMode] = useState<'wizard' | 'usage'>('wizard');
  const [step, setStep] = useState<WizardStep>('A');

  // Auth Form State
  const [authMode, setAuthMode] = useState<'signin' | 'signup' | 'reset'>('signin');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authMsg, setAuthMsg] = useState('');
  const [authErr, setAuthErr] = useState('');

  // Connection Center State
  const [connStatus, setConnStatus] = useState<ConnectionCenterStatusResponse | null>(null);
  const [usageData, setUsageData] = useState<UserUsageDashboardResponse | null>(null);
  const [targetInput, setTargetInput] = useState('5000');
  const [isLoadingStatus, setIsLoadingStatus] = useState(false);
  const [statusError, setStatusError] = useState('');
  const [readyBanner, setReadyBanner] = useState(false);

  // Step A: Firebase Check State
  const [fbCheck, setFbCheck] = useState<{
    authOk: boolean;
    firestoreOk: boolean;
    firestoreMessage: string;
    storageConfigured: boolean;
    storageMessage: string;
  } | null>(null);
  const [isCheckingFb, setIsCheckingFb] = useState(false);

  // Step B & C: Secure Key Inputs (cleared immediately on submit; never stored in browser)
  const [geminiKeyInput, setGeminiKeyInput] = useState('');
  const [openaiKeyInput, setOpenaiKeyInput] = useState('');
  const [connectingProvider, setConnectingProvider] = useState<'gemini' | 'openai' | null>(null);
  const [providerFeedback, setProviderFeedback] = useState<{
    gemini?: { ok: boolean; text: string };
    openai?: { ok: boolean; text: string };
  }>({});

  // Step D: Browser Permissions State
  const [permState, setPermState] = useState<{
    mic: ReadinessStatusLabel;
    camera: ReadinessStatusLabel;
    audioPlayback: ReadinessStatusLabel;
  }>({
    mic: 'Permission Required',
    camera: 'Permission Required',
    audioPlayback: 'Connected',
  });
  const [permNote, setPermNote] = useState('');

  const fetchAuthenticatedJson = useCallback(async <T,>(url: string, init?: RequestInit): Promise<T> => {
    const token = await getCurrentUserIdToken();
    if (!token) {
      throw new Error('Please sign in first to access your private Connection Center.');
    }
    const res = await fetch(url, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(init?.headers || {}),
      },
    });
    const data = await parseApiJsonSafe<T & { error?: string; errorHindi?: string }>(
      res,
      'Connection Center'
    );
    if (!res.ok) {
      throw new Error(
        showHindiTips && data.errorHindi
          ? `${data.error || 'Request failed.'} (${data.errorHindi})`
          : data.error || `Request failed (HTTP ${res.status}).`
      );
    }
    return data;
  }, [showHindiTips]);

  const loadConnectionAndUsage = useCallback(async () => {
    if (!firebaseUser) {
      setConnStatus(null);
      setUsageData(null);
      return;
    }
    setIsLoadingStatus(true);
    setStatusError('');
    try {
      const [statusRes, usageRes] = await Promise.all([
        fetchAuthenticatedJson<ConnectionCenterStatusResponse>('/api/connection/status'),
        fetchAuthenticatedJson<UserUsageDashboardResponse>('/api/usage'),
      ]);
      setConnStatus(statusRes);
      setUsageData(usageRes);
      setTargetInput(String(usageRes.dailyVoiceCharTarget));
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Could not load connection status.');
    } finally {
      setIsLoadingStatus(false);
    }
  }, [firebaseUser, fetchAuthenticatedJson]);

  const runFirebaseCheck = useCallback(async () => {
    if (!firebaseUser) return;
    setIsCheckingFb(true);
    try {
      const check = await verifyFirebaseConnectivity(firebaseUser.uid);
      setFbCheck(check);
    } finally {
      setIsCheckingFb(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    if (firebaseUser) {
      loadConnectionAndUsage();
      runFirebaseCheck();
    } else {
      setFbCheck(null);
      setConnStatus(null);
      setUsageData(null);
    }
  }, [firebaseUser, loadConnectionAndUsage, runFirebaseCheck]);

  // Passive browser permission check (never triggers popup automatically)
  useEffect(() => {
    if (typeof navigator !== 'undefined' && 'permissions' in navigator) {
      navigator.permissions
        .query({ name: 'microphone' as PermissionName })
        .then((res) => {
          setPermState((prev) => ({
            ...prev,
            mic: res.state === 'granted' ? 'Connected' : 'Permission Required',
          }));
        })
        .catch(() => undefined);
      navigator.permissions
        .query({ name: 'camera' as PermissionName })
        .then((res) => {
          setPermState((prev) => ({
            ...prev,
            camera: res.state === 'granted' ? 'Connected' : 'Permission Required',
          }));
        })
        .catch(() => undefined);
    }
  }, []);

  const handleGoogleAuth = async () => {
    setAuthErr('');
    setAuthMsg('');
    setAuthBusy(true);
    try {
      await signInWithGoogleNewFirebase();
    } catch (err) {
      setAuthErr(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthErr('');
    setAuthMsg('');
    if (!emailInput.trim()) {
      setAuthErr('Please enter your email address.');
      return;
    }
    setAuthBusy(true);
    try {
      if (authMode === 'reset') {
        await sendPasswordResetNewFirebase(emailInput);
        setAuthMsg('Password reset link sent to your email.');
      } else if (authMode === 'signup') {
        if (passwordInput.length < 6) {
          throw new Error('Password must be at least 6 characters.');
        }
        await registerWithEmailNewFirebase(emailInput, passwordInput, nameInput);
        setPasswordInput('');
      } else {
        await signInWithEmailNewFirebase(emailInput, passwordInput);
        setPasswordInput('');
      }
    } catch (err) {
      setAuthErr(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleConnectProvider = async (provider: 'gemini' | 'openai') => {
    const rawKey = (provider === 'gemini' ? geminiKeyInput : openaiKeyInput).trim();
    if (!rawKey) return;
    setConnectingProvider(provider);
    setProviderFeedback((prev) => ({ ...prev, [provider]: undefined }));

    try {
      const data = await fetchAuthenticatedJson<{
        ok: boolean;
        maskedKeyHint: string;
        verifiedAt: string;
        models: string[];
        connection: ConnectionCenterStatusResponse['gemini'];
      }>(`/api/connection/${provider}/connect`, {
        method: 'POST',
        body: JSON.stringify({ apiKey: rawKey }),
      });

      // Immediately clear plaintext key from React memory
      if (provider === 'gemini') setGeminiKeyInput('');
      else setOpenaiKeyInput('');

      // Sync ONLY non-secret metadata to Firestore
      if (firebaseUser) {
        await syncConnectionMetaToFirestore(firebaseUser.uid, provider, {
          status: data.connection.status,
          source: 'user_vault',
          maskedKeyHint: data.maskedKeyHint,
          verifiedAt: data.verifiedAt,
        }).catch(() => undefined);
      }

      setProviderFeedback((prev) => ({
        ...prev,
        [provider]: {
          ok: true,
          text: `Connected & verified (${data.maskedKeyHint}). Stored encrypted on server.`,
        },
      }));
      await loadConnectionAndUsage();
    } catch (err) {
      setProviderFeedback((prev) => ({
        ...prev,
        [provider]: {
          ok: false,
          text: err instanceof Error ? err.message : 'Connection verification failed.',
        },
      }));
    } finally {
      setConnectingProvider(null);
    }
  };

  const handleDisconnectProvider = async (provider: 'gemini' | 'openai') => {
    try {
      await fetchAuthenticatedJson(`/api/connection/${provider}`, { method: 'DELETE' });
      setProviderFeedback((prev) => ({
        ...prev,
        [provider]: { ok: true, text: 'Personal API key removed from server vault.' },
      }));
      await loadConnectionAndUsage();
    } catch (err) {
      setProviderFeedback((prev) => ({
        ...prev,
        [provider]: {
          ok: false,
          text: err instanceof Error ? err.message : 'Could not disconnect key.',
        },
      }));
    }
  };

  const handleRequestMic = async () => {
    setPermNote('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setPermState((prev) => ({ ...prev, mic: 'Connected' }));
      setPermNote('Microphone access granted for voice commands and direct recording.');
    } catch {
      setPermState((prev) => ({ ...prev, mic: 'Permission Required' }));
      setPermNote('Microphone permission denied. You can still type commands or upload audio.');
    }
  };

  const handleRequestCamera = async () => {
    setPermNote('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      stream.getTracks().forEach((t) => t.stop());
      setPermState((prev) => ({ ...prev, camera: 'Connected' }));
      setPermNote('Camera permission granted.');
    } catch {
      setPermState((prev) => ({ ...prev, camera: 'Permission Required' }));
      setPermNote('Camera access is optional — you can upload videos directly from your gallery.');
    }
  };

  const handleTestAudioPlayback = () => {
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      gain.gain.value = 0.04;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = 520;
      osc.start();
      osc.stop(ctx.currentTime + 0.12);
      setPermState((prev) => ({ ...prev, audioPlayback: 'Connected' }));
      setPermNote('Browser audio playback verified.');
    } catch {
      setPermState((prev) => ({ ...prev, audioPlayback: 'Service Unavailable' }));
      setPermNote('Could not initialize browser audio playback.');
    }
  };

  const handleCompleteOnboarding = async () => {
    if (!firebaseUser) return;
    await markUserSetupCompletedInFirestore(firebaseUser.uid, true).catch(() => undefined);
    if (userProfile) {
      onProfileUpdated({
        ...userProfile,
        setupCompleted: true,
        setupCompletedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }
    setReadyBanner(true);
    window.setTimeout(() => {
      onFinishSetup();
    }, 1100);
  };

  const handleUpdateDailyTarget = async () => {
    const num = Number(targetInput);
    if (!Number.isFinite(num) || num < 500) return;
    try {
      const updated = await fetchAuthenticatedJson<UserUsageDashboardResponse>(
        '/api/usage/target',
        {
          method: 'PATCH',
          body: JSON.stringify({ dailyVoiceCharTarget: Math.round(num) }),
        }
      );
      setUsageData(updated);
      setTargetInput(String(updated.dailyVoiceCharTarget));
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Failed to update target.');
    }
  };

  const wizardSteps: Array<{ id: WizardStep; title: string; hindi: string }> = [
    { id: 'A', title: 'Firebase', hindi: 'अकाउंट' },
    { id: 'B', title: 'Gemini', hindi: 'जेमिनी' },
    { id: 'C', title: 'OpenAI GPT', hindi: 'ओपनएआई' },
    { id: 'D', title: 'Permissions', hindi: 'अनुमतियाँ' },
    { id: 'E', title: 'Verify', hindi: 'तैयारी जांच' },
  ];

  const activeStepIdx = wizardSteps.findIndex((s) => s.id === step);

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      {/* Header */}
      <div className="rounded-2xl border border-violet-300/15 bg-gradient-to-br from-[#170f28] via-[#120d1d] to-[#1a1026] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2 font-display">
            <ShieldCheck className="w-6 h-6 text-pink-400 shrink-0" />
            <span>ReelSuno AI Connection Center</span>
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400">
            {showHindiTips
              ? 'एक बार सुरक्षित सेटअप करें — Firebase, Gemini, OpenAI GPT और अनुमतियाँ आपके UID के लिए अलग से सुरक्षित रहती हैं।'
              : 'One-time setup for your account, AI connections, browser permissions, and personal usage targets.'}
          </p>
        </div>
        {firebaseUser && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode('wizard')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                viewMode === 'wizard'
                  ? 'bg-gradient-to-r from-violet-600 to-pink-600 text-white border-transparent'
                  : 'bg-[#0d0915] text-zinc-300 border-violet-300/15'
              }`}
            >
              Setup Wizard
            </button>
            <button
              type="button"
              onClick={() => setViewMode('usage')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                viewMode === 'usage'
                  ? 'bg-gradient-to-r from-violet-600 to-pink-600 text-white border-transparent'
                  : 'bg-[#0d0915] text-zinc-300 border-violet-300/15'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              Usage Dashboard
            </button>
            <button
              type="button"
              onClick={() => signOutNewFirebase()}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs text-zinc-300 border border-violet-300/20 hover:border-rose-400/40 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </div>
        )}
      </div>

      {/* ── UNAUTHENTICATED VIEW: Google + Email/Password Sign-In ── */}
      {!firebaseUser ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-2xl border border-violet-300/15 bg-[#120d1d] p-5 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-white">
                {authMode === 'signup'
                  ? 'Create Your ReelSuno Account'
                  : authMode === 'reset'
                    ? 'Reset Password'
                    : 'Sign In to ReelSuno'}
              </h2>
              <p className="text-xs text-zinc-400 mt-1">
                Every user gets an isolated Firebase UID profile. API keys and usage are never shared between accounts.
              </p>
            </div>

            {!firebaseConfigured && (
              <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 p-3 text-xs text-amber-200 flex gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
                <span>
                  Firebase Web API Key (<code className="text-amber-100">VITE_FIREBASE_API_KEY</code>) is not set in this build yet for project <strong>{REELSUNO_FIREBASE_DEFAULTS.projectId}</strong>. Once configured, Google & Email/Password login activate automatically. Meanwhile, server-level Studio tools remain usable.
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleAuth}
              disabled={authBusy || !firebaseConfigured}
              className="w-full min-h-[44px] rounded-xl bg-white hover:bg-zinc-100 text-zinc-900 font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <span>Continue with Google</span>
            </button>

            <div className="flex items-center gap-3 text-[11px] text-zinc-500">
              <div className="h-px flex-1 bg-violet-300/12" />
              <span>OR EMAIL</span>
              <div className="h-px flex-1 bg-violet-300/12" />
            </div>

            <form onSubmit={handleEmailAuth} className="space-y-3">
              {authMode === 'signup' && (
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Display Name (optional)"
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#0d0915] border border-violet-300/20 text-xs text-white"
                />
              )}
              <input
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="Email address"
                required
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#0d0915] border border-violet-300/20 text-xs text-white"
              />
              {authMode !== 'reset' && (
                <input
                  type="password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Password (min 6 characters)"
                  required
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#0d0915] border border-violet-300/20 text-xs text-white"
                />
              )}
              <button
                type="submit"
                disabled={authBusy || !firebaseConfigured}
                className="w-full min-h-[42px] rounded-xl bg-gradient-to-r from-violet-600 to-pink-600 text-white font-semibold text-xs cursor-pointer disabled:opacity-50"
              >
                {authBusy
                  ? 'Please wait...'
                  : authMode === 'signup'
                    ? 'Create Account'
                    : authMode === 'reset'
                      ? 'Send Reset Link'
                      : 'Sign In with Email'}
              </button>
            </form>

            {authErr && <p className="text-xs text-rose-300">{authErr}</p>}
            {authMsg && <p className="text-xs text-emerald-300">{authMsg}</p>}

            <div className="flex flex-wrap justify-between gap-2 text-xs text-violet-300 pt-1">
              {authMode === 'signin' ? (
                <>
                  <button type="button" onClick={() => setAuthMode('signup')} className="hover:underline cursor-pointer">
                    Need an account? Sign up
                  </button>
                  <button type="button" onClick={() => setAuthMode('reset')} className="hover:underline cursor-pointer">
                    Forgot password?
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => setAuthMode('signin')} className="hover:underline cursor-pointer">
                  Back to Sign In
                </button>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-violet-300/15 bg-[#120d1d] p-5 space-y-3 text-xs text-zinc-300">
            <h3 className="text-sm font-semibold text-white">Security & Current Server Readiness</h3>
            <ul className="space-y-2 leading-relaxed">
              <li className="flex gap-2">
                <Lock className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>API keys stay strictly on the server, encrypted with AES-256-GCM. Never saved in browser storage or Firestore.</span>
              </li>
              <li className="flex gap-2">
                <ShieldCheck className="w-4 h-4 text-violet-400 shrink-0 mt-0.5" />
                <span>Firebase login does <strong>not</strong> automatically authorize Gemini or OpenAI API billing. Each provider verifies independently.</span>
              </li>
              <li className="flex gap-2">
                <Database className="w-4 h-4 text-pink-400 shrink-0 mt-0.5" />
                <span>Project ID: <code className="text-violet-200">{REELSUNO_FIREBASE_DEFAULTS.projectId}</code> (owner-configured).</span>
              </li>
            </ul>
            <div className="pt-3 border-t border-violet-300/12 space-y-1.5">
              <div className="flex justify-between">
                <span>Server Gemini Key</span>
                <span className={serverStatus.geminiConfigured ? 'text-emerald-300' : 'text-zinc-500'}>
                  {serverStatus.geminiConfigured ? 'Configured' : 'Not set'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Server OpenAI Key</span>
                <span className={serverStatus.openaiConfigured ? 'text-emerald-300' : 'text-zinc-500'}>
                  {serverStatus.openaiConfigured ? 'Configured' : 'Optional — Not set'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Server FFmpeg Video</span>
                <span className={serverStatus.ffmpegVideoAvailable ? 'text-emerald-300' : 'text-rose-300'}>
                  {serverStatus.ffmpegVideoAvailable ? 'Ready' : 'Unavailable'}
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : viewMode === 'usage' ? (
        /* ── PERSONAL USAGE DASHBOARD ── */
        <div className="rounded-2xl border border-violet-300/15 bg-[#120d1d] p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">Personal Usage Dashboard</h2>
              <p className="text-xs text-zinc-400">
                Account: {firebaseUser.email || firebaseUser.uid.slice(0, 12)} · Isolated per Firebase UID
              </p>
            </div>
            <button
              type="button"
              onClick={loadConnectionAndUsage}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-violet-300/20 text-xs text-zinc-200 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
          </div>

          {usageData && (
            <>
              {usageData.warningLevel !== 'none' && (
                <div
                  className={`rounded-xl p-3.5 text-xs flex items-center gap-2 border ${
                    usageData.warningLevel === 'reached'
                      ? 'bg-rose-500/12 border-rose-400/35 text-rose-200'
                      : 'bg-amber-500/12 border-amber-400/35 text-amber-200'
                  }`}
                >
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    {usageData.warningLevel === 'reached'
                      ? `Daily ReelSuno usage target (${usageData.dailyVoiceCharTarget.toLocaleString()} voice characters) reached. No silent fallback to another paid provider will happen.`
                      : `Approaching your daily ReelSuno usage target (${usageData.daily.geminiTtsCharacters.toLocaleString()} / ${usageData.dailyVoiceCharTarget.toLocaleString()} characters).`}
                  </span>
                </div>
              )}

              {/* Daily Voice Character Target */}
              <div className="rounded-xl bg-[#0d0915] border border-violet-300/12 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-violet-200">
                    Daily Voice Characters Target (App-Level)
                  </span>
                  <span className="text-white font-semibold">
                    {usageData.daily.geminiTtsCharacters.toLocaleString()} /{' '}
                    {usageData.dailyVoiceCharTarget.toLocaleString()}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-violet-950 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-violet-500 to-pink-500 transition-all"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          (usageData.daily.geminiTtsCharacters /
                            Math.max(1, usageData.dailyVoiceCharTarget)) *
                            100
                        )
                      )}%`,
                    }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-zinc-500">{usageData.targetNote}</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={500}
                      max={200000}
                      value={targetInput}
                      onChange={(e) => setTargetInput(e.target.value)}
                      className="w-24 px-2.5 py-1 rounded-lg bg-[#161024] border border-violet-300/20 text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={handleUpdateDailyTarget}
                      className="px-3 py-1 rounded-lg bg-violet-600 text-xs text-white font-semibold cursor-pointer"
                    >
                      Save Target
                    </button>
                  </div>
                </div>
              </div>

              {/* 9 Counters: Daily vs Monthly */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {(
                  [
                    ['Gemini Text Requests', 'geminiTextRequests'],
                    ['Gemini TTS Characters', 'geminiTtsCharacters'],
                    ['Gemini TTS Requests', 'geminiTtsRequests'],
                    ['GPT Input Tokens', 'gptInputTokens'],
                    ['GPT Output Tokens', 'gptOutputTokens'],
                    ['Video Analysis Requests', 'videoAnalysisRequests'],
                    ['Voice Previews', 'voicePreviews'],
                    ['Final Audio Generations', 'finalAudioGenerations'],
                    ['Video Renders', 'videoRenders'],
                  ] as const
                ).map(([label, key]) => (
                  <div
                    key={key}
                    className="rounded-xl bg-[#0d0915] border border-violet-300/12 p-3.5 space-y-1.5"
                  >
                    <div className="text-[11px] text-zinc-400">{label}</div>
                    <div className="flex items-baseline justify-between">
                      <div>
                        <span className="text-lg font-bold text-white">
                          {usageData.daily[key].toLocaleString()}
                        </span>
                        <span className="text-[10px] text-zinc-500 ml-1">today</span>
                      </div>
                      <div className="text-xs text-violet-300">
                        {usageData.monthly[key].toLocaleString()} / mo
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      ) : (
        /* ── SINGLE 5-STEP SETUP WIZARD ── */
        <div className="rounded-2xl border border-violet-300/15 bg-[#120d1d] p-4 sm:p-6 space-y-5">
          {/* Progress Bar */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {wizardSteps.map((ws, idx) => {
              const active = step === ws.id;
              const passed = idx < activeStepIdx;
              return (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => setStep(ws.id)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-violet-600/30 to-pink-600/20 border-pink-400/50 text-white'
                      : passed
                        ? 'bg-emerald-500/10 border-emerald-400/25 text-emerald-200'
                        : 'bg-[#0d0915] border-violet-300/12 text-zinc-400'
                  }`}
                >
                  <span>Step {ws.id}</span>
                  <span>{ws.title}</span>
                </button>
              );
            })}
          </div>

          {statusError && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-400/25 p-3 text-xs text-rose-200">
              {statusError}
            </div>
          )}

          {connStatus?.persistenceWarning && (
            <div className="rounded-xl bg-amber-500/8 border border-amber-400/25 p-3 text-[11px] text-amber-200">
              {connStatus.persistenceWarning}
            </div>
          )}

          {/* STEP A: Firebase Setup */}
          {step === 'A' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-white">Step A – Firebase Setup & Profile</h2>
                  <p className="text-xs text-zinc-400">
                    Automatically verifies your account, Firestore access, and owner-only rules. No credentials needed from you.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={runFirebaseCheck}
                  disabled={isCheckingFb}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-violet-300/20 text-xs text-zinc-200 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isCheckingFb ? 'animate-spin' : ''}`} />
                  Recheck
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-[#0d0915] border border-violet-300/12 p-3.5 space-y-1">
                  <div className="flex justify-between">
                    <span className="font-semibold text-white">Firebase Authentication</span>
                    <span className={`px-2 py-0.5 rounded border text-[10px] ${statusBadgeClass(fbCheck?.authOk ? 'Connected' : 'Not Connected')}`}>
                      {fbCheck?.authOk ? 'Connected' : 'Checking'}
                    </span>
                  </div>
                  <p className="text-zinc-400">{firebaseUser.email || 'Account signed in'}</p>
                  <p className="text-[11px] text-zinc-500 truncate">UID: {firebaseUser.uid}</p>
                </div>

                <div className="rounded-xl bg-[#0d0915] border border-violet-300/12 p-3.5 space-y-1">
                  <div className="flex justify-between">
                    <span className="font-semibold text-white">Firestore Database</span>
                    <span className={`px-2 py-0.5 rounded border text-[10px] ${statusBadgeClass(fbCheck?.firestoreOk ? 'Connected' : 'Service Unavailable')}`}>
                      {fbCheck?.firestoreOk ? 'Connected' : 'Check Rules'}
                    </span>
                  </div>
                  <p className="text-zinc-400">{fbCheck?.firestoreMessage || 'Verifying Firestore...'}</p>
                </div>

                <div className="rounded-xl bg-[#0d0915] border border-violet-300/12 p-3.5 space-y-1 sm:col-span-2">
                  <div className="flex justify-between">
                    <span className="font-semibold text-white">Storage & Owner-Only Rules</span>
                    <span className={`px-2 py-0.5 rounded border text-[10px] ${statusBadgeClass(fbCheck?.storageConfigured ? 'Connected' : 'Not Connected')}`}>
                      {fbCheck?.storageConfigured ? 'Configured' : 'Not Connected'}
                    </span>
                  </div>
                  <p className="text-zinc-400">{fbCheck?.storageMessage}</p>
                </div>
              </div>
            </div>
          )}

          {/* STEP B: Google Gemini Connection */}
          {step === 'B' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <GeminiLogo />
                  <div>
                    <h2 className="text-base font-semibold text-white">Step B – Google Gemini Connection</h2>
                    <p className="text-xs text-zinc-400">
                      Powers Shayari, Hindi TTS voices, Video analysis, and AI Voice Director.
                    </p>
                  </div>
                </div>
                <span className={`px-2.5 py-1 rounded-lg border text-xs font-semibold ${statusBadgeClass(connStatus?.gemini.status || 'Not Connected')}`}>
                  {connStatus?.gemini.status || 'Not Connected'}
                </span>
              </div>

              {connStatus?.gemini.connected && (
                <div className="rounded-xl bg-emerald-500/8 border border-emerald-400/25 p-3.5 text-xs text-emerald-200 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span>
                      Source: <strong>{connStatus.gemini.source === 'user_vault' ? `Your encrypted key (${connStatus.gemini.maskedKeyHint})` : 'Website owner server key'}</strong>
                    </span>
                    {connStatus.gemini.source === 'user_vault' && (
                      <button
                        type="button"
                        onClick={() => handleDisconnectProvider('gemini')}
                        className="text-rose-300 hover:underline cursor-pointer"
                      >
                        Disconnect
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-emerald-200/80">{connStatus.gemini.quotaNote}</p>
                  {connStatus.gemini.models.length > 0 && (
                    <p className="text-[11px] text-zinc-300">
                      Available models: {connStatus.gemini.models.slice(0, 5).join(', ')}
                    </p>
                  )}
                </div>
              )}

              <div className="rounded-xl bg-[#0d0915] border border-violet-300/15 p-4 space-y-3">
                <label className="text-xs font-medium text-zinc-200 flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-pink-400" />
                  <span>Connect Your Own Gemini API Key (optional if server key is ready)</span>
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="password"
                    autoComplete="off"
                    value={geminiKeyInput}
                    onChange={(e) => setGeminiKeyInput(e.target.value)}
                    placeholder="Paste Gemini API key (sent straight to encrypted server vault)"
                    className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-[#161024] border border-violet-300/20 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => handleConnectProvider('gemini')}
                    disabled={connectingProvider !== null || !geminiKeyInput.trim()}
                    className="min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-violet-600 to-pink-600 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                  >
                    {connectingProvider === 'gemini' ? 'Verifying...' : 'Connect Gemini'}
                  </button>
                </div>
                <p className="text-[11px] text-zinc-500">
                  Key is verified live on the backend, encrypted with AES-256-GCM, and never saved in browser storage or Firestore.
                </p>
                {providerFeedback.gemini && (
                  <p className={`text-xs ${providerFeedback.gemini.ok ? 'text-emerald-300' : 'text-rose-300'}`}>
                    {providerFeedback.gemini.text}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* STEP C: OpenAI GPT Connection */}
          {step === 'C' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <OpenAiLogo />
                  <div>
                    <h2 className="text-base font-semibold text-white">Step C – OpenAI GPT Connection (Optional)</h2>
                    <p className="text-xs text-zinc-400">
                      Adds optional GPT script editing, storytelling structure & complex Director commands.
                    </p>
                  </div>
                </div>
                <span className={`px-2.5 py-1 rounded-lg border text-xs font-semibold ${statusBadgeClass(connStatus?.openai.status || 'Not Connected')}`}>
                  {connStatus?.openai.status || 'Not Connected'}
                </span>
              </div>

              <div className="rounded-xl bg-amber-500/8 border border-amber-400/25 p-3 text-xs text-amber-200 flex gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
                <span>
                  A <strong>ChatGPT subscription login</strong> does <strong>not</strong> grant OpenAI API billing or API access. Use an API key from OpenAI Platform.
                </span>
              </div>

              {connStatus?.openai.connected && (
                <div className="rounded-xl bg-emerald-500/8 border border-emerald-400/25 p-3.5 text-xs text-emerald-200 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span>
                      Source: <strong>{connStatus.openai.source === 'user_vault' ? `Your encrypted key (${connStatus.openai.maskedKeyHint})` : 'Website owner server key'}</strong>
                    </span>
                    {connStatus.openai.source === 'user_vault' && (
                      <button
                        type="button"
                        onClick={() => handleDisconnectProvider('openai')}
                        className="text-rose-300 hover:underline cursor-pointer"
                      >
                        Disconnect
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-emerald-200/80">{connStatus.openai.quotaNote}</p>
                </div>
              )}

              <div className="rounded-xl bg-[#0d0915] border border-violet-300/15 p-4 space-y-3">
                <label className="text-xs font-medium text-zinc-200">OpenAI API Key (Optional)</label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="password"
                    autoComplete="off"
                    value={openaiKeyInput}
                    onChange={(e) => setOpenaiKeyInput(e.target.value)}
                    placeholder="sk-..."
                    className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-[#161024] border border-violet-300/20 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => handleConnectProvider('openai')}
                    disabled={connectingProvider !== null || !openaiKeyInput.trim()}
                    className="min-h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                  >
                    {connectingProvider === 'openai' ? 'Verifying...' : 'Connect GPT'}
                  </button>
                </div>
                {providerFeedback.openai && (
                  <p className={`text-xs ${providerFeedback.openai.ok ? 'text-emerald-300' : 'text-rose-300'}`}>
                    {providerFeedback.openai.text}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* STEP D: Website Permissions */}
          {step === 'D' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-semibold text-white">Step D – Website Permissions</h2>
                <p className="text-xs text-zinc-400">
                  Requested only when you click — never asks for unrelated permissions.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-[#0d0915] border border-violet-300/12 p-3.5 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-white"><Mic className="w-4 h-4 text-pink-400" /> Microphone</span>
                    <span className={`px-2 py-0.5 rounded border text-[10px] ${statusBadgeClass(permState.mic)}`}>{permState.mic}</span>
                  </div>
                  <p className="text-[11px] text-zinc-400">Needed only for spoken Hindi commands and voice recording.</p>
                  <button type="button" onClick={handleRequestMic} className="px-3 py-1.5 rounded-lg bg-violet-600/25 border border-violet-400/30 text-white cursor-pointer">
                    Allow Microphone
                  </button>
                </div>

                <div className="rounded-xl bg-[#0d0915] border border-violet-300/12 p-3.5 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-white"><Camera className="w-4 h-4 text-violet-400" /> Camera (Optional)</span>
                    <span className={`px-2 py-0.5 rounded border text-[10px] ${statusBadgeClass(permState.camera)}`}>{permState.camera}</span>
                  </div>
                  <p className="text-[11px] text-zinc-400">Optional — only if you want live recording later.</p>
                  <button type="button" onClick={handleRequestCamera} className="px-3 py-1.5 rounded-lg bg-violet-600/25 border border-violet-400/30 text-white cursor-pointer">
                    Allow Camera
                  </button>
                </div>

                <div className="rounded-xl bg-[#0d0915] border border-violet-300/12 p-3.5 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-white"><Volume2 className="w-4 h-4 text-emerald-400" /> Browser Audio Playback</span>
                    <span className={`px-2 py-0.5 rounded border text-[10px] ${statusBadgeClass(permState.audioPlayback)}`}>{permState.audioPlayback}</span>
                  </div>
                  <p className="text-[11px] text-zinc-400">Used to preview voices, reels, and timeline mixes.</p>
                  <button type="button" onClick={handleTestAudioPlayback} className="px-3 py-1.5 rounded-lg bg-emerald-600/25 border border-emerald-400/30 text-white cursor-pointer">
                    Test Sound
                  </button>
                </div>

                <div className="rounded-xl bg-[#0d0915] border border-violet-300/12 p-3.5 space-y-1.5">
                  <div className="flex items-center gap-2 font-semibold text-white">
                    <FileVideo className="w-4 h-4 text-pink-300" />
                    <FileAudio className="w-4 h-4 text-violet-300" />
                    <Download className="w-4 h-4 text-emerald-300" />
                    <span>Uploads & Downloads</span>
                  </div>
                  <p className="text-[11px] text-zinc-400">
                    Video/audio uploads and MP3/WAV/MP4 downloads work via standard browser file pickers — no special permission required.
                  </p>
                </div>
              </div>
              {permNote && <p className="text-xs text-violet-300">{permNote}</p>}
            </div>
          )}

          {/* STEP E: Final Readiness Verification */}
          {step === 'E' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-white">Step E – Final Verification & Readiness</h2>
                  <p className="text-xs text-zinc-400">
                    You can finish setup even if you connected only Gemini or only OpenAI GPT.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={loadConnectionAndUsage}
                  disabled={isLoadingStatus}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-violet-300/20 text-xs text-zinc-200 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingStatus ? 'animate-spin' : ''}`} />
                  Re-run Checks
                </button>
              </div>

              <div className="space-y-2">
                {(connStatus?.readinessSummary.checks || []).map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl bg-[#0d0915] border border-violet-300/12 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      {c.status === 'Connected' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-zinc-500 shrink-0" />
                      )}
                      <div>
                        <div className="font-semibold text-white">{c.label}</div>
                        <div className="text-[11px] text-zinc-400">{c.detail}</div>
                      </div>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-md border text-[10px] font-semibold ${statusBadgeClass(c.status)}`}>
                      {c.status}
                    </span>
                  </div>
                ))}
              </div>

              {readyBanner && (
                <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/40 p-4 text-center text-sm font-bold text-emerald-200">
                  Your ReelSuno Studio is Ready!
                </div>
              )}

              <button
                type="button"
                onClick={handleCompleteOnboarding}
                className="w-full min-h-[46px] rounded-xl bg-gradient-to-r from-violet-600 to-pink-600 text-white font-bold text-sm cursor-pointer"
              >
                {connStatus?.readinessSummary.canFinishSetup
                  ? 'Finish Setup & Open ReelSuno Studio'
                  : 'Continue to Studio Anyway (Limited AI Features)'}
              </button>
            </div>
          )}

          {/* Step Navigation Footer */}
          <div className="flex justify-between pt-3 border-t border-violet-300/10">
            <button
              type="button"
              disabled={activeStepIdx <= 0}
              onClick={() => setStep(wizardSteps[Math.max(0, activeStepIdx - 1)].id)}
              className="px-4 py-2 rounded-xl border border-violet-300/20 text-xs text-zinc-200 cursor-pointer disabled:opacity-40"
            >
              Previous
            </button>
            {activeStepIdx < wizardSteps.length - 1 && (
              <button
                type="button"
                onClick={() => setStep(wizardSteps[activeStepIdx + 1].id)}
                className="px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer"
              >
                Next Step
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
