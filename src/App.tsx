import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import {
  Brain,
  Film,
  FolderOpen,
  Home,
  Layers,
  Loader2,
  Menu,
  Mic,
  Music,
  Palette,
  Save,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UserCircle2,
  Wand2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  AssistantChatMessage,
  AssistantConversation,
  AssistantShayariDraft,
  CreativePreferencesState,
  DashboardSection,
  FavoriteShayariItem,
  GlobalCreativeIntelligence,
  IndividualCreativeMemory,
  LearningEventType,
  LearningSessionEvent,
  PendingPreferenceProposal,
  ReelProject,
  RenderedDownloadItem,
  SavedAudioItem,
  SavedMusicTrackItem,
  ServerCapabilityStatus,
  StudioPreferences,
  UserFeedbackItem,
  UserProfileRecord,
} from './types/reel';
import {
  ORIGINAL_STARTER_SHAYARI,
  createBlankProject,
  createLabelledDemoProject,
} from './lib/sampleTemplates';
import {
  type ActionExpectation,
  type VerifiedActionResult,
  buildNewReelDraftFromShayari,
  createDefaultCreativePreferences,
  executeAndVerifyProjectUpdate,
} from './lib/assistantEngine';
import {
  ROYALTY_FREE_LIBRARY,
  synthesizeLibraryMusicBuffer,
} from './lib/musicEngine';
import {
  applyLearningEventToGlobalIntelligence,
  applyLearningEventToIndividualMemory,
  buildLearningEventFromProject,
  createDefaultGlobalIntelligence,
  createDefaultIndividualMemory,
  isVerifiedOwnerAccount,
} from './lib/learningEngine';
import {
  deleteAssistantConversationLocal,
  deleteFavoriteShayariLocal,
  deleteFeedbackLocal,
  deleteProjectLocal,
  deleteRenderedDownload,
  deleteSavedAudioLocal,
  deleteSavedMusicTrackLocal,
  enqueuePendingLearningEventLocal,
  hasPrefsPendingSyncLocal,
  listAssistantConversationsLocal,
  listFavoriteShayariLocal,
  listFeedbackLocal,
  listPendingLearningEventsLocal,
  listProjectsLocal,
  listRenderedDownloads,
  listSavedAudioLocal,
  listSavedMusicTracksLocal,
  loadCreativePreferencesRecordLocal,
  loadGlobalIntelligenceCacheLocal,
  loadIndividualCreativeMemoryLocal,
  loadStudioPreferences,
  markMusicTrackUsedLocal,
  markPrefsPendingSyncLocal,
  removePendingLearningEventLocal,
  resetCreativePreferencesLocal,
  saveAssistantConversationLocal,
  saveAudioLocal,
  saveCreativePreferencesLocal,
  saveFeedbackLocal,
  saveGlobalIntelligenceCacheLocal,
  saveIndividualCreativeMemoryLocal,
  saveMusicTrackLocal,
  saveProjectLocal,
  saveStudioPreferences,
  toggleFavoriteMusicTrackLocal,
} from './lib/storageDb';
import {
  FRIENDLY_SYNC_PENDING_HI,
  deleteAssistantConversationFromCloud,
  deleteFavoriteShayariFromCloud,
  deleteFeedbackFromCloud,
  deleteProjectFromCloudFirestore,
  deleteSavedAudioFromCloud,
  ensureUserProfileInFirestore,
  extractDeveloperSyncDetail,
  fetchAssistantConversationsFromCloud,
  fetchCreativePreferencesFromCloud,
  fetchFavoriteShayariFromCloud,
  fetchFeedbackFromCloud,
  fetchGlobalCreativeIntelligenceFromCloud,
  fetchIndividualCreativeMemoryFromCloud,
  fetchProjectsFromCloudFirestore,
  flushSanitizedEventsToGlobalIntelligenceCloud,
  isStandaloneFirebaseConfigured,
  publishOwnerDashboardSnapshotCloud,
  recordSanitizedLearningEventToCloud,
  resolveCreativePreferencesConflict,
  subscribeToFirebaseAuth,
  syncAssistantConversationToCloud,
  syncCreativePreferencesToCloud,
  syncFeedbackToCloud,
  syncIndividualCreativeMemoryToCloud,
  syncProjectToCloudFirestore,
  syncSavedAudioMetadataToCloud,
  syncSavedMusicMetadataToCloud,
  waitForFirebaseAuthReady,
} from './lib/firebaseOptional';
import { apiFetch } from './lib/api';
import { runCombinedAIDirector } from './lib/combinedDirector';
import { VerticalReelPreview } from './components/VerticalReelPreview';
import {
  FloatingAiAssistantBot,
  MAX_COMPANION_PANEL_WIDTH,
  MIN_COMPANION_PANEL_WIDTH,
} from './components/FloatingAiAssistantBot';
import { AdaptiveSheet } from './components/AdaptiveSheet';
import { useViewport } from './hooks/useViewport';
import { ShayariVisualMakerSection } from './components/sections/ShayariVisualMakerSection';
import { CreativeAssistantSection } from './components/sections/CreativeAssistantSection';
import { MusicAudioStudioSection } from './components/sections/MusicAudioStudioSection';
import type { SyncBadgeState } from './components/sections/LearningPreferencesSection';

const MobileHomeHub = lazy(() =>
  import('./components/sections/MobileHomeHub').then((m) => ({ default: m.MobileHomeHub }))
);
const VoiceUploadStudioSection = lazy(() =>
  import('./components/sections/VoiceUploadStudioSection').then((m) => ({
    default: m.VoiceUploadStudioSection,
  }))
);
const EffectsLibrarySection = lazy(() =>
  import('./components/sections/EffectsLibrarySection').then((m) => ({
    default: m.EffectsLibrarySection,
  }))
);
const KineticDirectorSection = lazy(() =>
  import('./components/sections/KineticDirectorSection').then((m) => ({
    default: m.KineticDirectorSection,
  }))
);
const LearningPreferencesSection = lazy(() =>
  import('./components/sections/LearningPreferencesSection').then((m) => ({
    default: m.LearningPreferencesSection,
  }))
);
const OwnerLearningDashboardSection = lazy(() =>
  import('./components/sections/OwnerLearningDashboardSection').then((m) => ({
    default: m.OwnerLearningDashboardSection,
  }))
);
const AccountSettingsSection = lazy(() =>
  import('./components/sections/AccountSettingsSection').then((m) => ({
    default: m.AccountSettingsSection,
  }))
);
const MyProjectsSection = lazy(() =>
  import('./components/sections/MyProjectsSection').then((m) => ({ default: m.MyProjectsSection }))
);
const MyDownloadsSection = lazy(() =>
  import('./components/sections/MyDownloadsSection').then((m) => ({ default: m.MyDownloadsSection }))
);
const MyAudioSection = lazy(() =>
  import('./components/sections/MyAudioSection').then((m) => ({ default: m.MyAudioSection }))
);
const FavoriteShayariSection = lazy(() =>
  import('./components/sections/FavoriteShayariSection').then((m) => ({
    default: m.FavoriteShayariSection,
  }))
);
const Step7VideoEditor = lazy(() =>
  import('./components/steps/Step7VideoEditor').then((m) => ({ default: m.Step7VideoEditor }))
);
const Step8ExportDownload = lazy(() =>
  import('./components/steps/Step8ExportDownload').then((m) => ({ default: m.Step8ExportDownload }))
);

type StudioPanelMode = 'default' | 'timeline' | 'export';

const NAV_ITEMS: Array<{
  id: DashboardSection;
  label: string;
  hindi: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'home', label: 'Studio Home', hindi: 'स्टूडियो होम', icon: Home },
  { id: 'maker', label: 'Shayari Reel Maker', hindi: 'शायरी रील मेकर', icon: Film },
  { id: 'kinetic', label: 'Kinetic AI Director', hindi: 'काइनेटिक डायरेक्टर', icon: Wand2 },
  { id: 'music', label: 'Music & Audio', hindi: 'म्यूज़िक स्टूडियो', icon: Music },
  { id: 'voice', label: 'Voice Upload', hindi: 'आवाज़ अपलोड', icon: Mic },
  { id: 'library', label: 'Templates & Effects', hindi: 'टेम्पलेट व इफ़ेक्ट्स', icon: Palette },
  { id: 'assistant', label: 'Creative Assistant', hindi: 'क्रिएटिव असिस्टेंट', icon: Sparkles },
  { id: 'projects', label: 'My Saved Reels', hindi: 'मेरे प्रोजेक्ट्स', icon: FolderOpen },
  { id: 'learning', label: 'My Preferences', hindi: 'मेरी पसंद', icon: Brain },
  { id: 'account', label: 'Account Settings', hindi: 'अकाउंट सेटिंग्स', icon: Settings },
];

function createEmptyConversation(uid?: string | null): AssistantConversation {
  const now = new Date().toISOString();
  return {
    id: `conv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    ownerScope: uid ? `uid:${uid}:conv` : 'guest:conv',
    title: 'New Chat',
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
}

export default function App() {
  const { isMobile, keyboardOpen } = useViewport();
  const [activeSection, setActiveSection] = useState<DashboardSection>(() =>
    typeof window !== 'undefined' && window.innerWidth < 1024 ? 'home' : 'maker'
  );
  const [projectsSubTab, setProjectsSubTab] = useState<'projects' | 'downloads' | 'audio' | 'favorites'>('projects');
  const [studioPanelMode, setStudioPanelMode] = useState<StudioPanelMode>('default');
  const [timelineDockOpen, setTimelineDockOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [assistantPanelOpen, setAssistantPanelOpen] = useState(false);
  const [assistantPanelWidth, setAssistantPanelWidth] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('reelsuno_ai_panel_width'));
      if (Number.isFinite(saved) && saved >= MIN_COMPANION_PANEL_WIDTH && saved <= MAX_COMPANION_PANEL_WIDTH) {
        return saved;
      }
    } catch {
      // Ignore storage read issues
    }
    return 360;
  });

  const [studioPrefs, setStudioPrefs] = useState<StudioPreferences>(() => loadStudioPreferences());
  const [project, setProject] = useState<ReelProject>(() => createLabelledDemoProject());
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const [projects, setProjects] = useState<ReelProject[]>([]);
  const [downloads, setDownloads] = useState<RenderedDownloadItem[]>([]);
  const [savedAudio, setSavedAudio] = useState<SavedAudioItem[]>([]);
  const [savedMusicTracks, setSavedMusicTracks] = useState<SavedMusicTrackItem[]>([]);
  const [favorites, setFavorites] = useState<FavoriteShayariItem[]>([]);
  const [syncReasons, setSyncReasons] = useState<string[]>([]);
  const [isSyncingDirector, setIsSyncingDirector] = useState(false);

  const [creativePrefs, setCreativePrefs] = useState<CreativePreferencesState>(() =>
    createDefaultCreativePreferences()
  );
  const [individualMemory, setIndividualMemory] = useState<IndividualCreativeMemory>(() =>
    createDefaultIndividualMemory('guest')
  );
  const [globalIntelligence, setGlobalIntelligence] = useState<GlobalCreativeIntelligence>(() =>
    createDefaultGlobalIntelligence()
  );
  const [conversations, setConversations] = useState<AssistantConversation[]>(() => [
    createEmptyConversation(null),
  ]);
  const [activeConversationId, setActiveConversationId] = useState<string>('');
  const [feedbackList, setFeedbackList] = useState<UserFeedbackItem[]>([]);
  const [prefsSyncState, setPrefsSyncState] = useState<SyncBadgeState>('local-only');
  const [prefsLastSyncedAt, setPrefsLastSyncedAt] = useState<string | null>(null);
  const [prefsSyncDiagnostics, setPrefsSyncDiagnostics] = useState<string>('');
  const [authReady, setAuthReady] = useState<boolean>(() => !isStandaloneFirebaseConfigured());

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfileRecord | null>(null);
  const [capabilities, setCapabilities] = useState<ServerCapabilityStatus>({
    mp3EncoderAvailable: false,
    imageSearchConfigured: false,
  });
  const [toast, setToast] = useState<string>('');

  const latestProjectRef = useRef<ReelProject>(project);
  const sessionIdRef = useRef<string>(`sess-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  const regeneratedCountRef = useRef<number>(0);
  const latestIndividualRef = useRef<IndividualCreativeMemory>(individualMemory);
  const latestCreativePrefsRef = useRef<CreativePreferencesState>(creativePrefs);
  const latestFeedbackListRef = useRef<UserFeedbackItem[]>(feedbackList);
  const activeUidRef = useRef<string | null>(null);
  const prevAuthUidRef = useRef<string | null | undefined>(undefined);
  const learningEnabledRef = useRef<boolean>(creativePrefs.learningEnabled);
  const pendingCloudEventsRef = useRef<LearningSessionEvent[]>([]);
  const syncBatchTimerRef = useRef<number | null>(null);
  const autoPrefsSyncTimerRef = useRef<number | null>(null);
  const prefsSyncInFlightRef = useRef<Promise<void> | null>(null);
  const prefsSyncRerunRef = useRef<boolean>(false);

  useEffect(() => {
    latestProjectRef.current = project;
  }, [project]);

  useEffect(() => {
    try {
      localStorage.setItem('reelsuno_ai_panel_width', String(assistantPanelWidth));
    } catch {
      // Ignore storage write errors
    }
  }, [assistantPanelWidth]);

  useEffect(() => {
    latestIndividualRef.current = individualMemory;
  }, [individualMemory]);

  useEffect(() => {
    latestCreativePrefsRef.current = creativePrefs;
  }, [creativePrefs]);

  useEffect(() => {
    latestFeedbackListRef.current = feedbackList;
  }, [feedbackList]);

  useEffect(() => {
    activeUidRef.current = firebaseUser?.uid || null;
  }, [firebaseUser?.uid]);

  useEffect(() => {
    learningEnabledRef.current = creativePrefs.learningEnabled;
  }, [creativePrefs.learningEnabled]);

  const flashToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2800);
  }, []);

  const flushQueuedLearningBatch = useCallback(async (uid: string) => {
    if (!uid || activeUidRef.current !== uid) return;
    const batchEvents = pendingCloudEventsRef.current.splice(0, 15);
    const currentModel = latestIndividualRef.current;

    try {
      if (currentModel.uidScope === uid && currentModel.totalEvents > 0) {
        await syncIndividualCreativeMemoryToCloud(uid, currentModel);
      }
      for (const ev of batchEvents) {
        await recordSanitizedLearningEventToCloud(uid, ev);
      }
      if (batchEvents.length > 0) {
        const updatedGlobal = await flushSanitizedEventsToGlobalIntelligenceCloud(uid, batchEvents);
        if (updatedGlobal) {
          setGlobalIntelligence(updatedGlobal);
          await saveGlobalIntelligenceCacheLocal(updatedGlobal).catch(() => undefined);
        }
      }
    } catch {
      // Queue failed events locally in IndexedDB for automatic retry on next sign-in / sync
      for (const ev of batchEvents) {
        await enqueuePendingLearningEventLocal(ev, uid).catch(() => undefined);
      }
    }
  }, []);

  const runCoalescedPrefsCloudSync = useCallback(
    async (targetUid: string, options?: { throwOnError?: boolean }) => {
      if (!targetUid) return;
      if (prefsSyncInFlightRef.current) {
        prefsSyncRerunRef.current = true;
        return prefsSyncInFlightRef.current;
      }

      const runner = (async () => {
        const readyUser = await waitForFirebaseAuthReady();
        if (!readyUser || readyUser.uid !== targetUid || activeUidRef.current !== targetUid) {
          if (options?.throwOnError) {
            throw new Error(FRIENDLY_SYNC_PENDING_HI);
          }
          return;
        }

        setPrefsSyncState('syncing');
        setPrefsSyncDiagnostics('');

        try {
          let pass = 0;
          let lastSyncedAtResult: string | null = null;
          do {
            prefsSyncRerunRef.current = false;
            pass += 1;

            const prefsSnapshot = latestCreativePrefsRef.current;
            const res = await syncCreativePreferencesToCloud(targetUid, prefsSnapshot);
            lastSyncedAtResult = res.syncedAt;

            if (latestIndividualRef.current.totalEvents > 0) {
              await syncIndividualCreativeMemoryToCloud(targetUid, latestIndividualRef.current);
            }
            if (pendingCloudEventsRef.current.length > 0) {
              await flushQueuedLearningBatch(targetUid);
            }
            for (const item of latestFeedbackListRef.current) {
              await syncFeedbackToCloud(targetUid, item);
            }
          } while (prefsSyncRerunRef.current && pass < 3 && activeUidRef.current === targetUid);

          if (activeUidRef.current !== targetUid) return;
          markPrefsPendingSyncLocal(targetUid, false);
          setPrefsLastSyncedAt(lastSyncedAtResult || new Date().toISOString());
          setPrefsSyncState('synced');
          setPrefsSyncDiagnostics('');
        } catch (err) {
          const detail = extractDeveloperSyncDetail(err);
          console.warn('[ReelSuno Cloud Sync]', detail);
          if (activeUidRef.current === targetUid) {
            markPrefsPendingSyncLocal(targetUid, true);
            setPrefsSyncDiagnostics(detail);
            setPrefsSyncState('error');
          }
          if (options?.throwOnError) {
            throw new Error(FRIENDLY_SYNC_PENDING_HI);
          }
        }
      })();

      prefsSyncInFlightRef.current = runner;
      try {
        await runner;
      } finally {
        if (prefsSyncInFlightRef.current === runner) {
          prefsSyncInFlightRef.current = null;
        }
      }
    },
    [flushQueuedLearningBatch]
  );

  const scheduleAutoPrefsCloudSync = useCallback(
    (targetUid: string | null) => {
      if (!targetUid || activeUidRef.current !== targetUid) return;
      if (autoPrefsSyncTimerRef.current !== null) {
        window.clearTimeout(autoPrefsSyncTimerRef.current);
      }
      autoPrefsSyncTimerRef.current = window.setTimeout(() => {
        autoPrefsSyncTimerRef.current = null;
        if (activeUidRef.current === targetUid) {
          runCoalescedPrefsCloudSync(targetUid, { throwOnError: false }).catch(() => undefined);
        }
      }, 1200);
    },
    [runCoalescedPrefsCloudSync]
  );

  // Clean up debounce timers on unmount
  useEffect(() => {
    return () => {
      if (syncBatchTimerRef.current !== null) {
        window.clearTimeout(syncBatchTimerRef.current);
      }
      if (autoPrefsSyncTimerRef.current !== null) {
        window.clearTimeout(autoPrefsSyncTimerRef.current);
      }
    };
  }, []);

  // Automatically retry pending cloud sync when connectivity returns
  useEffect(() => {
    const handleOnline = () => {
      const uid = activeUidRef.current;
      if (!uid || !authReady) return;
      if (hasPrefsPendingSyncLocal(uid)) {
        runCoalescedPrefsCloudSync(uid, { throwOnError: false }).catch(() => undefined);
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [authReady, runCoalescedPrefsCloudSync]);

  // Load server capability flags
  useEffect(() => {
    apiFetch('/api/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data === 'object') {
          setCapabilities({
            mp3EncoderAvailable: Boolean(data.mp3EncoderAvailable),
            ffmpegVideoAvailable: Boolean(data.ffmpegVideoAvailable),
            ffprobeAvailable: Boolean(data.ffprobeAvailable),
            maxVideoUploadMb: typeof data.maxVideoUploadMb === 'number' ? data.maxVideoUploadMb : undefined,
            imageSearchConfigured: Boolean(data.imageSearchConfigured),
            youtubeApiConfigured: Boolean(data.youtubeApiConfigured),
            aiProviderConfigured: Boolean(data.aiProviderConfigured),
            aiProviderName:
              data.aiProviderName === 'gemini' || data.aiProviderName === 'openai'
                ? data.aiProviderName
                : null,
            geminiConfigured: Boolean(data.geminiConfigured),
            openaiConfigured: Boolean(data.openaiConfigured),
            chatgptOAuthSupported: Boolean(data.chatgptOAuthSupported),
            chatgptOAuthNote: typeof data.chatgptOAuthNote === 'string' ? data.chatgptOAuthNote : undefined,
          });
        }
      })
      .catch(() => undefined);
  }, []);

  // Load guest-scoped library items on initial mount
  useEffect(() => {
    Promise.all([
      listProjectsLocal(null).catch(() => []),
      listRenderedDownloads(null).catch(() => []),
      listSavedAudioLocal(null).catch(() => []),
      listFavoriteShayariLocal(null).catch(() => []),
    ]).then(([projs, dls, aud, favs]) => {
      setProjects(projs);
      if (projs.length > 0) setProject(projs[0]);
      setDownloads(dls);
      setSavedAudio(aud);
      setFavorites(favs);
    });
  }, []);

  // Load UID-isolated creative preferences, user work history, self-learning memory, assistant history, feedback & private music library
  const loadScopedUserData = useCallback(
    async (uid: string | null) => {
      if (syncBatchTimerRef.current !== null) {
        window.clearTimeout(syncBatchTimerRef.current);
        syncBatchTimerRef.current = null;
      }
      if (autoPrefsSyncTimerRef.current !== null) {
        window.clearTimeout(autoPrefsSyncTimerRef.current);
        autoPrefsSyncTimerRef.current = null;
      }
      pendingCloudEventsRef.current = [];
      regeneratedCountRef.current = 0;

      const [
        prefsRecord,
        localConvs,
        fb,
        musicLib,
        localIndMem,
        localGlobalMem,
        scopedProjects,
        scopedDownloads,
        scopedAudio,
        scopedFavorites,
      ] = await Promise.all([
        loadCreativePreferencesRecordLocal(uid),
        listAssistantConversationsLocal(uid),
        listFeedbackLocal(uid),
        listSavedMusicTracksLocal(uid).catch(() => []),
        loadIndividualCreativeMemoryLocal(uid),
        loadGlobalIntelligenceCacheLocal(),
        listProjectsLocal(uid).catch(() => []),
        listRenderedDownloads(uid).catch(() => []),
        listSavedAudioLocal(uid).catch(() => []),
        listFavoriteShayariLocal(uid).catch(() => []),
      ]);

      if (activeUidRef.current !== uid) return;

      const { prefs, hasStoredLocal } = prefsRecord;
      const prevUid = prevAuthUidRef.current;
      prevAuthUidRef.current = uid;
      if (prevUid !== undefined && prevUid !== uid) {
        setProject(scopedProjects.length > 0 ? scopedProjects[0] : createLabelledDemoProject());
        setCurrentTime(0);
        setIsPlaying(false);
      }

      setProjects(scopedProjects);
      setDownloads(scopedDownloads);
      setSavedAudio(scopedAudio);
      setFavorites(scopedFavorites);
      setCreativePrefs(prefs);
      latestCreativePrefsRef.current = prefs;
      const initialConvs = localConvs.length > 0 ? localConvs : [createEmptyConversation(uid)];
      setConversations(initialConvs);
      setActiveConversationId(initialConvs[0].id);
      setFeedbackList(fb);
      latestFeedbackListRef.current = fb;
      setSavedMusicTracks(musicLib);
      setIndividualMemory(localIndMem);
      latestIndividualRef.current = localIndMem;
      setGlobalIntelligence(localGlobalMem);

      if (!uid) {
        setPrefsSyncState('local-only');
        setPrefsLastSyncedAt(null);
        setPrefsSyncDiagnostics('');
        return;
      }

      setPrefsSyncDiagnostics('');
      try {
        // Retry any offline queued learning events scoped strictly to this UID
        const pendingOffline = await listPendingLearningEventsLocal(uid);
        if (pendingOffline.length > 0) {
          const offlineEvents = pendingOffline.map((q) => q.event);
          try {
            for (const ev of offlineEvents) {
              await recordSanitizedLearningEventToCloud(uid, ev);
            }
            await flushSanitizedEventsToGlobalIntelligenceCloud(uid, offlineEvents);
            for (const item of pendingOffline) {
              await removePendingLearningEventLocal(item.id);
            }
          } catch {
            // Will retry next session if still offline/blocked
          }
        }

        const [cloudPrefs, cloudFeedback, cloudIndMem, cloudGlobalMem, cloudConvs] = await Promise.all([
          fetchCreativePreferencesFromCloud(uid),
          fetchFeedbackFromCloud(uid),
          fetchIndividualCreativeMemoryFromCloud(uid).catch(() => null),
          fetchGlobalCreativeIntelligenceFromCloud().catch(() => null),
          fetchAssistantConversationsFromCloud(uid).catch(() => []),
        ]);

        if (activeUidRef.current !== uid) return;

        if (cloudConvs.length > 0) {
          const byId = new Map<string, AssistantConversation>();
          for (const lc of localConvs) {
            if (lc.messages.length > 0) byId.set(lc.id, lc);
          }
          for (const cc of cloudConvs) {
            const existing = byId.get(cc.id);
            if (!existing || cc.updatedAt > existing.updatedAt) {
              byId.set(cc.id, cc);
              await saveAssistantConversationLocal(cc, uid).catch(() => undefined);
            }
          }
          const mergedConvs = Array.from(byId.values()).sort((a, b) =>
            b.updatedAt.localeCompare(a.updatedAt)
          );
          if (mergedConvs.length > 0) {
            setConversations(mergedConvs);
            setActiveConversationId((currId) =>
              mergedConvs.some((c) => c.id === currId) ? currId : mergedConvs[0].id
            );
          }
        }

        const localPendingSync = hasPrefsPendingSyncLocal(uid);
        const resolution = resolveCreativePreferencesConflict({
          localPrefs: prefs,
          hasStoredLocal,
          localPendingSync,
          cloudPrefs,
        });

        setCreativePrefs(resolution.resolvedPrefs);
        latestCreativePrefsRef.current = resolution.resolvedPrefs;
        await saveCreativePreferencesLocal(resolution.resolvedPrefs, uid);

        if (cloudIndMem && cloudIndMem.totalEvents >= localIndMem.totalEvents) {
          setIndividualMemory(cloudIndMem);
          latestIndividualRef.current = cloudIndMem;
          await saveIndividualCreativeMemoryLocal(cloudIndMem, uid).catch(() => undefined);
        } else if (localIndMem.totalEvents > (cloudIndMem?.totalEvents ?? 0)) {
          await syncIndividualCreativeMemoryToCloud(uid, localIndMem).catch(() => undefined);
        }

        if (cloudGlobalMem && cloudGlobalMem.totalEvents >= localGlobalMem.totalEvents) {
          setGlobalIntelligence(cloudGlobalMem);
          await saveGlobalIntelligenceCacheLocal(cloudGlobalMem).catch(() => undefined);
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
          latestFeedbackListRef.current = mergedFb;
        }

        if (resolution.shouldUploadToCloud) {
          markPrefsPendingSyncLocal(uid, true);
          setPrefsSyncState('unsynced');
          setPrefsLastSyncedAt(cloudPrefs?.updatedAt || null);
          scheduleAutoPrefsCloudSync(uid);
        } else if (cloudPrefs) {
          markPrefsPendingSyncLocal(uid, false);
          setPrefsSyncState('synced');
          setPrefsLastSyncedAt(resolution.resolvedPrefs.updatedAt || new Date().toISOString());
          setPrefsSyncDiagnostics('');
        } else {
          setPrefsSyncState('unsynced');
          setPrefsLastSyncedAt(null);
        }
      } catch (err) {
        const detail = extractDeveloperSyncDetail(err);
        console.warn('[ReelSuno Cloud Load]', detail);
        setPrefsSyncDiagnostics(detail);
        setPrefsSyncState('error');
      }
    },
    [scheduleAutoPrefsCloudSync]
  );

  // Firebase Auth subscription
  useEffect(() => {
    const unsub = subscribeToFirebaseAuth(async (user) => {
      activeUidRef.current = user?.uid || null;
      setAuthReady(true);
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
        if (activeUidRef.current !== user.uid) return;
        if (cloudProjs.length > 0) {
          const scopedCloudProjs = cloudProjs.map((cp) => ({
            ...cp,
            ownerScope: `uid:${user.uid}:project`,
          }));
          setProjects((prev) => {
            const byId = new Map(prev.map((p) => [p.id, p]));
            scopedCloudProjs.forEach((cp) => {
              if (!byId.has(cp.id)) byId.set(cp.id, cp);
            });
            return Array.from(byId.values()).sort((a, b) =>
              b.updatedAt.localeCompare(a.updatedAt)
            );
          });
        }
        if (cloudFavs.length > 0) {
          const scopedCloudFavs = cloudFavs.map((cf) => ({
            ...cf,
            ownerScope: `uid:${user.uid}:favorite`,
          }));
          setFavorites((prev) => {
            const byId = new Map(prev.map((f) => [f.id, f]));
            scopedCloudFavs.forEach((cf) => {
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
      const stamped = {
        ...next,
        isDemo: false,
        updatedAt: new Date().toISOString(),
      };
      latestProjectRef.current = stamped;
      return stamped;
    });
  }, []);

  const applyVerifiedProjectUpdate = useCallback(
    (
      updater: (prev: ReelProject) => ReelProject,
      expectations: ActionExpectation[] = []
    ): VerifiedActionResult => {
      const base = latestProjectRef.current;
      const checked = executeAndVerifyProjectUpdate(base, updater, expectations);
      if (checked.verified) {
        latestProjectRef.current = checked.nextProject;
        setProject(checked.nextProject);
      }
      return checked;
    },
    []
  );

  const handleRecordLearningEvent = useCallback(
    (params: {
      project: ReelProject;
      eventType: LearningEventType;
      removedEffects?: string[];
      addedEffects?: string[];
      explicitRating?: 'love' | 'good' | 'adjust';
      feedbackTags?: string[];
      source: string;
    }) => {
      if (!learningEnabledRef.current) return;

      if (params.eventType === 'regenerated') {
        regeneratedCountRef.current += 1;
      } else if (params.eventType === 'saved_project') {
        regeneratedCountRef.current = 0;
      }

      const event = buildLearningEventFromProject({
        project: params.project,
        sessionId: sessionIdRef.current,
        eventType: params.eventType,
        removedEffects: params.removedEffects,
        addedEffects: params.addedEffects,
        regeneratedCount: regeneratedCountRef.current,
        explicitRating: params.explicitRating,
        feedbackTags: params.feedbackTags,
        source: params.source,
      });

      const uid = activeUidRef.current;
      setIndividualMemory((prev) => {
        const scopedPrev =
          prev.uidScope === (uid || 'guest')
            ? prev
            : createDefaultIndividualMemory(uid || 'guest');
        const next = applyLearningEventToIndividualMemory(scopedPrev, event);
        latestIndividualRef.current = next;
        saveIndividualCreativeMemoryLocal(next, uid).catch(() => undefined);
        return next;
      });

      // Keep local aggregate intelligence updated for offline visibility & preview;
      // when signed in, debounce & atomically flush non-PII events to Firestore.
      setGlobalIntelligence((prev) => {
        const next = applyLearningEventToGlobalIntelligence(prev, event, {
          isNewContributor: !uid && prev.contributorCount === 0,
        });
        saveGlobalIntelligenceCacheLocal(next).catch(() => undefined);
        return next;
      });

      if (uid) {
        pendingCloudEventsRef.current.push(event);
        if (syncBatchTimerRef.current !== null) {
          window.clearTimeout(syncBatchTimerRef.current);
        }
        syncBatchTimerRef.current = window.setTimeout(() => {
          syncBatchTimerRef.current = null;
          flushQueuedLearningBatch(uid).catch(() => undefined);
        }, 1600);
      }
    },
    [flushQueuedLearningBatch]
  );

  const handleSaveCurrentProject = useCallback(async () => {
    const updated: ReelProject = {
      ...project,
      isDemo: false,
      updatedAt: new Date().toISOString(),
    };
    await saveProjectLocal(updated, firebaseUser?.uid);
    setProjects((prev) => {
      const rest = prev.filter((p) => p.id !== updated.id);
      return [updated, ...rest];
    });
    if (firebaseUser) {
      syncProjectToCloudFirestore(updated).catch(() => undefined);
    }
    handleRecordLearningEvent({
      project: updated,
      eventType: 'saved_project',
      source: 'save-button',
    });
    flashToast('Project saved locally.');
  }, [project, firebaseUser, handleRecordLearningEvent, flashToast]);

  const handleUpdateStudioPrefs = useCallback((next: StudioPreferences) => {
    setStudioPrefs(next);
    saveStudioPreferences(next);
  }, []);

  const handleUpdateCreativePrefs = useCallback(
    (updater: (prev: CreativePreferencesState) => CreativePreferencesState) => {
      const uid = activeUidRef.current;
      setCreativePrefs((prev) => {
        const next = {
          ...updater(prev),
          id: 'default' as const,
          updatedAt: new Date().toISOString(),
        };
        latestCreativePrefsRef.current = next;
        saveCreativePreferencesLocal(next, uid).catch(() => undefined);
        return next;
      });
      setPrefsSyncDiagnostics('');
      if (uid) {
        markPrefsPendingSyncLocal(uid, true);
        setPrefsSyncState('unsynced');
        scheduleAutoPrefsCloudSync(uid);
      } else {
        setPrefsSyncState('local-only');
      }
    },
    [scheduleAutoPrefsCloudSync]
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
    const uid = activeUidRef.current;
    const fresh = await resetCreativePreferencesLocal(uid);
    const freshInd = createDefaultIndividualMemory(uid || 'guest');
    setCreativePrefs(fresh);
    latestCreativePrefsRef.current = fresh;
    setIndividualMemory(freshInd);
    latestIndividualRef.current = freshInd;
    await saveIndividualCreativeMemoryLocal(freshInd, uid).catch(() => undefined);
    pendingCloudEventsRef.current = [];
    setPrefsSyncDiagnostics('');
    if (!uid) {
      setPrefsSyncState('local-only');
      setPrefsLastSyncedAt(null);
      return;
    }
    setPrefsSyncState('syncing');
    try {
      const readyUser = await waitForFirebaseAuthReady();
      if (!readyUser || readyUser.uid !== uid) {
        throw new Error(FRIENDLY_SYNC_PENDING_HI);
      }
      const res = await syncCreativePreferencesToCloud(uid, fresh);
      await syncIndividualCreativeMemoryToCloud(uid, freshInd, {
        allowEmptyReset: true,
      }).catch(() => undefined);
      await markPrefsPendingSyncLocal(uid, false);
      setPrefsLastSyncedAt(res.syncedAt);
      setPrefsSyncState('synced');
      setPrefsSyncDiagnostics('');
    } catch (err) {
      const detail = extractDeveloperSyncDetail(err);
      console.warn('[ReelSuno Memory Reset Sync]', detail);
      markPrefsPendingSyncLocal(uid, true);
      setPrefsSyncDiagnostics(detail);
      setPrefsSyncState('error');
      throw new Error(FRIENDLY_SYNC_PENDING_HI);
    }
  }, []);

  const handleSyncCreativePrefsCloud = useCallback(async () => {
    const uid = activeUidRef.current;
    if (!uid) {
      setPrefsSyncState('local-only');
      throw new Error(FRIENDLY_SYNC_PENDING_HI);
    }
    if (autoPrefsSyncTimerRef.current !== null) {
      window.clearTimeout(autoPrefsSyncTimerRef.current);
      autoPrefsSyncTimerRef.current = null;
    }
    await runCoalescedPrefsCloudSync(uid, { throwOnError: true });
  }, [runCoalescedPrefsCloudSync]);

  const handleImportCreativePreferences = useCallback(
    async (nextPrefs: CreativePreferencesState, nextFeedback: UserFeedbackItem[]) => {
      const uid = activeUidRef.current;
      await saveCreativePreferencesLocal(nextPrefs, uid);
      for (const item of nextFeedback) {
        await saveFeedbackLocal(item, uid);
      }
      setCreativePrefs(nextPrefs);
      latestCreativePrefsRef.current = nextPrefs;
      setFeedbackList(nextFeedback);
      latestFeedbackListRef.current = nextFeedback;
      setPrefsSyncDiagnostics('');
      if (uid) {
        markPrefsPendingSyncLocal(uid, true);
        setPrefsSyncState('unsynced');
        scheduleAutoPrefsCloudSync(uid);
        flashToast('Imported to local storage and queued for Firebase sync.');
      } else {
        setPrefsSyncState('local-only');
        flashToast('Imported preferences to local browser storage.');
      }
    },
    [flashToast, scheduleAutoPrefsCloudSync]
  );

  const resolvedActiveConv =
    conversations.find((c) => c.id === activeConversationId) || conversations[0];
  const assistantHistory = resolvedActiveConv?.messages || [];

  const handleUpdateActiveMessages = useCallback(
    (messages: AssistantChatMessage[]) => {
      const uid = activeUidRef.current;
      const now = new Date().toISOString();
      const targetId = resolvedActiveConv?.id;
      const firstUserText = messages.find((m) => m.role === 'user')?.text?.trim() || '';
      const computedTitle =
        resolvedActiveConv && resolvedActiveConv.title !== 'New Chat'
          ? resolvedActiveConv.title
          : firstUserText
            ? firstUserText.slice(0, 52)
            : 'New Chat';

      let savedConv: AssistantConversation | null = null;
      setConversations((prev) => {
        const idx = targetId ? prev.findIndex((c) => c.id === targetId) : 0;
        if (idx < 0) {
          const created: AssistantConversation = {
            ...createEmptyConversation(uid),
            title: computedTitle,
            messages: messages.slice(-60),
            updatedAt: now,
          };
          savedConv = created;
          setActiveConversationId(created.id);
          return [created, ...prev];
        }
        const updated: AssistantConversation = {
          ...prev[idx],
          ownerScope: uid ? `uid:${uid}:conv` : 'guest:conv',
          title: computedTitle,
          messages: messages.slice(-60),
          updatedAt: now,
        };
        savedConv = updated;
        const rest = prev.filter((_, i) => i !== idx);
        return [updated, ...rest];
      });

      if (savedConv) {
        saveAssistantConversationLocal(savedConv, uid).catch(() => undefined);
        if (uid && messages.length > 0) {
          syncAssistantConversationToCloud(uid, savedConv).catch(() => undefined);
        }
      }
    },
    [resolvedActiveConv]
  );

  const handleCreateNewChat = useCallback(() => {
    const uid = activeUidRef.current;
    if (resolvedActiveConv && resolvedActiveConv.messages.length === 0) {
      setActiveConversationId(resolvedActiveConv.id);
      return;
    }
    const fresh = createEmptyConversation(uid);
    setConversations((prev) => [fresh, ...prev]);
    setActiveConversationId(fresh.id);
  }, [resolvedActiveConv]);

  const handleDeleteConversation = useCallback(
    (conversationId: string) => {
      const uid = activeUidRef.current;
      deleteAssistantConversationLocal(conversationId).catch(() => undefined);
      if (uid) {
        deleteAssistantConversationFromCloud(uid, conversationId).catch(() => undefined);
      }
      setConversations((prev) => {
        const filtered = prev.filter((c) => c.id !== conversationId);
        if (filtered.length === 0) {
          const fresh = createEmptyConversation(uid);
          setActiveConversationId(fresh.id);
          return [fresh];
        }
        if (activeConversationId === conversationId) {
          setActiveConversationId(filtered[0].id);
        }
        return filtered;
      });
    },
    [activeConversationId]
  );

  const handleDeleteFeedback = useCallback(async (feedbackId: string) => {
    const uid = activeUidRef.current;
    await deleteFeedbackLocal(feedbackId);
    setFeedbackList((prev) => {
      const next = prev.filter((f) => f.id !== feedbackId);
      latestFeedbackListRef.current = next;
      return next;
    });
    if (uid) {
      try {
        await deleteFeedbackFromCloud(uid, feedbackId);
      } catch (err) {
        const detail = extractDeveloperSyncDetail(err);
        console.warn('[ReelSuno Feedback Delete]', detail);
        setPrefsSyncDiagnostics(detail);
        setPrefsSyncState('error');
        throw new Error(FRIENDLY_SYNC_PENDING_HI);
      }
    }
  }, []);

  const handleSaveAudioItem = useCallback(
    async (item: SavedAudioItem) => {
      await saveAudioLocal(item, firebaseUser?.uid);
      setSavedAudio((prev) => [item, ...prev]);
      if (firebaseUser) {
        await syncSavedAudioMetadataToCloud(item).catch(() => undefined);
      }
    },
    [firebaseUser]
  );

  const handleSaveMusicTrack = useCallback(
    async (track: SavedMusicTrackItem) => {
      const saved = await saveMusicTrackLocal(track, firebaseUser?.uid);
      setSavedMusicTracks((prev) => [saved, ...prev.filter((t) => t.id !== saved.id)]);
      if (firebaseUser) {
        await syncSavedMusicMetadataToCloud(saved).catch(() => undefined);
      }
      flashToast(`Saved "${saved.title}" to your private music library.`);
    },
    [firebaseUser, flashToast]
  );

  const handleDeleteMusicTrack = useCallback(
    async (trackId: string) => {
      await deleteSavedMusicTrackLocal(trackId);
      setSavedMusicTracks((prev) => prev.filter((t) => t.id !== trackId));
      if (firebaseUser) {
        await deleteSavedAudioFromCloud(`music-${trackId}`.slice(0, 100)).catch(() => undefined);
      }
      flashToast('Removed track from saved music library.');
    },
    [firebaseUser, flashToast]
  );

  const handleToggleFavoriteMusic = useCallback(
    async (track: SavedMusicTrackItem) => {
      const updated = await toggleFavoriteMusicTrackLocal(track, firebaseUser?.uid);
      setSavedMusicTracks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    },
    [firebaseUser?.uid]
  );

  const handleUseSavedMusicTrack = useCallback(
    (track: SavedMusicTrackItem) => {
      markMusicTrackUsedLocal(track, firebaseUser?.uid)
        .then((updated) => {
          setSavedMusicTracks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
        })
        .catch(() => undefined);
      const nextMusic = {
        ...project.music,
        source: 'uploaded' as const,
        trackId: track.id,
        title: track.title,
        category: track.mood,
        uploadedDataUrl: track.audioDataUrl,
        trimStartSec: 0,
        trimEndSec: Number(Math.min(track.durationSec || project.duration, project.duration).toFixed(1)),
        detectedBpm: track.detectedBpm,
        beatTimes: track.beatTimes,
        moodEstimate: track.moodEstimate || track.mood,
        sourceLabel: track.sourceLabel,
        licenseInfo: track.licenseInfo,
        attribution: track.attribution,
      };
      updateProject((prev) => ({
        ...prev,
        audioAnalysis: track.audioAnalysis ?? prev.audioAnalysis,
        music: {
          ...prev.music,
          ...nextMusic,
          trimEndSec: Number(Math.min(track.durationSec || prev.duration, prev.duration).toFixed(1)),
        },
      }));
      handleRecordLearningEvent({
        project: {
          ...project,
          music: nextMusic,
        },
        eventType: 'manual_edit',
        source: 'music-library',
      });
      flashToast(`Selected "${track.title}" for your reel.`);
    },
    [firebaseUser?.uid, project, updateProject, handleRecordLearningEvent, flashToast]
  );

  const handleRunCombinedSync = useCallback(async () => {
    setIsSyncingDirector(true);
    try {
      const wasAlreadyGenerated =
        Boolean(project.kineticPlan && project.kineticPlan.length > 0) && !project.isDemo;
      const result = await runCombinedAIDirector({
        project,
        preferences: creativePrefs,
        individualMemory,
        globalIntelligence,
      });
      const updatedProject: ReelProject = {
        ...result.updatedProject,
        isDemo: false,
        updatedAt: new Date().toISOString(),
      };
      setProject(updatedProject);
      setSyncReasons(result.reasons);
      handleRecordLearningEvent({
        project: updatedProject,
        eventType: wasAlreadyGenerated ? 'regenerated' : 'reel_generated',
        source: 'ai-director-sync',
      });
      flashToast(
        `AI Director synced "${result.templateName}" · ${result.bpm} BPM (${result.beatCount} beats)`
      );
    } finally {
      setIsSyncingDirector(false);
    }
  }, [project, creativePrefs, individualMemory, globalIntelligence, handleRecordLearningEvent, flashToast]);

  const isOwner = isVerifiedOwnerAccount(firebaseUser?.email, firebaseUser?.emailVerified);

  useEffect(() => {
    if (activeSection === 'owner-dashboard' && !isOwner) {
      setActiveSection('maker');
    }
  }, [activeSection, isOwner]);

  const visibleNavItems = isOwner
    ? [
        ...NAV_ITEMS,
        {
          id: 'owner-dashboard' as DashboardSection,
          label: 'Owner Learning',
          hindi: 'लर्निंग डैशबोर्ड',
          icon: ShieldCheck,
        },
      ]
    : NAV_ITEMS;

  const handleRefreshGlobalCloud = useCallback(async () => {
    const cloudGlobal = await fetchGlobalCreativeIntelligenceFromCloud();
    if (cloudGlobal) {
      setGlobalIntelligence(cloudGlobal);
      await saveGlobalIntelligenceCacheLocal(cloudGlobal).catch(() => undefined);
    }
  }, []);

  const handlePublishOwnerSnapshot = useCallback(async () => {
    await publishOwnerDashboardSnapshotCloud(globalIntelligence);
  }, [globalIntelligence]);

  const handleNavigate = (section: DashboardSection) => {
    if (section === 'owner-dashboard' && !isOwner) {
      return;
    }
    if (section === 'downloads' || section === 'audio' || section === 'favorites') {
      setActiveSection('projects');
      setProjectsSubTab(section);
    } else {
      setActiveSection(section);
    }
    setStudioPanelMode('default');
    setMobileMenuOpen(false);
  };

  const handleStartPreview = useCallback(() => {
    setCurrentTime(0);
    setIsPlaying(true);
    const el = document.getElementById('live-reel-preview');
    if (el && window.innerWidth < 1280) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, []);

  const handleCreateReelFromShayariDraft = useCallback(
    async (draft: AssistantShayariDraft): Promise<ReelProject | null> => {
      const uid = activeUidRef.current;
      const currentActive = latestProjectRef.current;

      // Preserve the active outgoing reel if it has user-entered or modified content
      const hasOutgoingUserContent =
        currentActive.shayariText.trim().length > 0 &&
        (!currentActive.id.startsWith('starter-') ||
          currentActive.shayariText.trim() !== ORIGINAL_STARTER_SHAYARI.Sad.shayariText.trim());
      let preservedOutgoing: ReelProject | null = null;
      if (hasOutgoingUserContent) {
        preservedOutgoing = {
          ...currentActive,
          ownerScope: uid ? `uid:${uid}:project` : 'guest:project',
          isDemo: false,
          updatedAt: new Date().toISOString(),
        };
        await saveProjectLocal(preservedOutgoing, uid).catch(() => undefined);
        if (firebaseUser) {
          syncProjectToCloudFirestore(preservedOutgoing).catch(() => undefined);
        }
      }

      const newReel = buildNewReelDraftFromShayari({
        title: draft.title,
        lines: draft.lines,
        emotion: draft.emotion,
        caption: draft.caption,
        hashtags: draft.hashtags,
        resolution: studioPrefs.defaultResolution,
        duration: studioPrefs.defaultDuration,
        preferences: creativePrefs,
        individualMemory,
        globalIntelligence,
        savedMusicTracks,
        uid,
      });

      const isReelValid =
        Boolean(newReel.shayariText?.trim()) &&
        newReel.slides.length > 0 &&
        newReel.subtitles.length > 0;
      if (!isReelValid) {
        return null;
      }

      // Pre-warm library music synthesis before starting preview
      if (newReel.music.source === 'library' && typeof OfflineAudioContext !== 'undefined') {
        const libTrack =
          ROYALTY_FREE_LIBRARY.find((t) => t.id === newReel.music.trackId) || ROYALTY_FREE_LIBRARY[0];
        if (libTrack) {
          await Promise.race([
            synthesizeLibraryMusicBuffer(libTrack, Math.min(4, newReel.duration), 44100),
            new Promise((resolve) => window.setTimeout(resolve, 450)),
          ]).catch(() => undefined);
        }
      }

      await saveProjectLocal(newReel, uid).catch(() => undefined);
      setProjects((prev) => {
        const filtered = prev.filter(
          (p) => p.id !== newReel.id && (!preservedOutgoing || p.id !== preservedOutgoing.id)
        );
        return preservedOutgoing ? [newReel, preservedOutgoing, ...filtered] : [newReel, ...filtered];
      });
      if (firebaseUser) {
        syncProjectToCloudFirestore(newReel).catch(() => undefined);
      }

      latestProjectRef.current = newReel;
      setProject(newReel);
      setStudioPanelMode('default');
      setActiveSection('maker');
      handleStartPreview();

      handleRecordLearningEvent({
        project: newReel,
        eventType: 'reel_generated',
        source: 'ReelSunoAI',
      });
      flashToast(`Created new reel "${newReel.title}"`);
      return newReel;
    },
    [
      firebaseUser,
      studioPrefs.defaultResolution,
      studioPrefs.defaultDuration,
      creativePrefs,
      individualMemory,
      globalIntelligence,
      savedMusicTracks,
      handleStartPreview,
      handleRecordLearningEvent,
      flashToast,
    ]
  );

  const showPreview =
    ['maker', 'kinetic', 'music', 'voice', 'library'].includes(activeSection) ||
    studioPanelMode === 'export';
  const isDockedCompanionVisible =
    assistantPanelOpen && !(activeSection === 'assistant' && studioPanelMode === 'default');
  const hideMobileBottomNav =
    keyboardOpen ||
    assistantPanelOpen ||
    activeSection === 'assistant' ||
    studioPanelMode === 'export';

  const currentNavMeta = visibleNavItems.find((n) => n.id === activeSection) || visibleNavItems[0];

  const sectionFallback = (
    <div className="rounded-2xl bg-[#141418] border border-white/10 p-6 flex items-center justify-center gap-2 text-xs text-zinc-400">
      <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
      <span>Loading studio module...</span>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#0c0c0f] text-zinc-100 flex flex-col lg:flex-row overflow-x-clip">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 xl:w-64 shrink-0 bg-[#111115] border-r border-white/10 sticky top-0 h-screen">
        <div className="p-5 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 via-orange-500 to-amber-500 flex items-center justify-center text-zinc-950 font-extrabold text-sm shadow-lg shadow-orange-500/20">
              RS
            </div>
            <div className="min-w-0">
              <div className="text-base font-bold text-white tracking-tight">ReelSuno</div>
              <div className="text-[11px] text-amber-300/90 truncate">
                Apni Shayari, Apni Awaaz, Apni Reel.
              </div>
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id && studioPanelMode === 'default';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-amber-500/20 to-orange-500/12 border border-amber-400/40 text-white'
                    : 'text-zinc-400 hover:text-white hover:bg-white/[0.04] border border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-amber-400' : 'text-zinc-400'}`} />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{item.label}</div>
                  <div className="text-[10px] text-zinc-500 truncate">{item.hindi}</div>
                </div>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-2">
          <button
            type="button"
            onClick={() => setStudioPanelMode('export')}
            className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-105 text-xs font-bold text-zinc-950 cursor-pointer"
          >
            <Film className="w-4 h-4" />
            <span>Download 9:16 Video</span>
          </button>
          <button
            type="button"
            onClick={() => handleNavigate('account')}
            className="w-full min-h-[40px] flex items-center gap-2 px-3 py-2 rounded-xl bg-[#18181d] border border-white/10 text-xs text-zinc-300 hover:text-white cursor-pointer"
          >
            <UserCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="truncate">
              {firebaseUser ? userProfile?.displayName || firebaseUser.email : 'Sign In / Account'}
            </span>
          </button>
        </div>
      </aside>

      {/* Mobile Compact Header */}
      <header className="lg:hidden sticky top-0 z-30 h-13 bg-[#111115]/95 backdrop-blur border-b border-white/10 px-2.5 sm:px-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-zinc-200 shrink-0"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <div className="min-w-0">
            <div className="text-sm font-bold text-white leading-tight truncate">
              {activeSection === 'maker' ? project.title || 'ReelSuno' : 'ReelSuno'}
            </div>
            <div className="text-[10px] text-amber-300/90 truncate">{currentNavMeta.label}</div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleSaveCurrentProject}
            aria-label="Save project"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-white/12 text-zinc-200"
          >
            <Save className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setStudioPanelMode('export')}
            className="min-h-[40px] px-3 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-xs font-bold text-zinc-950 whitespace-nowrap"
          >
            Export
          </button>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/75" onClick={() => setMobileMenuOpen(false)}>
          <nav
            className="w-72 max-w-[85vw] h-full bg-[#111115] border-r border-white/12 p-3 space-y-1 overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-2 pb-3 mb-2 border-b border-white/10 flex items-center justify-between">
              <div>
                <div className="text-base font-bold text-white">ReelSuno</div>
                <div className="text-[10px] text-amber-300">Apni Shayari, Apni Awaaz, Apni Reel.</div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-zinc-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2 rounded-xl text-left ${
                    active
                      ? 'bg-amber-500/18 border border-amber-400/40 text-white'
                      : 'text-zinc-300 hover:bg-white/[0.04] border border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4 text-amber-400 shrink-0" />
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
        <div className="hidden lg:flex items-center justify-between gap-3 px-5 py-3 border-b border-white/10 bg-[#0e0e12]/90 sticky top-0 z-20 backdrop-blur">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <span className="text-xs text-zinc-500 whitespace-nowrap shrink-0">Active Reel:</span>
            <input
              type="text"
              value={project.title}
              onChange={(e) => updateProject((prev) => ({ ...prev, title: e.target.value }))}
              aria-label="Project title"
              className="bg-transparent border-b border-transparent hover:border-white/20 focus:border-amber-400 focus:outline-none text-sm font-semibold text-white min-w-[100px] w-full max-w-[260px] truncate"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setTimelineDockOpen((v) => !v)}
              aria-expanded={timelineDockOpen}
              className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-xl border text-xs font-medium whitespace-nowrap cursor-pointer ${
                timelineDockOpen
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                  : 'border-white/12 bg-[#16161b] text-zinc-200 hover:border-amber-400/40'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
              <span>Timeline</span>
            </button>
            <button
              type="button"
              onClick={handleSaveCurrentProject}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-xl border border-white/12 bg-[#16161b] hover:border-amber-400/40 text-xs font-medium text-zinc-200 whitespace-nowrap cursor-pointer"
            >
              <Save className="w-3.5 h-3.5 shrink-0" />
              <span>Save</span>
            </button>
            <button
              type="button"
              onClick={() => setStudioPanelMode('export')}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-4 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-105 text-xs font-bold text-zinc-950 whitespace-nowrap cursor-pointer"
            >
              <Film className="w-3.5 h-3.5 shrink-0" />
              <span>Download</span>
            </button>
            {!(activeSection === 'assistant' && studioPanelMode === 'default') && (
              <button
                type="button"
                onClick={() => setAssistantPanelOpen((v) => !v)}
                aria-pressed={isDockedCompanionVisible}
                className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-xl border text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  isDockedCompanionVisible
                    ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                    : 'border-amber-400/35 bg-[#16161b] text-amber-300 hover:border-amber-400/60'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>AI</span>
              </button>
            )}
          </div>
        </div>

        <main
          className={`flex-1 p-3 sm:p-5 lg:p-5 lg:pb-8 min-w-0 ${
            hideMobileBottomNav ? 'pb-4' : 'pb-24'
          }`}
        >
          <div
            className={`grid gap-4 sm:gap-5 min-w-0 ${
              showPreview
                ? isDockedCompanionVisible
                  ? 'grid-cols-1 xl:grid-cols-[minmax(0,1fr)_285px] 2xl:grid-cols-[minmax(0,1fr)_315px]'
                  : 'grid-cols-1 lg:grid-cols-[minmax(0,1fr)_265px] xl:grid-cols-[minmax(0,1fr)_315px] 2xl:grid-cols-[minmax(0,1fr)_350px]'
                : 'grid-cols-1'
            }`}
          >
            {/* Primary Section Column */}
            <div className="min-w-0 space-y-5">
              <Suspense fallback={sectionFallback}>
                {studioPanelMode === 'export' ? (
                  <Step8ExportDownload
                    project={project}
                    lowEndOptimization={studioPrefs.lowEndOptimization}
                    showHindiTips={studioPrefs.showHindiTips}
                    ownerUid={firebaseUser?.uid ?? null}
                    onChange={updateProject}
                    onPrevStep={() => setStudioPanelMode('default')}
                    onDownloadSaved={(item) => setDownloads((prev) => [item, ...prev])}
                    onExportDownloaded={() =>
                      handleRecordLearningEvent({
                        project,
                        eventType: 'downloaded',
                        source: 'mp4-export',
                      })
                    }
                  />
                ) : activeSection === 'home' ? (
                  <MobileHomeHub
                    project={project}
                    projects={projects}
                    downloadsCount={downloads.length}
                    savedMusicCount={savedMusicTracks.length}
                    onNavigate={handleNavigate}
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
                    }}
                    onOpenAssistant={() => {
                      if (isMobile) {
                        setAssistantPanelOpen(true);
                      } else {
                        handleNavigate('assistant');
                      }
                    }}
                    onStartPreview={handleStartPreview}
                  />
                ) : activeSection === 'maker' ? (
                  <ShayariVisualMakerSection
                    project={project}
                    onUpdateProject={updateProject}
                    preferences={creativePrefs}
                    individualMemory={individualMemory}
                    globalIntelligence={globalIntelligence}
                    onRecordLearningEvent={handleRecordLearningEvent}
                    onJumpToExport={() => setStudioPanelMode('export')}
                    onOpenMusic={() => handleNavigate('music')}
                    onOpenVoice={() => handleNavigate('voice')}
                    onOpenKinetic={() => handleNavigate('kinetic')}
                    onOpenLibrary={() => handleNavigate('library')}
                    onOpenTimeline={() => setTimelineDockOpen(true)}
                    onStartPreview={handleStartPreview}
                    onAutoSyncReel={handleRunCombinedSync}
                  />
                ) : activeSection === 'assistant' ? (
                  <CreativeAssistantSection
                    project={project}
                    onUpdateProject={updateProject}
                    onApplyVerifiedUpdate={applyVerifiedProjectUpdate}
                    preferences={creativePrefs}
                    individualMemory={individualMemory}
                    globalIntelligence={globalIntelligence}
                    projects={projects}
                    downloads={downloads}
                    savedAudio={savedAudio}
                    savedMusicTracks={savedMusicTracks}
                    favorites={favorites}
                    feedbackList={feedbackList}
                    activeSection={activeSection}
                    studioPanelMode={studioPanelMode}
                    currentTime={currentTime}
                    uid={firebaseUser?.uid ?? null}
                    capabilities={capabilities}
                    onApproveProposal={handleApproveProposal}
                    onRecordLearningEvent={handleRecordLearningEvent}
                    conversations={conversations}
                    activeConversationId={resolvedActiveConv?.id || activeConversationId}
                    onSelectConversation={setActiveConversationId}
                    onCreateNewChat={handleCreateNewChat}
                    onDeleteConversation={handleDeleteConversation}
                    onUpdateActiveMessages={handleUpdateActiveMessages}
                    onNavigateSection={handleNavigate}
                    onCreateReelFromShayari={handleCreateReelFromShayariDraft}
                    onCapabilitiesDetected={setCapabilities}
                  />
                ) : activeSection === 'music' ? (
                  <MusicAudioStudioSection
                    project={project}
                    savedMusicTracks={savedMusicTracks}
                    onUpdateProject={updateProject}
                    onSaveMusicTrack={handleSaveMusicTrack}
                    onDeleteMusicTrack={handleDeleteMusicTrack}
                    onToggleFavoriteMusic={handleToggleFavoriteMusic}
                    onUseSavedMusicTrack={handleUseSavedMusicTrack}
                    onAutoSyncBeats={handleRunCombinedSync}
                    onOpenMaker={() => handleNavigate('maker')}
                  />
                ) : activeSection === 'voice' ? (
                  <VoiceUploadStudioSection
                    project={project}
                    onUpdateProject={updateProject}
                    onSaveAudioItem={handleSaveAudioItem}
                    onAutoSyncAll={handleRunCombinedSync}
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
                    individualMemory={individualMemory}
                    feedbackList={feedbackList}
                    isSignedIn={Boolean(firebaseUser)}
                    syncState={prefsSyncState}
                    onUpdatePreferences={handleUpdateCreativePrefs}
                    onDeleteEntry={handleDeletePrefEntry}
                    onResetMemory={handleResetCreativeMemory}
                    onDeleteFeedback={handleDeleteFeedback}
                    onSyncCloud={handleSyncCreativePrefsCloud}
                  />
                ) : activeSection === 'owner-dashboard' ? (
                  <OwnerLearningDashboardSection
                    ownerEmail={firebaseUser?.email || null}
                    emailVerified={Boolean(firebaseUser?.emailVerified)}
                    globalIntelligence={globalIntelligence}
                    preferences={creativePrefs}
                    feedbackList={feedbackList}
                    syncState={prefsSyncState}
                    lastSyncedAt={prefsLastSyncedAt}
                    syncDiagnostics={prefsSyncDiagnostics}
                    onRefreshFromCloud={handleRefreshGlobalCloud}
                    onPublishOwnerSnapshot={handlePublishOwnerSnapshot}
                    onImportPreferences={handleImportCreativePreferences}
                    onSyncCloud={handleSyncCreativePrefsCloud}
                  />
                ) : activeSection === 'account' ? (
                  <AccountSettingsSection
                    firebaseUser={firebaseUser}
                    userProfile={userProfile}
                    preferences={studioPrefs}
                    capabilities={capabilities}
                    onUpdatePreferences={handleUpdateStudioPrefs}
                  />
                ) : (
                  <div className="space-y-5 min-w-0">
                    <div className="flex overflow-x-auto no-scrollbar sm:flex-wrap items-center gap-2 border-b border-white/10 pb-3">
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
                          className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-medium border whitespace-nowrap shrink-0 cursor-pointer ${
                            projectsSubTab === tab.id
                              ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                              : 'bg-[#141418] border-white/10 text-zinc-400 hover:text-white'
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
                          await saveProjectLocal(copy, firebaseUser?.uid);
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

                {/* Desktop Expandable Bottom Timeline Dock */}
                {!isMobile && timelineDockOpen && studioPanelMode !== 'export' && (
                  <div className="rounded-2xl bg-[#111115] border border-amber-400/25 p-4 shadow-xl">
                    <Step7VideoEditor
                      project={project}
                      showHindiTips={studioPrefs.showHindiTips}
                      currentTime={currentTime}
                      isPlaying={isPlaying}
                      onTimeChange={setCurrentTime}
                      onPlayingChange={setIsPlaying}
                      onChange={updateProject}
                      onPrevStep={() => setTimelineDockOpen(false)}
                      onProceedToRender={() => setStudioPanelMode('export')}
                      compactDock
                      onCollapseDock={() => setTimelineDockOpen(false)}
                    />
                  </div>
                )}
              </Suspense>
            </div>

            {/* Live Vertical 9:16 Preview Column (Top-first on mobile for Maker & Kinetic, right column on desktop) */}
            {showPreview && (
              <div
                id="live-reel-preview"
                className={`min-w-0 lg:sticky lg:top-20 lg:self-start ${
                  activeSection === 'maker' || activeSection === 'kinetic'
                    ? 'order-first lg:order-last'
                    : 'order-last'
                }`}
              >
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

        {/* Mobile Timeline Bottom Sheet */}
        {isMobile && (
          <AdaptiveSheet
            open={timelineDockOpen}
            onClose={() => setTimelineDockOpen(false)}
            title="Multi-Track Timeline"
            subtitle={`${project.slides.length} slides · ${project.subtitles.length} cues`}
          >
            <Suspense fallback={sectionFallback}>
              <Step7VideoEditor
                project={project}
                showHindiTips={studioPrefs.showHindiTips}
                currentTime={currentTime}
                isPlaying={isPlaying}
                onTimeChange={setCurrentTime}
                onPlayingChange={setIsPlaying}
                onChange={updateProject}
                onPrevStep={() => setTimelineDockOpen(false)}
                onProceedToRender={() => {
                  setTimelineDockOpen(false);
                  setStudioPanelMode('export');
                }}
                compactDock
                onCollapseDock={() => setTimelineDockOpen(false)}
              />
            </Suspense>
          </AdaptiveSheet>
        )}

        {/* Mobile 5-Item Thumb-Zone Bottom Navigation Bar (Never rendered on Desktop >= 1024px) */}
        {!hideMobileBottomNav && (
          <nav
            aria-label="Mobile studio navigation"
            className="lg:hidden fixed bottom-0 left-0 right-0 z-30 min-h-[60px] pb-[env(safe-area-inset-bottom)] bg-[#111115]/95 backdrop-blur-md border-t border-white/10 grid grid-cols-5 items-center px-1"
          >
            {(
              [
                { id: 'home', label: 'Home', icon: Home },
                { id: 'maker', label: 'Shayari Reel', icon: Film },
                { id: 'music', label: 'Music', icon: Music },
                { id: 'projects', label: 'Projects', icon: FolderOpen },
                { id: 'assistant', label: 'AI Assistant', icon: Sparkles },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active =
                tab.id === 'assistant'
                  ? false
                  : activeSection === tab.id && studioPanelMode === 'default';
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    if (tab.id === 'assistant') {
                      setAssistantPanelOpen(true);
                    } else {
                      setAssistantPanelOpen(false);
                      handleNavigate(tab.id);
                    }
                  }}
                  className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 px-0.5 rounded-xl transition-colors cursor-pointer ${
                    active ? 'text-amber-400' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Icon className="w-4.5 h-4.5 shrink-0" />
                  <span className="text-[10px] font-medium leading-none truncate max-w-full">
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </nav>
        )}
      </div>

      {/* Docked Desktop / Fullscreen Mobile ReelSuno AI Companion */}
      {!(activeSection === 'assistant' && studioPanelMode === 'default') && (
        <FloatingAiAssistantBot
          project={project}
          preferences={creativePrefs}
          individualMemory={individualMemory}
          globalIntelligence={globalIntelligence}
          projects={projects}
          downloads={downloads}
          savedAudio={savedAudio}
          savedMusicTracks={savedMusicTracks}
          favorites={favorites}
          feedbackList={feedbackList}
          activeSection={activeSection}
          studioPanelMode={studioPanelMode}
          currentTime={currentTime}
          uid={firebaseUser?.uid ?? null}
          capabilities={capabilities}
          history={assistantHistory}
          isOpen={assistantPanelOpen}
          onOpenChange={setAssistantPanelOpen}
          panelWidth={assistantPanelWidth}
          onPanelWidthChange={setAssistantPanelWidth}
          onUpdateProject={updateProject}
          onApplyVerifiedUpdate={applyVerifiedProjectUpdate}
          onHistoryChange={handleUpdateActiveMessages}
          onRecordLearningEvent={handleRecordLearningEvent}
          onCreateReelFromShayari={handleCreateReelFromShayariDraft}
          onCapabilitiesDetected={setCapabilities}
          onNavigateMaker={() => handleNavigate('maker')}
        />
      )}

      {/* Transient Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#18181f] border border-amber-400/40 text-xs font-medium text-amber-100 shadow-xl max-w-[90vw] truncate"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
