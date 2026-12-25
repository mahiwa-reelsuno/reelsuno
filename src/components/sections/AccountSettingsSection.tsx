import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  LogOut,
  ShieldCheck,
  UserCircle2,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  ServerCapabilityStatus,
  StudioPreferences,
  UserProfileRecord,
  VideoDuration,
  VideoResolution,
} from '../../types/reel';
import {
  getConfiguredFirebaseProjectId,
  isStandaloneFirebaseConfigured,
  registerWithEmailNewFirebase,
  sendPasswordResetNewFirebase,
  signInWithEmailNewFirebase,
  signInWithGoogleNewFirebase,
  signOutNewFirebase,
  verifyFirebaseConnectivity,
} from '../../lib/firebaseOptional';

interface AccountSettingsSectionProps {
  firebaseUser: User | null;
  userProfile: UserProfileRecord | null;
  preferences: StudioPreferences;
  capabilities?: ServerCapabilityStatus;
  onUpdatePreferences: (prefs: StudioPreferences) => void;
}

export const AccountSettingsSection: React.FC<AccountSettingsSectionProps> = ({
  firebaseUser,
  userProfile,
  preferences,
  capabilities,
  onUpdatePreferences,
}) => {
  const [authMode, setAuthMode] = useState<'login' | 'signup' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [diagResult, setDiagResult] = useState<{
    authOk: boolean;
    firestoreOk: boolean;
    firestoreMessage: string;
    storageMessage: string;
  } | null>(null);

  const firebaseReady = isStandaloneFirebaseConfigured();
  const projectId = getConfiguredFirebaseProjectId() || 'reelsuno-e37d8';

  const handleGoogleLogin = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await signInWithGoogleNewFirebase();
      setNotice('Signed in with Google.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!email.trim()) {
      setError('Enter your email address.');
      return;
    }
    setBusy(true);
    try {
      if (authMode === 'login') {
        await signInWithEmailNewFirebase(email, password);
        setNotice('Signed in successfully.');
      } else if (authMode === 'signup') {
        await registerWithEmailNewFirebase(email, password, displayName);
        setNotice('Account created and signed in!');
      } else {
        await sendPasswordResetNewFirebase(email);
        setNotice('Password reset link sent to your email.');
      }
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication request failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    setError('');
    setNotice('');
    setDiagResult(null);
    await signOutNewFirebase();
    setNotice('Signed out cleanly. Local guest workspace loaded.');
  };

  const handleVerifyCloud = async () => {
    if (!firebaseUser) return;
    setBusy(true);
    setError('');
    try {
      const res = await verifyFirebaseConnectivity(firebaseUser.uid);
      setDiagResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not verify Firestore access.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5 min-w-0 max-w-3xl">
      <div className="pb-4 border-b border-violet-300/12">
        <h1 className="text-xl sm:text-2xl font-semibold text-white">
          Account Settings{' '}
          <span className="text-zinc-500 text-base font-normal">· अकाउंट और सेटिंग्स</span>
        </h1>
        <p className="text-xs sm:text-sm text-zinc-400 mt-1">
          Sign in with your ReelSuno Firebase account ({projectId}) to sync projects, favourites,
          assistant chats, and creative preferences. Server-managed AI models run securely on the
          backend without exposing API keys in the browser.
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-950/40 border border-rose-500/35 text-xs text-rose-200 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-950/35 border border-emerald-500/35 text-xs text-emerald-200 flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>{notice}</span>
        </div>
      )}

      {/* Firebase Auth Block */}
      <div className="p-5 rounded-2xl bg-[#120d1d] border border-violet-300/15 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <UserCircle2 className="w-5 h-5 text-violet-400" />
            <span>ReelSuno Account ({projectId})</span>
          </div>
          {!firebaseReady && (
            <span className="text-[11px] text-amber-300">Web API key not set in env</span>
          )}
        </div>

        {firebaseUser ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#0a0712] border border-violet-300/15 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white truncate">
                  {userProfile?.displayName || firebaseUser.displayName || 'ReelSuno Creator'}
                </div>
                <div className="text-xs text-zinc-400 truncate">{firebaseUser.email}</div>
                <div className="text-[10px] text-zinc-500 font-mono-num mt-0.5 truncate">
                  UID: {firebaseUser.uid}
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-rose-400/30 text-xs font-medium text-rose-200 hover:bg-rose-500/15 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={handleVerifyCloud}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-4 rounded-xl border border-violet-300/25 bg-[#161024] hover:bg-violet-500/15 text-xs font-medium text-violet-100 cursor-pointer disabled:opacity-50"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Verify Firestore Permissions</span>
              </button>
            </div>

            {diagResult && (
              <div className="p-3.5 rounded-xl bg-[#0a0712] border border-violet-300/15 space-y-1.5 text-xs">
                <div className={diagResult.firestoreOk ? 'text-emerald-300' : 'text-amber-300'}>
                  Firestore: {diagResult.firestoreMessage}
                </div>
                <div className="text-zinc-400">{diagResult.storageMessage}</div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <button
              type="button"
              disabled={busy || !firebaseReady}
              onClick={handleGoogleLogin}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-white hover:bg-zinc-100 text-zinc-900 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <span>Continue with Google</span>
            </button>

            <div className="flex items-center gap-2 text-[11px] text-zinc-500">
              <span className="flex-1 h-px bg-violet-300/12" />
              <span>or use email</span>
              <span className="flex-1 h-px bg-violet-300/12" />
            </div>

            <div className="flex gap-2 text-xs">
              {(['login', 'signup', 'reset'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setAuthMode(mode);
                    setError('');
                    setNotice('');
                  }}
                  className={`min-h-[34px] px-3 rounded-lg border cursor-pointer capitalize ${
                    authMode === mode
                      ? 'bg-violet-600/25 border-pink-400 text-white'
                      : 'bg-[#0a0712] border-violet-300/15 text-zinc-400 hover:text-white'
                  }`}
                >
                  {mode === 'login' ? 'Sign In' : mode === 'signup' ? 'Create Account' : 'Forgot Password'}
                </button>
              ))}
            </div>

            <form onSubmit={handleEmailSubmit} className="space-y-3 text-xs">
              {authMode === 'signup' && (
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your Name (optional)"
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#0a0712] border border-violet-300/20 text-zinc-100"
                />
              )}
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0a0712] border border-violet-300/20 text-zinc-100"
              />
              {authMode !== 'reset' && (
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#0a0712] border border-violet-300/20 text-zinc-100"
                />
              )}
              <button
                type="submit"
                disabled={busy || !firebaseReady}
                className="w-full min-h-[44px] rounded-xl bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {busy
                  ? 'Working...'
                  : authMode === 'login'
                    ? 'Sign In'
                    : authMode === 'signup'
                      ? 'Create ReelSuno Account'
                      : 'Send Password Reset Email'}
              </button>
            </form>

            {!firebaseReady && (
              <p className="text-[11px] text-amber-300/90 leading-relaxed">
                Firebase Auth requires <code>VITE_FIREBASE_API_KEY</code> in your environment for{' '}
                <code>{projectId}</code>. You can still build and export reels locally without
                signing in.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Studio Defaults */}
      <div className="p-5 rounded-2xl bg-[#120d1d] border border-violet-300/15 space-y-4">
        <h2 className="text-sm font-semibold text-white">Studio Defaults</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <label className="space-y-1.5">
            <span className="text-zinc-400">Default Video Resolution</span>
            <select
              value={preferences.defaultResolution}
              onChange={(e) =>
                onUpdatePreferences({
                  ...preferences,
                  defaultResolution: e.target.value as VideoResolution,
                })
              }
              className="w-full min-h-[40px] px-3 rounded-lg bg-[#0a0712] border border-violet-300/20 text-zinc-100"
            >
              <option value="1080p">1080p Full HD (1080×1920)</option>
              <option value="720p">720p Fast Mobile (720×1280)</option>
            </select>
          </label>
          <label className="space-y-1.5">
            <span className="text-zinc-400">Default Reel Duration</span>
            <select
              value={preferences.defaultDuration}
              onChange={(e) =>
                onUpdatePreferences({
                  ...preferences,
                  defaultDuration: Number(e.target.value) as VideoDuration,
                })
              }
              className="w-full min-h-[40px] px-3 rounded-lg bg-[#0a0712] border border-violet-300/20 text-zinc-100 font-mono-num"
            >
              <option value={15}>15 seconds</option>
              <option value={30}>30 seconds</option>
              <option value={45}>45 seconds</option>
              <option value={60}>60 seconds</option>
            </select>
          </label>
        </div>

        <div className="space-y-2.5 pt-1">
          <label className="flex items-center gap-2.5 text-xs text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={preferences.lowEndOptimization}
              onChange={(e) =>
                onUpdatePreferences({
                  ...preferences,
                  lowEndOptimization: e.target.checked,
                })
              }
              className="accent-violet-500"
            />
            <span>Low-end device optimization (lower frame rate during MP4 export to save memory)</span>
          </label>
          <label className="flex items-center gap-2.5 text-xs text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={preferences.showHindiTips}
              onChange={(e) =>
                onUpdatePreferences({
                  ...preferences,
                  showHindiTips: e.target.checked,
                })
              }
              className="accent-violet-500"
            />
            <span>Show Hindi/Hinglish helper hints</span>
          </label>
        </div>
      </div>

      {/* Honest AI Provider & Privacy Status */}
      <div className="p-4 rounded-2xl bg-[#120d1d] border border-violet-300/12 space-y-2 text-xs text-zinc-400 leading-relaxed">
        <div className="font-semibold text-zinc-200">AI Assistant &amp; Studio Engine Status</div>
        <div>
          • <strong className="text-zinc-200">Server AI Providers:</strong>{' '}
          {capabilities?.geminiConfigured || capabilities?.openaiConfigured
            ? [
                capabilities.geminiConfigured ? 'Google Gemini (active)' : null,
                capabilities.openaiConfigured ? 'OpenAI GPT (active)' : null,
              ]
                .filter(Boolean)
                .join(' · ')
            : 'No server AI provider active right now — studio rules, kinetic AI director, audio analysis, and MP4 export still run locally in your browser.'}
        </div>
        <div>
          • <strong className="text-zinc-200">Personal ChatGPT Account Sign-In:</strong>{' '}
          {capabilities?.chatgptOAuthNote ||
            'Not supported. Consumer ChatGPT Plus/Pro logins do not grant third-party API access; official OpenAI API or approved partner OAuth credentials are required on the server.'}
        </div>
      </div>
    </div>
  );
};
