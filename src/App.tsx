import React, { useCallback, useEffect, useState } from 'react';
import {
  BrainCircuit,
  Download,
  Film,
  FolderKanban,
  Heart,
  Library,
  Mic2,
  PlusCircle,
  Save,
  Settings,
  ShieldCheck,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  AiProviderId,
  DashboardSection,
  DesignedVoicePersona,
  DirectorChatMessage,
  EditorStep,
  EmotionProfile,
  FavoriteShayariItem,
  FavoriteVoiceEntry,
  LearningMemoryState,
  NarrationProjectItem,
  ReelProject,
  ReelSlide,
  ReelTemplateId,
  RenderedDownloadItem,
  SavedAudioItem,
  ServerCapabilityStatus,
  ShayariTheme,
  StudioPreferences,
  UserProfileRecord,
  VoiceFeedbackTag,
} from './types/reel';
import {
  BUNDLED_AESTHETIC_BACKDROPS,
  createBlankProject,
  createLabelledDemoProject,
  distributeSlidesAcrossDuration,
  splitShayariIntoSubtitleCues,
} from './lib/sampleTemplates';
import { ROYALTY_FREE_LIBRARY } from './lib/musicEngine';
import { getReelTemplatePreset } from './lib/voiceCatalog';
import {
  deleteCustomEmotionLocal,
  deleteFavoriteShayariLocal,
  deleteFavoriteVoiceLocal,
  deleteNarrationProjectLocal,
  deleteProjectLocal,
  deleteRenderedDownload,
  deleteSavedAudioLocal,
  deleteVoicePersonaLocal,
  exportLearningMemoryJson,
  listCustomEmotionsLocal,
  listDirectorHistoryLocal,
  listFavoriteShayariLocal,
  listFavoriteVoicesLocal,
  listNarrationProjectsLocal,
  listProjectsLocal,
  listRenderedDownloads,
  listSavedAudioLocal,
  listVoicePersonasLocal,
  loadLearningMemoryLocal,
  loadStudioPreferences,
  resetLearningMemoryLocal,
  saveAudioLocal,
  saveCustomEmotionLocal,
  saveDirectorHistoryLocal,
  saveFavoriteShayariLocal,
  saveFavoriteVoiceLocal,
  saveLearningMemoryLocal,
  saveNarrationProjectLocal,
  saveProjectLocal,
  saveStudioPreferences,
  saveVoicePersonaLocal,
} from './lib/storageDb';
import {
  applyFeedbackToLearningMemory,
  createDefaultLearningMemory,
} from './lib/localAssistant';
import {
  deleteFavoriteShayariFromCloud,
  deleteFavoriteVoiceFromCloud,
  deleteNarrationProjectFromCloud,
  deleteProjectFromCloudFirestore,
  deleteSavedAudioFromCloud,
  deleteVoicePersonaFromCloud,
  ensureUserProfileInFirestore,
  fetchFavoriteShayariFromCloud,
  fetchNarrationProjectsFromCloud,
  fetchProjectsFromCloudFirestore,
  fetchVoicePersonasFromCloud,
  isStandaloneFirebaseConfigured,
  signInWithGoogleNewFirebase,
  signOutNewFirebase,
  subscribeToFirebaseAuth,
  syncCustomEmotionToCloud,
  syncFavoriteShayariToCloud,
  syncFavoriteVoiceToCloud,
  syncNarrationProjectToCloud,
  syncProjectToCloudFirestore,
  syncSavedAudioMetadataToCloud,
  syncVoicePersonaToCloud,
} from './lib/firebaseOptional';
import { VerticalReelPreview } from './components/VerticalReelPreview';
import { Step1Content } from './components/steps/Step1Content';
import { Step2Images } from './components/steps/Step2Images';
import { Step3VideoSettings } from './components/steps/Step3VideoSettings';
import { Step4VoiceStudio } from './components/steps/Step4VoiceStudio';
import { Step5MusicLibrary } from './components/steps/Step5MusicLibrary';
import { Step6Subtitles } from './components/steps/Step6Subtitles';
import { Step7VideoEditor } from './components/steps/Step7VideoEditor';
import { Step8ExportDownload } from './components/steps/Step8ExportDownload';
import { MyProjectsSection } from './components/sections/MyProjectsSection';
import { MyDownloadsSection } from './components/sections/MyDownloadsSection';
import { MyAudioSection } from './components/sections/MyAudioSection';
import { FavoriteShayariSection } from './components/sections/FavoriteShayariSection';
import { AiVoiceStudioSection } from './components/sections/AiVoiceStudioSection';
import { VoiceDirectorSection } from './components/sections/VoiceDirectorSection';
import { ConnectionCenterSection } from './components/sections/ConnectionCenterSection';
import {
  SettingsSection,
  type IncomingChatGptDraft,
} from './components/sections/SettingsSection';

const WORKFLOW_STEPS: Array<{
  step: EditorStep;
  label: string;
  hindi: string;
}> = [
  { step: 1, label: '1. Shayari', hindi: 'शायरी' },
  { step: 2, label: '2. Images', hindi: 'तस्वीरें' },
  { step: 3, label: '3. Video', hindi: 'सेटिंग्स' },
  { step: 4, label: '4. Voice', hindi: 'आवाज़' },
  { step: 5, label: '5. Music', hindi: 'संगीत' },
  { step: 6, label: '6. Subtitles', hindi: 'सबटाइटल' },
  { step: 7, label: '7. Editor', hindi: 'एडिटर' },
  { step: 8, label: '8. Export MP4', hindi: 'डाउनलोड' },
];

export default function App() {
  const [preferences, setPreferences] = useState<StudioPreferences>(() =>
    loadStudioPreferences()
  );
  const [activeSection, setActiveSection] = useState<DashboardSection>('create');
  const [activeStep, setActiveStep] = useState<EditorStep>(1);

  const [project, setProject] = useState<ReelProject>(() => {
    const prefs = loadStudioPreferences();
    return createBlankProject(prefs.defaultResolution, prefs.defaultDuration);
  });

  const [savedProjects, setSavedProjects] = useState<ReelProject[]>([]);
  const [savedAudio, setSavedAudio] = useState<SavedAudioItem[]>([]);
  const [favoriteShayari, setFavoriteShayari] = useState<FavoriteShayariItem[]>([]);
  const [savedPersonas, setSavedPersonas] = useState<DesignedVoicePersona[]>([]);
  const [narrationProjects, setNarrationProjects] = useState<NarrationProjectItem[]>([]);
  const [learningMemory, setLearningMemory] = useState<LearningMemoryState>(() =>
    createDefaultLearningMemory()
  );
  const [customEmotions, setCustomEmotions] = useState<EmotionProfile[]>([]);
  const [favoriteVoices, setFavoriteVoices] = useState<FavoriteVoiceEntry[]>([]);
  const [directorHistory, setDirectorHistory] = useState<DirectorChatMessage[]>([]);
  const [downloads, setDownloads] = useState<RenderedDownloadItem[]>([]);
  const [saveNotice, setSaveNotice] = useState<string>('');

  // Preview playback state
  const [previewTime, setPreviewTime] = useState<number>(0);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState<boolean>(false);

  // Server capability status
  const [serverStatus, setServerStatus] = useState<ServerCapabilityStatus>({
    geminiConfigured: false,
    ttsConfigured: false,
    mp3EncoderAvailable: false,
    imageSearchConfigured: false,
    chatgptEndpointReady: true,
    chatgptSecretConfigured: false,
    pendingChatGptCount: 0,
  });

  // Standalone Firebase Auth state (reelsuno-e37d8)
  const firebaseConfigured = isStandaloneFirebaseConfigured();
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfileRecord | null>(null);

  const refreshServerStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/status');
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = (await res.json()) as ServerCapabilityStatus;
        setServerStatus(data);
      }
    } catch {
      // Keep default status if backend is unreachable (e.g., static Hosting)
    }
  }, []);

  useEffect(() => {
    refreshServerStatus();
  }, [refreshServerStatus]);

  useEffect(() => {
    const unsub = subscribeToFirebaseAuth((u) => {
      setFirebaseUser(u);
      if (u) {
        ensureUserProfileInFirestore(u)
          .then((profile) => {
            setUserProfile(profile);
            // Automatically open the one-time Connection Center only for first-time setup
            if (!profile.setupCompleted) {
              setActiveSection('connections');
            }
          })
          .catch(() => undefined);
      } else {
        setUserProfile(null);
      }
    });
    return unsub;
  }, []);

  // Load saved local projects, audio, favourites & downloads on mount
  useEffect(() => {
    listProjectsLocal()
      .then((items) => {
        if (items.length > 0) {
          setSavedProjects(items);
          setProject(items[0]);
        } else {
          const demo = createLabelledDemoProject();
          saveProjectLocal(demo)
            .then(() => {
              setSavedProjects([demo]);
            })
            .catch(() => undefined);
        }
      })
      .catch(() => undefined);

    listRenderedDownloads()
      .then((items) => setDownloads(items))
      .catch(() => undefined);

    listSavedAudioLocal()
      .then((items) => setSavedAudio(items))
      .catch(() => undefined);

    listFavoriteShayariLocal()
      .then((items) => setFavoriteShayari(items))
      .catch(() => undefined);

    listVoicePersonasLocal()
      .then((items) => setSavedPersonas(items))
      .catch(() => undefined);

    listNarrationProjectsLocal()
      .then((items) => setNarrationProjects(items))
      .catch(() => undefined);

    loadLearningMemoryLocal()
      .then((mem) => setLearningMemory(mem))
      .catch(() => undefined);

    listCustomEmotionsLocal()
      .then((items) => setCustomEmotions(items))
      .catch(() => undefined);

    listFavoriteVoicesLocal()
      .then((items) => setFavoriteVoices(items))
      .catch(() => undefined);

    listDirectorHistoryLocal()
      .then((items) => setDirectorHistory(items))
      .catch(() => undefined);
  }, []);

  // Auto-save active project to local IndexedDB after edits
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!project.shayariText.trim() && project.slides.length === 0 && !project.isDemo) {
        return;
      }
      saveProjectLocal(project)
        .then(() => listProjectsLocal())
        .then((all) => setSavedProjects(all))
        .catch(() => undefined);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [project]);

  const showToast = (msg: string) => {
    setSaveNotice(msg);
    window.setTimeout(() => setSaveNotice(''), 2800);
  };

  const updateProject = useCallback((updater: (prev: ReelProject) => ReelProject) => {
    setProject((prev) => ({
      ...updater(prev),
      updatedAt: new Date().toISOString(),
    }));
  }, []);

  const handleUpdateLearningMemory = useCallback(
    async (updater: (prev: LearningMemoryState) => LearningMemoryState) => {
      setLearningMemory((prev) => {
        const next = updater(prev);
        saveLearningMemoryLocal(next).catch(() => undefined);
        return next;
      });
    },
    []
  );

  const handleVoiceFeedback = useCallback(
    (
      tag: VoiceFeedbackTag,
      meta: {
        note?: string;
        providerUsed?: AiProviderId;
        voiceId?: string;
        emotionId?: string;
        contextLabel?: string;
      }
    ) => {
      setLearningMemory((prev) => {
        const next = applyFeedbackToLearningMemory(prev, tag, meta);
        saveLearningMemoryLocal(next).catch(() => undefined);
        return next;
      });
      showToast(
        learningMemory.learningEnabled
          ? `Feedback "${tag}" saved to local preferences`
          : 'Learning is paused — feedback not applied'
      );
    },
    [learningMemory.learningEnabled]
  );

  const handleManualSaveProject = async () => {
    await saveProjectLocal(project);
    const all = await listProjectsLocal();
    setSavedProjects(all);
    if (firebaseConfigured && firebaseUser) {
      await syncProjectToCloudFirestore(project).catch(() => undefined);
      showToast('Saved locally & synced to Firestore');
    } else {
      showToast('Project saved');
    }
  };

  const handleCreateNewBlank = () => {
    setIsPreviewPlaying(false);
    setPreviewTime(0);
    const blank = createBlankProject(
      preferences.defaultResolution,
      preferences.defaultDuration
    );
    setProject(blank);
    setActiveStep(1);
    setActiveSection('create');
  };

  const handleLoadDemoProject = async () => {
    setIsPreviewPlaying(false);
    setPreviewTime(0);
    const demo = createLabelledDemoProject();
    setProject(demo);
    await saveProjectLocal(demo);
    const all = await listProjectsLocal();
    setSavedProjects(all);
    setActiveStep(1);
    setActiveSection('create');
  };

  // One-click Automatic Reel Maker combining Shayari, voiceover, template, music, slides, subtitles & ReelSuno branding
  const handleAutoMakeReel = (templateId: ReelTemplateId) => {
    const preset = getReelTemplatePreset(templateId);
    const matchingTrack =
      ROYALTY_FREE_LIBRARY.find((t) => t.category === preset.musicCategory) ||
      ROYALTY_FREE_LIBRARY[0];

    setIsPreviewPlaying(false);
    setPreviewTime(0);

    setProject((prev) => {
      const nextSlides: ReelSlide[] =
        prev.slides.length > 0
          ? prev.slides.map((s) => ({
              ...s,
              effect: preset.effect,
              transition: preset.transition,
            }))
          : [
              BUNDLED_AESTHETIC_BACKDROPS[preset.defaultBackdropIndex],
              BUNDLED_AESTHETIC_BACKDROPS[(preset.defaultBackdropIndex + 1) % BUNDLED_AESTHETIC_BACKDROPS.length],
              BUNDLED_AESTHETIC_BACKDROPS[(preset.defaultBackdropIndex + 2) % BUNDLED_AESTHETIC_BACKDROPS.length],
            ].map((b, idx) => ({
              id: `auto-slide-${idx + 1}-${Date.now()}`,
              name: b.name,
              imageUrl: b.url,
              duration: Number((prev.duration / 3).toFixed(2)),
              zoom: 1.06,
              panX: 0,
              panY: 0,
              fitMode: 'cover',
              effect: preset.effect,
              transition: preset.transition,
              attribution: 'ReelSuno Studio Original Asset',
            }));

      const nextDuration = prev.duration;
      return {
        ...prev,
        isDemo: false,
        reelTemplate: templateId,
        showBranding: true,
        globalEffect: preset.effect,
        globalTransition: preset.transition,
        slides: distributeSlidesAcrossDuration(nextSlides, nextDuration),
        music: {
          ...prev.music,
          source: prev.music.source === 'uploaded' ? 'uploaded' : 'library',
          trackId: matchingTrack.id,
          title: `${matchingTrack.titleHindi} · ${matchingTrack.title}`,
          category: matchingTrack.category,
        },
        subtitleStyle: {
          ...prev.subtitleStyle,
          ...preset.subtitleStyle,
        },
        subtitles:
          prev.shayariText.trim().length > 0
            ? splitShayariIntoSubtitleCues(prev.shayariText, nextDuration)
            : prev.subtitles,
        updatedAt: new Date().toISOString(),
      };
    });

    setActiveSection('create');
    setActiveStep(8);
    showToast(`Applied ${templateId} Reel template & ready to preview / export MP4`);
  };

  const handleSaveFavoriteShayari = async (payload: {
    title: string;
    theme: ShayariTheme;
    script: 'hindi' | 'hinglish' | 'both';
    lineCount: number;
    shayariText: string;
    caption: string;
    hashtags: string[];
  }) => {
    const item: FavoriteShayariItem = {
      id: crypto.randomUUID(),
      ...payload,
      createdAt: new Date().toISOString(),
    };
    await saveFavoriteShayariLocal(item);
    if (firebaseConfigured && firebaseUser) {
      await syncFavoriteShayariToCloud(item).catch(() => undefined);
    }
    const all = await listFavoriteShayariLocal();
    setFavoriteShayari(all);
  };

  const handleSaveAudioToLibrary = async (item: SavedAudioItem) => {
    await saveAudioLocal(item);
    if (firebaseConfigured && firebaseUser) {
      await syncSavedAudioMetadataToCloud(item).catch(() => undefined);
    }
    const all = await listSavedAudioLocal();
    setSavedAudio(all);
  };

  const handleImportChatGptDraft = async (draft: IncomingChatGptDraft) => {
    setIsPreviewPlaying(false);
    setPreviewTime(0);

    const matchingTrack =
      ROYALTY_FREE_LIBRARY.find((t) => t.category === draft.musicStyle) ||
      ROYALTY_FREE_LIBRARY[0];

    const importedSlides: ReelSlide[] =
      draft.imageUrls.length > 0
        ? draft.imageUrls.map((url, idx) => ({
            id: `imported-slide-${idx + 1}`,
            name: `Imported Image ${idx + 1}`,
            imageUrl: url,
            duration: Number((draft.duration / draft.imageUrls.length).toFixed(2)),
            zoom: 1.05,
            panX: 0,
            panY: 0,
            fitMode: 'cover',
            effect: 'zoom-in',
            transition: 'crossfade',
          }))
        : [
            {
              id: `imported-backdrop-1`,
              name: BUNDLED_AESTHETIC_BACKDROPS[0].name,
              imageUrl: BUNDLED_AESTHETIC_BACKDROPS[0].url,
              duration: draft.duration / 2,
              zoom: 1.06,
              panX: 0,
              panY: 0,
              fitMode: 'cover',
              effect: 'zoom-in',
              transition: 'crossfade',
            },
            {
              id: `imported-backdrop-2`,
              name: BUNDLED_AESTHETIC_BACKDROPS[2].name,
              imageUrl: BUNDLED_AESTHETIC_BACKDROPS[2].url,
              duration: draft.duration / 2,
              zoom: 1.06,
              panX: 0,
              panY: 0,
              fitMode: 'cover',
              effect: 'zoom-out',
              transition: 'crossfade',
            },
          ];

    const base = createBlankProject(preferences.defaultResolution, draft.duration);
    const populated: ReelProject = {
      ...base,
      title: draft.title,
      shayariText: draft.shayariText,
      caption: draft.caption,
      hashtags: draft.hashtags.length > 0 ? draft.hashtags : base.hashtags,
      duration: draft.duration,
      slides: distributeSlidesAcrossDuration(importedSlides, draft.duration),
      voiceover: {
        ...base.voiceover,
        gender: draft.voiceGender,
        style: draft.voiceStyle,
      },
      music: {
        ...base.music,
        source: 'library',
        trackId: matchingTrack.id,
        title: `${matchingTrack.titleHindi} · ${matchingTrack.title}`,
        category: matchingTrack.category,
      },
      subtitles: splitShayariIntoSubtitleCues(draft.shayariText, draft.duration),
    };

    setProject(populated);
    await saveProjectLocal(populated);
    const all = await listProjectsLocal();
    setSavedProjects(all);
    setActiveStep(1);
    setActiveSection('create');
  };

  const sidebarItems: Array<{
    id: DashboardSection;
    label: string;
    hindi: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'connections', label: 'Connection Center', hindi: 'लॉगिन व कनेक्शन', icon: ShieldCheck },
    { id: 'director', label: 'AI Voice Director', hindi: 'क्रिएटिव असिस्टेंट', icon: BrainCircuit },
    { id: 'ai-voice', label: 'AI Voice Studio', hindi: 'आवाज़ व वीडियो डब', icon: Sparkles },
    { id: 'shayari', label: 'Create Shayari', hindi: 'शायरी बनाएँ', icon: Wand2 },
    { id: 'voice', label: 'Generate Voice', hindi: 'आवाज़ स्टूडियो', icon: Mic2 },
    { id: 'create', label: 'Create Reel', hindi: 'नई रील बनाएँ', icon: PlusCircle },
    { id: 'projects', label: 'My Projects', hindi: 'मेरे प्रोजेक्ट्स', icon: FolderKanban },
    { id: 'audio', label: 'My Audio', hindi: 'मेरी आवाज़ें', icon: Library },
    { id: 'downloads', label: 'Download History', hindi: 'डाउनलोड हिस्ट्री', icon: Download },
    { id: 'favorites', label: 'Favourite Shayari', hindi: 'पसंदीदा शायरी', icon: Heart },
    { id: 'settings', label: 'Settings', hindi: 'सेटिंग्स', icon: Settings },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#0a0710] text-zinc-100 overflow-x-clip">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 sm:gap-6 lg:gap-8 px-3.5 sm:px-6 py-3 bg-[#0d0916]/95 backdrop-blur border-b border-violet-300/12">
        <button
          type="button"
          onClick={() => setActiveSection('create')}
          className="min-h-[40px] inline-flex items-center text-lg font-bold tracking-tight bg-gradient-to-r from-white via-violet-200 to-pink-300 bg-clip-text text-transparent whitespace-nowrap shrink-0 cursor-pointer font-display"
        >
          ReelSuno
        </button>

        {/* 5 concise single-line text navigation links */}
        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-zinc-400">
          {(
            [
              { id: 'director', label: 'AI Director' },
              { id: 'ai-voice', label: 'Voice Studio' },
              { id: 'shayari', label: 'Shayari' },
              { id: 'create', label: 'Create Reel' },
              { id: 'projects', label: 'My Projects' },
            ] as Array<{ id: DashboardSection; label: string }>
          ).map((nav) => (
            <button
              key={nav.id}
              type="button"
              onClick={() => {
                setIsPreviewPlaying(false);
                setActiveSection(nav.id);
              }}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer py-0.5 border-b-2 ${
                activeSection === nav.id
                  ? 'text-white border-pink-500'
                  : 'border-transparent hover:text-zinc-100'
              }`}
            >
              {nav.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setIsPreviewPlaying(false);
              setActiveSection('connections');
            }}
            className="min-h-[40px] px-3 py-2 text-xs font-medium text-violet-200 bg-[#161024] hover:bg-violet-500/20 border border-violet-300/20 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {firebaseUser ? 'Account & Usage' : 'Sign In / Setup'}
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPreviewPlaying(false);
              setActiveSection('create');
              setActiveStep(8);
            }}
            className="min-h-[40px] px-3.5 sm:px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Export MP4
          </button>
        </div>
      </header>

      {/* Studio Workspace Shell: Sidebar + Main Content */}
      <div className="flex-1 flex flex-col md:flex-row max-w-[1680px] w-full mx-auto min-w-0">
        {/* Desktop Dashboard Sidebar (8 Sections) */}
        <aside className="hidden md:flex md:w-56 lg:w-60 shrink-0 flex-col justify-between p-4 border-r border-violet-300/12 bg-[#0d0915]">
          <div className="space-y-5">
            <div className="px-2 pt-1">
              <p className="text-xs font-medium text-violet-300">
                Apni Shayari, Apni Awaaz, Apni Reel.
              </p>
              <p className="text-[11px] text-zinc-500 mt-0.5">
                Hindi AI Voice & 9:16 Studio
              </p>
            </div>

            <div className="space-y-1">
              {sidebarItems.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setIsPreviewPlaying(false);
                      setActiveSection(item.id);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-gradient-to-r from-violet-600/25 to-pink-600/20 text-white border border-violet-400/25'
                        : 'text-zinc-400 hover:text-zinc-100 hover:bg-violet-500/8'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-pink-400' : ''}`} />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{item.label}</div>
                      <div className="text-[11px] text-zinc-500 truncate">{item.hindi}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 pt-4 border-t border-violet-300/10">
            <button
              type="button"
              onClick={handleCreateNewBlank}
              className="w-full py-2 px-3 rounded-lg border border-violet-300/20 hover:bg-violet-500/10 text-xs font-medium text-zinc-200 transition-colors whitespace-nowrap cursor-pointer"
            >
              + Blank Project
            </button>
            <button
              type="button"
              onClick={handleLoadDemoProject}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#161024] hover:bg-violet-500/15 border border-violet-300/15 text-xs font-medium text-violet-200 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-pink-400" />
              <span>Load Demo Project</span>
            </button>
          </div>
        </aside>

        {/* Mobile Horizontal Section Switcher */}
        <div className="md:hidden flex items-center gap-1.5 overflow-x-auto px-3.5 py-2.5 bg-[#0e0a17] border-b border-violet-300/10 max-w-full">
          {sidebarItems.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setIsPreviewPlaying(false);
                setActiveSection(tab.id);
              }}
              className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                activeSection === tab.id
                  ? 'bg-gradient-to-r from-violet-600 to-pink-600 text-white'
                  : 'bg-[#161024] text-zinc-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Main Workspace Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 min-w-0">
          {saveNotice && (
            <div className="mb-4 px-4 py-2.5 rounded-xl bg-emerald-500/12 border border-emerald-400/25 text-xs text-emerald-200">
              {saveNotice}
            </div>
          )}

          {activeSection === 'connections' && (
            <ConnectionCenterSection
              firebaseUser={firebaseUser}
              userProfile={userProfile}
              serverStatus={serverStatus}
              showHindiTips={preferences.showHindiTips}
              onProfileUpdated={setUserProfile}
              onFinishSetup={() => {
                setActiveSection('ai-voice');
                showToast('Your ReelSuno Studio is Ready!');
              }}
            />
          )}

          {activeSection === 'director' && (
            <VoiceDirectorSection
              project={project}
              serverStatus={serverStatus}
              showHindiTips={preferences.showHindiTips}
              learningMemory={learningMemory}
              customEmotions={customEmotions}
              favoriteVoices={favoriteVoices}
              savedPersonas={savedPersonas}
              directorHistory={directorHistory}
              onUpdateProject={updateProject}
              onUpdateLearningMemory={handleUpdateLearningMemory}
              onResetLearningMemory={async () => {
                const fresh = await resetLearningMemoryLocal();
                setLearningMemory(fresh);
                showToast('Learning memory reset');
              }}
              onExportLearningJson={async () => {
                const json = await exportLearningMemoryJson();
                const blob = new Blob([json], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `reelsuno-learning-memory-${new Date().toISOString().slice(0, 10)}.json`;
                a.click();
                URL.revokeObjectURL(url);
                showToast('Exported learning memory JSON');
              }}
              onSaveCustomEmotion={async (profile) => {
                await saveCustomEmotionLocal(profile);
                if (firebaseConfigured && firebaseUser) {
                  await syncCustomEmotionToCloud(profile).catch(() => undefined);
                }
                setCustomEmotions(await listCustomEmotionsLocal());
                showToast(`Saved emotion "${profile.name}"`);
              }}
              onDeleteCustomEmotion={async (id) => {
                await deleteCustomEmotionLocal(id);
                setCustomEmotions(await listCustomEmotionsLocal());
              }}
              onSaveFavoriteVoice={async (entry) => {
                await saveFavoriteVoiceLocal(entry);
                if (firebaseConfigured && firebaseUser) {
                  await syncFavoriteVoiceToCloud(entry).catch(() => undefined);
                }
                setFavoriteVoices(await listFavoriteVoicesLocal());
                showToast(`Saved favourite voice "${entry.name}"`);
              }}
              onDeleteFavoriteVoice={async (id) => {
                await deleteFavoriteVoiceLocal(id);
                if (firebaseConfigured && firebaseUser) {
                  await deleteFavoriteVoiceFromCloud(id).catch(() => undefined);
                }
                setFavoriteVoices(await listFavoriteVoicesLocal());
              }}
              onSavePersona={async (persona) => {
                await saveVoicePersonaLocal(persona);
                if (firebaseConfigured && firebaseUser) {
                  await syncVoicePersonaToCloud(persona).catch(() => undefined);
                }
                setSavedPersonas(await listVoicePersonasLocal());
                showToast(`Saved voice persona "${persona.name}"`);
              }}
              onSaveDirectorHistory={async (messages) => {
                setDirectorHistory(messages);
                await saveDirectorHistoryLocal(messages);
              }}
              onVoiceFeedback={handleVoiceFeedback}
              onNavigateSection={(sec) => {
                setIsPreviewPlaying(false);
                setActiveSection(sec);
              }}
              onApplyTemplate={(templateId) => {
                const preset = getReelTemplatePreset(templateId);
                updateProject((prev) => ({
                  ...prev,
                  reelTemplate: templateId,
                  globalEffect: preset.effect,
                  globalTransition: preset.transition,
                  subtitleStyle: { ...prev.subtitleStyle, ...preset.subtitleStyle },
                }));
                showToast(`Applied ${templateId} template`);
              }}
              onRefreshServerStatus={refreshServerStatus}
            />
          )}

          {activeSection === 'ai-voice' && (
            <AiVoiceStudioSection
              serverStatus={serverStatus}
              showHindiTips={preferences.showHindiTips}
              savedPersonas={savedPersonas}
              narrationProjects={narrationProjects}
              learningEnabled={learningMemory.learningEnabled}
              onVoiceFeedback={handleVoiceFeedback}
              onSavePersona={async (persona) => {
                await saveVoicePersonaLocal(persona);
                if (firebaseConfigured && firebaseUser) {
                  await syncVoicePersonaToCloud(persona).catch(() => undefined);
                }
                const all = await listVoicePersonasLocal();
                setSavedPersonas(all);
                showToast(`Saved voice persona "${persona.name}"`);
              }}
              onDeletePersona={async (id) => {
                await deleteVoicePersonaLocal(id);
                if (firebaseConfigured && firebaseUser) {
                  await deleteVoicePersonaFromCloud(id).catch(() => undefined);
                }
                const all = await listVoicePersonasLocal();
                setSavedPersonas(all);
              }}
              onSaveNarrationProject={async (item) => {
                await saveNarrationProjectLocal(item);
                if (firebaseConfigured && firebaseUser) {
                  await syncNarrationProjectToCloud(item).catch(() => undefined);
                }
                const all = await listNarrationProjectsLocal();
                setNarrationProjects(all);
                showToast('Saved Voice Studio project');
              }}
              onDeleteNarrationProject={async (id) => {
                await deleteNarrationProjectLocal(id);
                if (firebaseConfigured && firebaseUser) {
                  await deleteNarrationProjectFromCloud(id).catch(() => undefined);
                }
                const all = await listNarrationProjectsLocal();
                setNarrationProjects(all);
              }}
              onSaveAudioToLibrary={handleSaveAudioToLibrary}
              onSendAudioToReelCreator={(payload) => {
                setIsPreviewPlaying(false);
                setPreviewTime(0);
                updateProject((prev) => ({
                  ...prev,
                  isDemo: false,
                  title: payload.title || prev.title,
                  shayariText: payload.scriptText || prev.shayariText,
                  subtitles: payload.scriptText
                    ? splitShayariIntoSubtitleCues(payload.scriptText, prev.duration)
                    : prev.subtitles,
                  voiceover: {
                    ...prev.voiceover,
                    source: 'ai_tts',
                    label: payload.voiceLabel,
                    audioDataUrl: payload.audioDataUrl,
                    durationSec: payload.durationSec,
                    voiceId: payload.voiceId,
                    gender: payload.gender,
                    style: payload.style,
                    speed: payload.speed,
                    pitch: payload.pitch,
                  },
                }));
                setActiveSection('create');
                setActiveStep(8);
                showToast('Attached AI voiceover to your Reel!');
              }}
            />
          )}

          {activeSection === 'shayari' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 lg:gap-6 items-start min-w-0">
              <div className="xl:col-span-8 min-w-0 p-4 sm:p-5 lg:p-6 rounded-2xl bg-[#120d1d] border border-violet-300/12">
                <Step1Content
                  project={project}
                  serverStatus={serverStatus}
                  showHindiTips={preferences.showHindiTips}
                  standaloneMode
                  onChange={updateProject}
                  onGoToVoiceStudio={() => setActiveSection('voice')}
                  onAutoMakeReel={handleAutoMakeReel}
                  onSaveFavoriteShayari={handleSaveFavoriteShayari}
                />
              </div>
              <div className="xl:col-span-4 min-w-0 xl:sticky xl:top-20">
                <VerticalReelPreview
                  project={project}
                  currentTime={previewTime}
                  onTimeChange={setPreviewTime}
                  isPlaying={isPreviewPlaying}
                  onPlayingChange={setIsPreviewPlaying}
                  onJumpToExport={() => {
                    setActiveSection('create');
                    setActiveStep(8);
                  }}
                />
              </div>
            </div>
          )}

          {activeSection === 'voice' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 lg:gap-6 items-start min-w-0">
              <div className="xl:col-span-8 min-w-0 p-4 sm:p-5 lg:p-6 rounded-2xl bg-[#120d1d] border border-violet-300/12">
                <Step4VoiceStudio
                  project={project}
                  serverStatus={serverStatus}
                  showHindiTips={preferences.showHindiTips}
                  standaloneMode
                  onChange={updateProject}
                  onSaveAudioToLibrary={handleSaveAudioToLibrary}
                  onAutoMakeReel={handleAutoMakeReel}
                />
              </div>
              <div className="xl:col-span-4 min-w-0 xl:sticky xl:top-20">
                <VerticalReelPreview
                  project={project}
                  currentTime={previewTime}
                  onTimeChange={setPreviewTime}
                  isPlaying={isPreviewPlaying}
                  onPlayingChange={setIsPreviewPlaying}
                  onJumpToExport={() => {
                    setActiveSection('create');
                    setActiveStep(8);
                  }}
                />
              </div>
            </div>
          )}

          {activeSection === 'create' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-violet-300/12">
                <div>
                  <div className="text-xs text-violet-300 font-medium">
                    Apni Shayari, Apni Awaaz, Apni Reel.
                    {project.isDemo && (
                      <span className="ml-2 text-amber-300">
                        · Sample Demo Project (Editable)
                      </span>
                    )}
                  </div>
                  <h1 className="text-lg sm:text-xl font-semibold text-white mt-0.5">
                    {project.title || 'Untitled Shayari Reel'}
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleLoadDemoProject}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-violet-300/20 bg-[#150f23] hover:bg-violet-500/10 text-zinc-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-pink-400" />
                    <span>Try Sample Demo</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleManualSaveProject}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-violet-300/20 bg-[#150f23] hover:bg-violet-500/10 text-zinc-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save Project</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveStep(8)}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Film className="w-3.5 h-3.5" />
                    <span>Create MP4</span>
                  </button>
                </div>
              </div>

              {/* 8-Step Guided Workflow Stepper */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full">
                {WORKFLOW_STEPS.map((s) => {
                  const isCurrent = activeStep === s.step;
                  return (
                    <button
                      key={s.step}
                      type="button"
                      onClick={() => setActiveStep(s.step)}
                      className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isCurrent
                          ? 'bg-gradient-to-r from-violet-600 to-pink-600 text-white'
                          : 'bg-[#130e1f] border border-violet-300/12 text-zinc-300 hover:text-white hover:border-violet-300/30'
                      }`}
                    >
                      <span>{s.label}</span>
                      <span className="ml-1 opacity-80">· {s.hindi}</span>
                    </button>
                  );
                })}
              </div>

              {/* Two-Column Studio Grid */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 lg:gap-6 items-start min-w-0">
                <div className="xl:col-span-8 min-w-0 p-4 sm:p-5 lg:p-6 rounded-2xl bg-[#120d1d] border border-violet-300/12">
                  {activeStep === 1 && (
                    <Step1Content
                      project={project}
                      serverStatus={serverStatus}
                      showHindiTips={preferences.showHindiTips}
                      onChange={updateProject}
                      onNextStep={() => setActiveStep(2)}
                      onAutoMakeReel={handleAutoMakeReel}
                      onSaveFavoriteShayari={handleSaveFavoriteShayari}
                    />
                  )}
                  {activeStep === 2 && (
                    <Step2Images
                      project={project}
                      serverStatus={serverStatus}
                      showHindiTips={preferences.showHindiTips}
                      onChange={updateProject}
                      onPrevStep={() => setActiveStep(1)}
                      onNextStep={() => setActiveStep(3)}
                    />
                  )}
                  {activeStep === 3 && (
                    <Step3VideoSettings
                      project={project}
                      showHindiTips={preferences.showHindiTips}
                      onChange={updateProject}
                      onPrevStep={() => setActiveStep(2)}
                      onNextStep={() => setActiveStep(4)}
                    />
                  )}
                  {activeStep === 4 && (
                    <Step4VoiceStudio
                      project={project}
                      serverStatus={serverStatus}
                      showHindiTips={preferences.showHindiTips}
                      onChange={updateProject}
                      onPrevStep={() => setActiveStep(3)}
                      onNextStep={() => setActiveStep(5)}
                      onSaveAudioToLibrary={handleSaveAudioToLibrary}
                    />
                  )}
                  {activeStep === 5 && (
                    <Step5MusicLibrary
                      project={project}
                      showHindiTips={preferences.showHindiTips}
                      onChange={updateProject}
                      onPrevStep={() => setActiveStep(4)}
                      onNextStep={() => setActiveStep(6)}
                    />
                  )}
                  {activeStep === 6 && (
                    <Step6Subtitles
                      project={project}
                      showHindiTips={preferences.showHindiTips}
                      onChange={updateProject}
                      onSeekPreview={(t) => {
                        setIsPreviewPlaying(false);
                        setPreviewTime(t);
                      }}
                      onPrevStep={() => setActiveStep(5)}
                      onNextStep={() => setActiveStep(7)}
                    />
                  )}
                  {activeStep === 7 && (
                    <Step7VideoEditor
                      project={project}
                      showHindiTips={preferences.showHindiTips}
                      currentTime={previewTime}
                      isPlaying={isPreviewPlaying}
                      onTimeChange={setPreviewTime}
                      onPlayingChange={setIsPreviewPlaying}
                      onChange={updateProject}
                      onPrevStep={() => setActiveStep(6)}
                      onProceedToRender={() => setActiveStep(8)}
                    />
                  )}
                  {activeStep === 8 && (
                    <Step8ExportDownload
                      project={project}
                      lowEndOptimization={preferences.lowEndOptimization}
                      showHindiTips={preferences.showHindiTips}
                      onChange={updateProject}
                      onPrevStep={() => setActiveStep(7)}
                      onDownloadSaved={(savedItem) => {
                        setDownloads((prev) => [savedItem, ...prev]);
                      }}
                    />
                  )}
                </div>

                <div className="xl:col-span-4 min-w-0 xl:sticky xl:top-20">
                  <VerticalReelPreview
                    project={project}
                    currentTime={previewTime}
                    onTimeChange={setPreviewTime}
                    isPlaying={isPreviewPlaying}
                    onPlayingChange={setIsPreviewPlaying}
                    onJumpToExport={
                      activeStep !== 8
                        ? () => {
                            setIsPreviewPlaying(false);
                            setActiveStep(8);
                          }
                        : undefined
                    }
                  />
                </div>
              </div>
            </div>
          )}

          {activeSection === 'projects' && (
            <MyProjectsSection
              projects={savedProjects}
              activeProjectId={project.id}
              firebaseConfigured={firebaseConfigured}
              firebaseUser={firebaseUser}
              onOpenProject={(proj) => {
                setIsPreviewPlaying(false);
                setPreviewTime(0);
                setProject(proj);
                setActiveStep(1);
                setActiveSection('create');
              }}
              onCreateNewBlank={handleCreateNewBlank}
              onLoadDemoProject={handleLoadDemoProject}
              onDuplicateProject={async (proj) => {
                const copy: ReelProject = {
                  ...proj,
                  id: crypto.randomUUID(),
                  isDemo: false,
                  title: `${proj.title} (Copy)`,
                  createdAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString(),
                };
                await saveProjectLocal(copy);
                const all = await listProjectsLocal();
                setSavedProjects(all);
              }}
              onDeleteProject={async (id) => {
                await deleteProjectLocal(id);
                if (firebaseConfigured && firebaseUser) {
                  await deleteProjectFromCloudFirestore(id).catch(() => undefined);
                }
                const all = await listProjectsLocal();
                setSavedProjects(all);
              }}
              onSyncProjectToFirebase={syncProjectToCloudFirestore}
            />
          )}

          {activeSection === 'audio' && (
            <MyAudioSection
              audioItems={savedAudio}
              activeAudioDataUrl={project.voiceover.audioDataUrl}
              onAttachToReel={(item) => {
                updateProject((prev) => ({
                  ...prev,
                  voiceover: {
                    ...prev.voiceover,
                    source:
                      item.voiceId === 'uploaded' || item.voiceId === 'recorded'
                        ? item.voiceId
                        : 'ai_tts',
                    label: item.voiceLabel,
                    audioDataUrl: item.audioDataUrl,
                    durationSec: item.durationSec,
                    voiceId:
                      item.voiceId === 'uploaded' ||
                      item.voiceId === 'recorded' ||
                      item.voiceId === 'custom-design'
                        ? prev.voiceover.voiceId
                        : item.voiceId,
                    gender: item.gender,
                    style: item.style,
                    speed: item.speed,
                    pitch: item.pitch,
                  },
                }));
                showToast(`Attached "${item.title}" to active Reel`);
              }}
              onDeleteAudio={async (id) => {
                await deleteSavedAudioLocal(id);
                if (firebaseConfigured && firebaseUser) {
                  await deleteSavedAudioFromCloud(id).catch(() => undefined);
                }
                const all = await listSavedAudioLocal();
                setSavedAudio(all);
              }}
              onGoToVoiceStudio={() => setActiveSection('voice')}
            />
          )}

          {activeSection === 'downloads' && (
            <MyDownloadsSection
              downloads={downloads}
              onDeleteDownload={async (id) => {
                await deleteRenderedDownload(id);
                const all = await listRenderedDownloads();
                setDownloads(all);
              }}
              onGoToCreator={() => {
                setActiveSection('create');
                setActiveStep(8);
              }}
            />
          )}

          {activeSection === 'favorites' && (
            <FavoriteShayariSection
              items={favoriteShayari}
              onOpenInReelCreator={(item) => {
                setIsPreviewPlaying(false);
                setPreviewTime(0);
                updateProject((prev) => ({
                  ...prev,
                  isDemo: false,
                  title: item.title,
                  theme: item.theme,
                  shayariText: item.shayariText,
                  caption: item.caption || prev.caption,
                  hashtags: item.hashtags.length > 0 ? item.hashtags : prev.hashtags,
                  subtitles: splitShayariIntoSubtitleCues(item.shayariText, prev.duration),
                }));
                setActiveSection('create');
                setActiveStep(1);
              }}
              onSendToVoiceStudio={(item) => {
                setIsPreviewPlaying(false);
                setPreviewTime(0);
                updateProject((prev) => ({
                  ...prev,
                  isDemo: false,
                  title: item.title,
                  theme: item.theme,
                  shayariText: item.shayariText,
                  subtitles: splitShayariIntoSubtitleCues(item.shayariText, prev.duration),
                }));
                setActiveSection('voice');
              }}
              onDeleteFavorite={async (id) => {
                await deleteFavoriteShayariLocal(id);
                if (firebaseConfigured && firebaseUser) {
                  await deleteFavoriteShayariFromCloud(id).catch(() => undefined);
                }
                const all = await listFavoriteShayariLocal();
                setFavoriteShayari(all);
              }}
              onGoToShayariStudio={() => setActiveSection('shayari')}
            />
          )}

          {activeSection === 'settings' && (
            <SettingsSection
              preferences={preferences}
              serverStatus={serverStatus}
              firebaseConfigured={firebaseConfigured}
              firebaseUser={firebaseUser}
              onUpdatePreferences={(next) => {
                setPreferences(next);
                saveStudioPreferences(next);
              }}
              onRefreshServerStatus={refreshServerStatus}
              onFirebaseSignIn={async () => {
                await signInWithGoogleNewFirebase();
              }}
              onFirebaseSignOut={signOutNewFirebase}
              onPullCloudProjects={async () => {
                const [cloudProjects, cloudFavs, cloudPersonas, cloudNarrations] = await Promise.all([
                  fetchProjectsFromCloudFirestore(),
                  fetchFavoriteShayariFromCloud(),
                  fetchVoicePersonasFromCloud(),
                  fetchNarrationProjectsFromCloud(),
                ]);
                for (const cp of cloudProjects) {
                  await saveProjectLocal(cp);
                }
                for (const fav of cloudFavs) {
                  await saveFavoriteShayariLocal(fav);
                }
                for (const p of cloudPersonas) {
                  await saveVoicePersonaLocal(p);
                }
                for (const np of cloudNarrations) {
                  await saveNarrationProjectLocal(np);
                }
                const [mergedProjects, mergedFavs, mergedPersonas, mergedNarrations] =
                  await Promise.all([
                    listProjectsLocal(),
                    listFavoriteShayariLocal(),
                    listVoicePersonasLocal(),
                    listNarrationProjectsLocal(),
                  ]);
                setSavedProjects(mergedProjects);
                setFavoriteShayari(mergedFavs);
                setSavedPersonas(mergedPersonas);
                setNarrationProjects(mergedNarrations);
              }}
              onImportChatGptDraft={handleImportChatGptDraft}
            />
          )}
        </main>
      </div>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-violet-300/10 py-4 px-4 sm:px-6 text-xs text-zinc-500 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <span>ReelSuno · Apni Shayari, Apni Awaaz, Apni Reel.</span>
        <span>Standalone 9:16 Hindi Shayari Video Studio · Real AI Voice & MP4 Export</span>
      </footer>
    </div>
  );
}
