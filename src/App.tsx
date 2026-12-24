import React, { useCallback, useEffect, useState } from 'react';
import {
  Brain,
  Film,
  FolderOpen,
  Layers,
  Menu,
  Mic,
  Music,
  Palette,
  Save,
  Settings,
  SlidersHorizontal,
  Sparkles,
  UserCircle2,
  Wand2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  AssistantChatMessage,
  CreativePreferencesState,
  DashboardSection,
  FavoriteShayariItem,
  PendingPreferenceProposal,
  ReelProject,
  RenderedDownloadItem,
  SavedAudioItem,
  ServerCapabilityStatus,
  StudioPreferences,
  UserFeedbackItem,
  UserProfileRecord,
} from './types/reel';
import {
  createBlankProject,
  createLabelledDemoProject,
} from './lib/sampleTemplates';
import {
  createDefaultCreativePreferences,
} from './lib/assistantEngine';
import {
  deleteFavoriteShayariLocal,
  deleteFeedbackLocal,
  deleteProjectLocal,
  deleteRenderedDownload,
  deleteSavedAudioLocal,
  listFavoriteShayariLocal,
  listFeedbackLocal,
  listProjectsLocal,
  listRenderedDownloads,
  listSavedAudioLocal,
  loadAssistantHistoryLocal,
  loadCreativePreferencesLocal,
  loadStudioPreferences,
  resetCreativePreferencesLocal,
  saveAssistantHistoryLocal,
  saveAudioLocal,
  saveCreativePreferencesLocal,
  saveFeedbackLocal,
  saveProjectLocal,
  saveStudioPreferences,
} from './lib/storageDb';
import {
  deleteFavoriteShayariFromCloud,
  deleteFeedbackFromCloud,
  deleteProjectFromCloudFirestore,
  deleteSavedAudioFromCloud,
  ensureUserProfileInFirestore,
  fetchCreativePreferencesFromCloud,
  fetchFavoriteShayariFromCloud,
  fetchFeedbackFromCloud,
  fetchProjectsFromCloudFirestore,
  isStandaloneFirebaseConfigured,
  subscribeToFirebaseAuth,
  syncCreativePreferencesToCloud,
  syncFeedbackToCloud,
  syncProjectToCloudFirestore,
  syncSavedAudioMetadataToCloud,
} from './lib/firebaseOptional';
import { VerticalReelPreview } from './components/VerticalReelPreview';
import { ShayariVisualMakerSection } from './components/sections/ShayariVisualMakerSection';
import { CreativeAssistantSection } from './components/sections/CreativeAssistantSection';
import { MusicAudioStudioSection } from './components/sections/MusicAudioStudioSection';
import { VoiceUploadStudioSection } from './components/sections/VoiceUploadStudioSection';
import { EffectsLibrarySection } from './components/sections/EffectsLibrarySection';
import { KineticDirectorSection } from './components/sections/KineticDirectorSection';
import {
  LearningPreferencesSection,
  type SyncBadgeState,
} from './components/sections/LearningPreferencesSection';
import { AccountSettingsSection } from './components/sections/AccountSettingsSection';
import { MyProjectsSection } from './components/sections/MyProjectsSection';
import { MyDownloadsSection } from './components/sections/MyDownloadsSection';
import { MyAudioSection } from './components/sections/MyAudioSection';
import { FavoriteShayariSection } from './components/sections/FavoriteShayariSection';
import { Step7VideoEditor } from './components/steps/Step7VideoEditor';
import { Step8ExportDownload } from './components/steps/Step8ExportDownload';

type StudioPanelMode = 'default' | 'timeline' | 'export';

const NAV_ITEMS: Array<{
  id: DashboardSection;
  label: string;
  hindi: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'assistant', label: 'My AI Creative Assistant', hindi: 'क्रिएटिव असिस्टेंट', icon: Sparkles },
  { id: 'maker', label: 'Shayari Visual Maker', hindi: 'शायरी रील मेकर', icon: Film },
  { id: 'kinetic', label: 'Kinetic AI Director', hindi: 'काइनेटिक डायरेक्टर', icon: Wand2 },
  { id: 'music', label: 'Music & Audio Studio', hindi: 'म्यूज़िक स्टूडियो', icon: Music },
  { id: 'voice', label: 'Voice Upload Studio', hindi: 'आवाज़ स्टूडियो', icon: Mic },
  { id: 'projects', label: 'My Reel Projects', hindi: 'मेरे प्रोजेक्ट्स', icon: FolderOpen },
  { id: 'learning', label: 'My Learning Preferences', hindi: 'मेरी पसंद मेमोरी', icon: Brain },
  { id: 'library', label: 'Background & Effects', hindi: 'बैकग्राउंड व इफ़ेक्ट्स', icon: Palette },
  { id: 'account', label: 'Account Settings', hindi: 'अकाउंट सेटिंग्स', icon: Settings },
];

export default function App() {
  const [activeSection, setActiveSection] = useState<DashboardSection>('maker');
  const [projectsSubTab, setProjectsSubTab] = useState<'projects' | 'downloads' | 'audio' | 'favorites'>('projects');
  const [studioPanelMode, setStudioPanelMode] = useState<StudioPanelMode>('default');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [studioPrefs, setStudioPrefs] = useState<StudioPreferences>(() => loadStudioPreferences());
  const [project, setProject] = useState<ReelProject>(() => createLabelledDemoProject());
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const [projects, setProjects] = useState<ReelProject[]>([]);
  const [downloads, setDownloads] = useState<RenderedDownloadItem[]>([]);
  const [savedAudio, setSavedAudio] = useState<SavedAudioItem[]>([]);
  const [favorites, setFavorites] = useState<FavoriteShayariItem[]>([]);

  const [creativePrefs, setCreativePrefs] = useState<CreativePreferencesState>(() =>
    createDefaultCreativePreferences()
  );
  const [assistantHistory, setAssistantHistory] = useState<AssistantChatMessage[]>([]);
  const [feedbackList, setFeedbackList] = useState<UserFeedbackItem[]>([]);
  const [prefsSyncState, setPrefsSyncState] = useState<SyncBadgeState>('local-only');
  const [prefsLastSyncedAt, setPrefsLastSyncedAt] = useState<string | null>(null);
  const [prefsSyncError, setPrefsSyncError] = useState<string>('');

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfileRecord | null>(null);
  const [capabilities, setCapabilities] = useState<ServerCapabilityStatus>({
    mp3EncoderAvailable: false,
    imageSearchConfigured: false,
  });
  const [toast, setToast] = useState<string>('');

  const flashToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2800);
  }, []);

  // Load server capability flags (no LLM fields)
  useEffect(() => {
    fetch('/api/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data === 'object') {
          setCapabilities({
            mp3EncoderAvailable: Boolean(data.mp3EncoderAvailable),
            ffmpegVideoAvailable: Boolean(data.ffmpegVideoAvailable),
            ffprobeAvailable: Boolean(data.ffprobeAvailable),
            maxVideoUploadMb: typeof data.maxVideoUploadMb === 'number' ? data.maxVideoUploadMb : undefined,
            imageSearchConfigured: Boolean(data.imageSearchConfigured),
          });
        }
      })
      .catch(() => undefined);
  }, []);

  // Load local library items on mount
  useEffect(() => {
    Promise.all([
      listProjectsLocal().catch(() => []),
      listRenderedDownloads().catch(() => []),
      listSavedAudioLocal().catch(() => []),
      listFavoriteShayariLocal().catch(() => []),
    ]).then(([projs, dls, aud, favs]) => {
      setProjects(projs);
      if (projs.length > 0) setProject(projs[0]);
      setDownloads(dls);
      setSavedAudio(aud);
      setFavorites(favs);
    });
  }, []);

  // Load UID-isolated creative preferences, assistant history, and feedback
  const loadScopedUserData = useCallback(async (uid: string | null) => {
    const [prefs, hist, fb] = await Promise.all([
      loadCreativePreferencesLocal(uid),
      loadAssistantHistoryLocal(uid),
      listFeedbackLocal(uid),
    ]);
    setCreativePrefs(prefs);
    setAssistantHistory(hist);
    setFeedbackList(fb);

    if (!uid) {
      setPrefsSyncState('local-only');
      setPrefsLastSyncedAt(null);
      setPrefsSyncError('');
      return;
    }

    setPrefsSyncError('');
    try {
      const [cloudPrefs, cloudFeedback] = await Promise.all([
        fetchCreativePreferencesFromCloud(uid),
        fetchFeedbackFromCloud(uid),
      ]);

      if (cloudPrefs) {
        const merged: CreativePreferencesState = {
          ...prefs,
          ...cloudPrefs,
          id: 'default',
          savedEntries: Array.isArray(cloudPrefs.savedEntries)
            ? cloudPrefs.savedEntries
            : prefs.savedEntries,
        };
        setCreativePrefs(merged);
        await saveCreativePreferencesLocal(merged, uid);
      }

      if (cloudFeedback.length > 0) {
        const byId = new Map<string, UserFeedbackItem>();
        for (const item of fb) byId.set(item.id, item);
        for (const item of cloudFeedback) {
          byId.set(item.id, item);
          await saveFeedbackLocal(item, uid).catch(() => undefined);
        }
        const mergedFb = Array.from(byId.values()).sort((a, b) =>
          b.createdAt.localeCompare(a.createdAt)
        );
        setFeedbackList(mergedFb);
      }

      if (cloudPrefs) {
        setPrefsSyncState('synced');
        setPrefsLastSyncedAt(cloudPrefs.updatedAt || new Date().toISOString());
      } else {
        setPrefsSyncState('unsynced');
        setPrefsLastSyncedAt(null);
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Missing or insufficient permissions while loading cloud preferences.';
      setPrefsSyncState('error');
      setPrefsSyncError(msg);
    }
  }, []);

  // Firebase Auth subscription
  useEffect(() => {
    const unsub = subscribeToFirebaseAuth(async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setUserProfile(null);
        await loadScopedUserData(null);
        return;
      }
      try {
        const profile = await ensureUserProfileInFirestore(user);
        setUserProfile(profile);
      } catch {
        setUserProfile(null);
      }
      await loadScopedUserData(user.uid);
      try {
        const [cloudProjs, cloudFavs] = await Promise.all([
          fetchProjectsFromCloudFirestore(),
          fetchFavoriteShayariFromCloud(),
        ]);
        if (cloudProjs.length > 0) {
          setProjects((prev) => {
            const byId = new Map(prev.map((p) => [p.id, p]));
            cloudProjs.forEach((cp) => {
              if (!byId.has(cp.id)) byId.set(cp.id, cp);
            });
            return Array.from(byId.values()).sort((a, b) =>
              b.updatedAt.localeCompare(a.updatedAt)
            );
          });
        }
        if (cloudFavs.length > 0) {
          setFavorites((prev) => {
            const byId = new Map(prev.map((f) => [f.id, f]));
            cloudFavs.forEach((cf) => {
              if (!byId.has(cf.id)) byId.set(cf.id, cf);
            });
            return Array.from(byId.values()).sort((a, b) =>
              b.createdAt.localeCompare(a.createdAt)
            );
          });
        }
      } catch {
        // Silently keep local data if Firestore rules aren't deployed yet
      }
    });
    return () => unsub();
  }, [loadScopedUserData]);

  // Persist current project changes locally (debounced)
  const updateProject = useCallback((updater: (prev: ReelProject) => ReelProject) => {
    setProject((prev) => {
      const next = updater(prev);
      return {
        ...next,
        isDemo: false,
        updatedAt: new Date().toISOString(),
      };
    });
  }, []);

  const handleSaveCurrentProject = useCallback(async () => {
    const updated: ReelProject = {
      ...project,
      isDemo: false,
      updatedAt: new Date().toISOString(),
    };
    await saveProjectLocal(updated);
    setProjects((prev) => {
      const rest = prev.filter((p) => p.id !== updated.id);
      return [updated, ...rest];
    });
    flashToast('Project saved locally.');
  }, [project, flashToast]);

  const handleUpdateStudioPrefs = useCallback((next: StudioPreferences) => {
    setStudioPrefs(next);
    saveStudioPreferences(next);
  }, []);

  const handleUpdateCreativePrefs = useCallback(
    (updater: (prev: CreativePreferencesState) => CreativePreferencesState) => {
      setCreativePrefs((prev) => {
        const next = {
          ...updater(prev),
          id: 'default' as const,
          updatedAt: new Date().toISOString(),
        };
        saveCreativePreferencesLocal(next, firebaseUser?.uid).catch(() => undefined);
        return next;
      });
      setPrefsSyncError('');
      setPrefsSyncState(firebaseUser ? 'unsynced' : 'local-only');
    },
    [firebaseUser]
  );

  const handleApproveProposal = useCallback(
    (proposal: PendingPreferenceProposal) => {
      handleUpdateCreativePrefs((prev) => {
        const newEntry = {
          id: `pref-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          ...proposal.entry,
          approvedAt: new Date().toISOString(),
        };
        const mergedEmotionEffects = {
          ...(prev.emotionEffects || {}),
          ...(proposal.updates.emotionEffects || {}),
        };
        return {
          ...prev,
          ...proposal.updates,
          emotionEffects: mergedEmotionEffects,
          savedEntries: [newEntry, ...prev.savedEntries].slice(0, 80),
        };
      });
      flashToast(`Saved preference: ${proposal.label}`);
    },
    [handleUpdateCreativePrefs, flashToast]
  );

  const handleDeletePrefEntry = useCallback(
    (entryId: string) => {
      handleUpdateCreativePrefs((prev) => ({
        ...prev,
        savedEntries: prev.savedEntries.filter((e) => e.id !== entryId),
      }));
    },
    [handleUpdateCreativePrefs]
  );

  const handleResetCreativeMemory = useCallback(async () => {
    const fresh = await resetCreativePreferencesLocal(firebaseUser?.uid);
    setCreativePrefs(fresh);
    setPrefsSyncError('');
    if (!firebaseUser) {
      setPrefsSyncState('local-only');
      setPrefsLastSyncedAt(null);
      return;
    }
    setPrefsSyncState('syncing');
    try {
      const res = await syncCreativePreferencesToCloud(firebaseUser.uid, fresh);
      setPrefsLastSyncedAt(res.syncedAt);
      setPrefsSyncState('synced');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Memory reset locally, but failed to update your Firebase account.';
      setPrefsSyncState('error');
      setPrefsSyncError(msg);
      throw new Error(msg);
    }
  }, [firebaseUser]);

  const handleSyncCreativePrefsCloud = useCallback(async () => {
    if (!firebaseUser) {
      setPrefsSyncState('local-only');
      throw new Error('Sign in first to sync preferences to your account.');
    }
    setPrefsSyncState('syncing');
    setPrefsSyncError('');
    try {
      const res = await syncCreativePreferencesToCloud(firebaseUser.uid, creativePrefs);
      for (const item of feedbackList) {
        await syncFeedbackToCloud(firebaseUser.uid, item);
      }
      setPrefsLastSyncedAt(res.syncedAt);
      setPrefsSyncState('synced');
      setPrefsSyncError('');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Failed to sync preferences to your Firebase account.';
      setPrefsSyncState('error');
      setPrefsSyncError(msg);
      throw new Error(msg);
    }
  }, [firebaseUser, creativePrefs, feedbackList]);

  const handleImportCreativePreferences = useCallback(
    async (nextPrefs: CreativePreferencesState, nextFeedback: UserFeedbackItem[]) => {
      await saveCreativePreferencesLocal(nextPrefs, firebaseUser?.uid);
      for (const item of nextFeedback) {
        await saveFeedbackLocal(item, firebaseUser?.uid);
      }
      setCreativePrefs(nextPrefs);
      setFeedbackList(nextFeedback);
      setPrefsSyncError('');
      setPrefsSyncState(firebaseUser ? 'unsynced' : 'local-only');
      flashToast(
        firebaseUser
          ? 'Imported locally. Click Sync to Account to save to Firebase.'
          : 'Imported preferences to local browser storage.'
      );
    },
    [firebaseUser, flashToast]
  );

  const handleHistoryChange = useCallback(
    (messages: AssistantChatMessage[]) => {
      setAssistantHistory(messages);
      saveAssistantHistoryLocal(messages, firebaseUser?.uid).catch(() => undefined);
    },
    [firebaseUser?.uid]
  );

  const handleSubmitFeedback = useCallback(
    (item: UserFeedbackItem) => {
      setFeedbackList((prev) => [item, ...prev]);
      saveFeedbackLocal(item, firebaseUser?.uid).catch(() => undefined);
      if (firebaseUser) {
        setPrefsSyncState('unsynced');
        syncFeedbackToCloud(firebaseUser.uid, item).catch((err) => {
          const msg =
            err instanceof Error
              ? err.message
              : 'Feedback saved locally, but cloud sync failed.';
          setPrefsSyncState('error');
          setPrefsSyncError(msg);
        });
      }
      flashToast('Feedback saved to your learning memory.');
    },
    [firebaseUser, flashToast]
  );

  const handleDeleteFeedback = useCallback(
    async (feedbackId: string) => {
      await deleteFeedbackLocal(feedbackId);
      setFeedbackList((prev) => prev.filter((f) => f.id !== feedbackId));
      if (firebaseUser) {
        try {
          await deleteFeedbackFromCloud(firebaseUser.uid, feedbackId);
        } catch (err) {
          const msg =
            err instanceof Error
              ? err.message
              : 'Feedback removed locally, but cloud deletion failed.';
          setPrefsSyncState('error');
          setPrefsSyncError(msg);
        }
      }
    },
    [firebaseUser]
  );

  const handleSaveAudioItem = useCallback(
    async (item: SavedAudioItem) => {
      await saveAudioLocal(item);
      setSavedAudio((prev) => [item, ...prev]);
      if (firebaseUser) {
        await syncSavedAudioMetadataToCloud(item).catch(() => undefined);
      }
    },
    [firebaseUser]
  );

  const handleNavigate = (section: DashboardSection) => {
    if (section === 'downloads' || section === 'audio' || section === 'favorites') {
      setActiveSection('projects');
      setProjectsSubTab(section);
    } else {
      setActiveSection(section);
    }
    setStudioPanelMode('default');
    setMobileMenuOpen(false);
  };

  const showPreview =
    ['maker', 'kinetic', 'assistant', 'music', 'voice', 'library'].includes(activeSection) ||
    studioPanelMode !== 'default';

  const currentNavMeta = NAV_ITEMS.find((n) => n.id === activeSection) || NAV_ITEMS[1];

  return (
    <div className="min-h-screen bg-[#08050f] text-zinc-100 flex flex-col lg:flex-row overflow-x-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 xl:w-72 shrink-0 bg-[#0d0817] border-r border-violet-300/10 sticky top-0 h-screen">
        <div className="p-5 border-b border-violet-300/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-600 via-pink-500 to-amber-400 flex items-center justify-center text-white font-bold text-sm shadow-lg shadow-pink-500/20">
              RS
            </div>
            <div className="min-w-0">
              <div className="text-base font-bold text-white tracking-tight">ReelSuno</div>
              <div className="text-[10px] text-pink-300/90 truncate">
                Apni Shayari, Apni Awaaz, Apni Reel.
              </div>
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id && studioPanelMode === 'default';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-violet-600/30 to-pink-600/20 border border-pink-400/35 text-white'
                    : 'text-zinc-400 hover:text-white hover:bg-violet-500/10 border border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-pink-300' : 'text-zinc-400'}`} />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{item.label}</div>
                  <div className="text-[10px] text-zinc-500 truncate">{item.hindi}</div>
                </div>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-violet-300/10 space-y-2">
          <button
            type="button"
            onClick={() => setStudioPanelMode('export')}
            className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 text-xs font-semibold text-white cursor-pointer"
          >
            <Film className="w-4 h-4" />
            <span>Export 9:16 Video</span>
          </button>
          <button
            type="button"
            onClick={() => handleNavigate('account')}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-[#130d21] border border-violet-300/12 text-xs text-zinc-300 hover:text-white cursor-pointer"
          >
            <UserCircle2 className="w-4 h-4 text-violet-400 shrink-0" />
            <span className="truncate">
              {firebaseUser ? userProfile?.displayName || firebaseUser.email : 'Sign In / Guest Mode'}
            </span>
          </button>
        </div>
      </aside>

      {/* Mobile Header + Slide Drawer */}
      <header className="lg:hidden sticky top-0 z-30 bg-[#0d0817]/95 backdrop-blur border-b border-violet-300/12 px-3.5 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-violet-300/20 text-zinc-200"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
          <div className="min-w-0">
            <div className="text-sm font-bold text-white leading-tight">ReelSuno</div>
            <div className="text-[10px] text-zinc-400 truncate">{currentNavMeta.label}</div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleSaveCurrentProject}
            aria-label="Save project"
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-violet-300/20 text-zinc-200"
          >
            <Save className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setStudioPanelMode('export')}
            className="min-h-[36px] px-3 rounded-lg bg-gradient-to-r from-violet-600 to-pink-600 text-[11px] font-semibold text-white"
          >
            Export
          </button>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-40 bg-black/70" onClick={() => setMobileMenuOpen(false)}>
          <nav
            className="w-72 max-w-[85vw] h-full bg-[#0d0817] border-r border-violet-300/15 p-3 space-y-1 overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-2 pb-3 mb-2 border-b border-violet-300/10 flex items-center justify-between">
              <div>
                <div className="text-base font-bold text-white">ReelSuno</div>
                <div className="text-[10px] text-pink-300">Apni Shayari, Apni Awaaz, Apni Reel.</div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-zinc-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left ${
                    active
                      ? 'bg-violet-600/25 border border-pink-400/35 text-white'
                      : 'text-zinc-300 hover:bg-violet-500/10 border border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4 text-pink-300 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{item.label}</div>
                    <div className="text-[10px] text-zinc-500">{item.hindi}</div>
                  </div>
                </button>
              );
            })}
          </nav>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Desktop Top Action Bar */}
        <div className="hidden lg:flex items-center justify-between gap-3 px-6 py-3 border-b border-violet-300/10 bg-[#0b0714]/80 sticky top-0 z-20 backdrop-blur">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs text-zinc-500">Active Reel:</span>
            <input
              type="text"
              value={project.title}
              onChange={(e) => updateProject((prev) => ({ ...prev, title: e.target.value }))}
              aria-label="Project title"
              className="bg-transparent border-b border-transparent hover:border-violet-300/25 focus:border-pink-400 focus:outline-none text-sm font-semibold text-white min-w-[180px] max-w-[320px] truncate"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                setStudioPanelMode((m) => (m === 'timeline' ? 'default' : 'timeline'))
              }
              className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 rounded-lg border text-xs font-medium cursor-pointer ${
                studioPanelMode === 'timeline'
                  ? 'bg-violet-600/25 border-pink-400 text-white'
                  : 'border-violet-300/20 bg-[#140e22] text-zinc-200 hover:bg-violet-500/15'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Timeline</span>
            </button>
            <button
              type="button"
              onClick={handleSaveCurrentProject}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 rounded-lg border border-violet-300/20 bg-[#140e22] hover:bg-violet-500/15 text-xs font-medium text-zinc-200 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save</span>
            </button>
            <button
              type="button"
              onClick={() => setStudioPanelMode('export')}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3.5 rounded-lg bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 text-xs font-semibold text-white cursor-pointer"
            >
              <Film className="w-3.5 h-3.5" />
              <span>Export</span>
            </button>
          </div>
        </div>

        <main className="flex-1 p-4 sm:p-5 lg:p-6 min-w-0">
          <div
            className={`grid gap-6 min-w-0 ${
              showPreview
                ? 'grid-cols-1 xl:grid-cols-[minmax(0,1fr)_330px] 2xl:grid-cols-[minmax(0,1fr)_360px]'
                : 'grid-cols-1'
            }`}
          >
            {/* Primary Section Column */}
            <div className="min-w-0 space-y-5">
              {studioPanelMode === 'export' ? (
                <Step8ExportDownload
                  project={project}
                  lowEndOptimization={studioPrefs.lowEndOptimization}
                  showHindiTips={studioPrefs.showHindiTips}
                  onChange={updateProject}
                  onPrevStep={() => setStudioPanelMode('default')}
                  onDownloadSaved={(item) => setDownloads((prev) => [item, ...prev])}
                />
              ) : studioPanelMode === 'timeline' ? (
                <Step7VideoEditor
                  project={project}
                  showHindiTips={studioPrefs.showHindiTips}
                  currentTime={currentTime}
                  isPlaying={isPlaying}
                  onTimeChange={setCurrentTime}
                  onPlayingChange={setIsPlaying}
                  onChange={updateProject}
                  onPrevStep={() => setStudioPanelMode('default')}
                  onProceedToRender={() => setStudioPanelMode('export')}
                />
              ) : activeSection === 'maker' ? (
                <ShayariVisualMakerSection
                  project={project}
                  onUpdateProject={updateProject}
                  preferences={creativePrefs}
                  onJumpToExport={() => setStudioPanelMode('export')}
                  onOpenMusic={() => handleNavigate('music')}
                  onOpenVoice={() => handleNavigate('voice')}
                  onOpenAssistant={() => handleNavigate('assistant')}
                />
              ) : activeSection === 'assistant' ? (
                <CreativeAssistantSection
                  project={project}
                  onUpdateProject={updateProject}
                  preferences={creativePrefs}
                  onApproveProposal={handleApproveProposal}
                  history={assistantHistory}
                  onHistoryChange={handleHistoryChange}
                  onSubmitFeedback={handleSubmitFeedback}
                  onOpenMaker={() => handleNavigate('maker')}
                />
              ) : activeSection === 'music' ? (
                <MusicAudioStudioSection
                  project={project}
                  onUpdateProject={updateProject}
                  onOpenMaker={() => handleNavigate('maker')}
                />
              ) : activeSection === 'voice' ? (
                <VoiceUploadStudioSection
                  project={project}
                  onUpdateProject={updateProject}
                  onSaveAudioItem={handleSaveAudioItem}
                  onOpenMaker={() => handleNavigate('maker')}
                  onOpenMusic={() => handleNavigate('music')}
                />
              ) : activeSection === 'library' ? (
                <EffectsLibrarySection
                  project={project}
                  imageSearchConfigured={capabilities.imageSearchConfigured}
                  onUpdateProject={updateProject}
                  onOpenMaker={() => handleNavigate('maker')}
                />
              ) : activeSection === 'kinetic' ? (
                <KineticDirectorSection
                  project={project}
                  currentTime={currentTime}
                  isPlaying={isPlaying}
                  onTimeChange={setCurrentTime}
                  onPlayingChange={setIsPlaying}
                  onUpdateProject={updateProject}
                  onOpenMusic={() => handleNavigate('music')}
                  onOpenVoice={() => handleNavigate('voice')}
                  onJumpToExport={() => setStudioPanelMode('export')}
                />
              ) : activeSection === 'learning' ? (
                <LearningPreferencesSection
                  preferences={creativePrefs}
                  feedbackList={feedbackList}
                  signedInEmail={firebaseUser?.email || null}
                  syncState={prefsSyncState}
                  lastSyncedAt={prefsLastSyncedAt}
                  syncError={prefsSyncError}
                  onUpdatePreferences={handleUpdateCreativePrefs}
                  onDeleteEntry={handleDeletePrefEntry}
                  onResetMemory={handleResetCreativeMemory}
                  onDeleteFeedback={handleDeleteFeedback}
                  onSyncCloud={handleSyncCreativePrefsCloud}
                  onImportPreferences={handleImportCreativePreferences}
                />
              ) : activeSection === 'account' ? (
                <AccountSettingsSection
                  firebaseUser={firebaseUser}
                  userProfile={userProfile}
                  preferences={studioPrefs}
                  onUpdatePreferences={handleUpdateStudioPrefs}
                />
              ) : (
                <div className="space-y-5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 border-b border-violet-300/12 pb-3">
                    {(
                      [
                        { id: 'projects', label: `Saved Projects (${projects.length})` },
                        { id: 'downloads', label: `Rendered Videos (${downloads.length})` },
                        { id: 'audio', label: `My Audio (${savedAudio.length})` },
                        { id: 'favorites', label: `Favourite Shayari (${favorites.length})` },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setProjectsSubTab(tab.id)}
                        className={`min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-medium border cursor-pointer ${
                          projectsSubTab === tab.id
                            ? 'bg-violet-600/25 border-pink-400 text-white'
                            : 'bg-[#120d1d] border-violet-300/15 text-zinc-400 hover:text-white'
                        }`}
                      >
                        <Layers className="w-3.5 h-3.5" />
                        <span>{tab.label}</span>
                      </button>
                    ))}
                  </div>

                  {projectsSubTab === 'projects' && (
                    <MyProjectsSection
                      projects={projects}
                      activeProjectId={project.id}
                      firebaseConfigured={isStandaloneFirebaseConfigured()}
                      firebaseUser={firebaseUser}
                      onOpenProject={(p) => {
                        setProject(p);
                        setCurrentTime(0);
                        setActiveSection('maker');
                        setStudioPanelMode('default');
                      }}
                      onCreateNewBlank={() => {
                        const blank = createBlankProject(
                          studioPrefs.defaultResolution,
                          studioPrefs.defaultDuration
                        );
                        setProject(blank);
                        setCurrentTime(0);
                        setActiveSection('maker');
                        setStudioPanelMode('default');
                      }}
                      onLoadDemoProject={() => {
                        const demo = createLabelledDemoProject();
                        setProject(demo);
                        setCurrentTime(0);
                        setActiveSection('maker');
                        setStudioPanelMode('default');
                      }}
                      onDuplicateProject={async (p) => {
                        const copy: ReelProject = {
                          ...p,
                          id: crypto.randomUUID(),
                          title: `${p.title} (Copy)`,
                          createdAt: new Date().toISOString(),
                          updatedAt: new Date().toISOString(),
                        };
                        await saveProjectLocal(copy);
                        setProjects((prev) => [copy, ...prev]);
                      }}
                      onDeleteProject={async (id) => {
                        await deleteProjectLocal(id);
                        setProjects((prev) => prev.filter((p) => p.id !== id));
                        if (firebaseUser) {
                          await deleteProjectFromCloudFirestore(id).catch(() => undefined);
                        }
                      }}
                      onSyncProjectToFirebase={async (p) => {
                        await syncProjectToCloudFirestore(p);
                      }}
                    />
                  )}

                  {projectsSubTab === 'downloads' && (
                    <MyDownloadsSection
                      downloads={downloads}
                      onDeleteDownload={async (id) => {
                        await deleteRenderedDownload(id);
                        setDownloads((prev) => prev.filter((d) => d.id !== id));
                      }}
                      onGoToCreator={() => setStudioPanelMode('export')}
                    />
                  )}

                  {projectsSubTab === 'audio' && (
                    <MyAudioSection
                      audioItems={savedAudio}
                      activeAudioDataUrl={project.voiceover.audioDataUrl}
                      onAttachToReel={(item) => {
                        updateProject((prev) => ({
                          ...prev,
                          voiceover: {
                            ...prev.voiceover,
                            source: 'uploaded',
                            label: item.title,
                            audioDataUrl: item.audioDataUrl,
                            durationSec: item.durationSec,
                            speed: item.speed || 1,
                            volume: 100,
                          },
                        }));
                        flashToast(`Attached "${item.title}" to active reel.`);
                      }}
                      onDeleteAudio={async (id) => {
                        await deleteSavedAudioLocal(id);
                        setSavedAudio((prev) => prev.filter((a) => a.id !== id));
                        if (firebaseUser) {
                          await deleteSavedAudioFromCloud(id).catch(() => undefined);
                        }
                      }}
                      onGoToVoiceStudio={() => handleNavigate('voice')}
                    />
                  )}

                  {projectsSubTab === 'favorites' && (
                    <FavoriteShayariSection
                      items={favorites}
                      onOpenInReelCreator={(fav) => {
                        updateProject((prev) => ({
                          ...prev,
                          title: fav.title,
                          theme: fav.theme,
                          shayariText: fav.shayariText,
                          caption: fav.caption,
                          hashtags: fav.hashtags,
                        }));
                        setActiveSection('maker');
                      }}
                      onSendToVoiceStudio={(fav) => {
                        updateProject((prev) => ({
                          ...prev,
                          shayariText: fav.shayariText,
                        }));
                        setActiveSection('voice');
                      }}
                      onDeleteFavorite={async (id) => {
                        await deleteFavoriteShayariLocal(id);
                        setFavorites((prev) => prev.filter((f) => f.id !== id));
                        if (firebaseUser) {
                          await deleteFavoriteShayariFromCloud(id).catch(() => undefined);
                        }
                      }}
                      onGoToShayariStudio={() => handleNavigate('maker')}
                    />
                  )}
                </div>
              )}
            </div>

            {/* Live Vertical 9:16 Preview Column */}
            {showPreview && (
              <div className="xl:sticky xl:top-20 xl:self-start">
                <VerticalReelPreview
                  project={project}
                  currentTime={currentTime}
                  onTimeChange={setCurrentTime}
                  isPlaying={isPlaying}
                  onPlayingChange={setIsPlaying}
                  onJumpToExport={() => setStudioPanelMode('export')}
                />
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Transient Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 px-4 py-2.5 rounded-xl bg-violet-950/95 border border-pink-400/40 text-xs font-medium text-white shadow-xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
