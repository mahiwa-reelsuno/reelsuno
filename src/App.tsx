import React, { useCallback, useEffect, useState } from 'react';
import {
  Download,
  Film,
  FolderKanban,
  Mic2,
  Music2,
  PlusCircle,
  Save,
  Settings,
  Sparkles,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  DashboardSection,
  EditorStep,
  ReelProject,
  ReelSlide,
  RenderedDownloadItem,
  ServerCapabilityStatus,
  StudioPreferences,
} from './types/reel';
import {
  BUNDLED_AESTHETIC_BACKDROPS,
  createBlankProject,
  createLabelledDemoProject,
  distributeSlidesAcrossDuration,
  splitShayariIntoSubtitleCues,
} from './lib/sampleTemplates';
import { ROYALTY_FREE_LIBRARY } from './lib/musicEngine';
import {
  deleteProjectLocal,
  deleteRenderedDownload,
  listProjectsLocal,
  listRenderedDownloads,
  loadStudioPreferences,
  saveProjectLocal,
  saveStudioPreferences,
} from './lib/storageDb';
import {
  deleteProjectFromCloudFirestore,
  fetchProjectsFromCloudFirestore,
  isStandaloneFirebaseConfigured,
  signInWithGoogleNewFirebase,
  signOutNewFirebase,
  subscribeToFirebaseAuth,
  syncProjectToCloudFirestore,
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
  const [downloads, setDownloads] = useState<RenderedDownloadItem[]>([]);
  const [saveNotice, setSaveNotice] = useState<string>('');

  // Preview playback state
  const [previewTime, setPreviewTime] = useState<number>(0);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState<boolean>(false);

  // Server capability status
  const [serverStatus, setServerStatus] = useState<ServerCapabilityStatus>({
    geminiConfigured: false,
    ttsConfigured: false,
    imageSearchConfigured: false,
    chatgptEndpointReady: true,
    chatgptSecretConfigured: false,
    pendingChatGptCount: 0,
  });

  // Optional standalone Firebase Auth state
  const firebaseConfigured = isStandaloneFirebaseConfigured();
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);

  const refreshServerStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/status');
      if (res.ok) {
        const data = (await res.json()) as ServerCapabilityStatus;
        setServerStatus(data);
      }
    } catch {
      // Keep default status if server check fails
    }
  }, []);

  useEffect(() => {
    refreshServerStatus();
  }, [refreshServerStatus]);

  useEffect(() => {
    const unsub = subscribeToFirebaseAuth((u) => setFirebaseUser(u));
    return unsub;
  }, []);

  // Load saved local projects & downloads on mount
  useEffect(() => {
    listProjectsLocal()
      .then((items) => {
        if (items.length > 0) {
          setSavedProjects(items);
          setProject(items[0]);
        } else {
          // Seed the clearly labelled Demo Project in saved list so beginners can try or create blank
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
  }, []);

  // Auto-save active project to local IndexedDB after edits
  useEffect(() => {
    const timer = window.setTimeout(() => {
      // Only auto-save once user has entered content, images, or loaded demo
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

  const updateProject = useCallback((updater: (prev: ReelProject) => ReelProject) => {
    setProject((prev) => ({
      ...updater(prev),
      updatedAt: new Date().toISOString(),
    }));
  }, []);

  const handleManualSaveProject = async () => {
    await saveProjectLocal(project);
    const all = await listProjectsLocal();
    setSavedProjects(all);
    if (firebaseConfigured && firebaseUser) {
      await syncProjectToCloudFirestore(project).catch(() => undefined);
      setSaveNotice('Saved locally & synced to Firestore');
    } else {
      setSaveNotice('Project saved');
    }
    window.setTimeout(() => setSaveNotice(''), 2400);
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

  return (
    <div className="min-h-screen flex flex-col bg-[#0a0710] text-zinc-100 overflow-x-clip">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 sm:gap-6 lg:gap-8 px-3.5 sm:px-6 py-3 bg-[#0d0916]/95 backdrop-blur border-b border-violet-300/12">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => setActiveSection('create')}
          className="min-h-[40px] inline-flex items-center text-lg font-bold tracking-tight bg-gradient-to-r from-white via-violet-200 to-pink-300 bg-clip-text text-transparent whitespace-nowrap shrink-0 cursor-pointer font-display"
        >
          ReelSuno
        </button>

        {/* Zone 2: 5 concise single-line text navigation links */}
        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-zinc-400">
          {(
            [
              { id: 'create', label: 'Create Reel' },
              { id: 'projects', label: 'My Projects' },
              { id: 'downloads', label: 'My Downloads' },
              { id: 'voice', label: 'Voice Studio' },
              { id: 'music', label: 'Music Library' },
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

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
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
        {/* Desktop Dashboard Sidebar (6 Main Sections) */}
        <aside className="hidden md:flex md:w-56 lg:w-60 shrink-0 flex-col justify-between p-4 border-r border-violet-300/12 bg-[#0d0915]">
          <div className="space-y-6">
            <div className="px-2 pt-1">
              <p className="text-xs font-medium text-violet-300">
                Apni Shayari, Apni Awaaz, Apni Reel.
              </p>
              <p className="text-[11px] text-zinc-500 mt-0.5">
                Hindi & Hinglish 9:16 Studio
              </p>
            </div>

            <div className="space-y-1">
              {(
                [
                  { id: 'create', label: 'Create New Reel', hindi: 'नई रील बनाएँ', icon: PlusCircle },
                  { id: 'projects', label: 'My Projects', hindi: 'मेरे प्रोजेक्ट्स', icon: FolderKanban },
                  { id: 'downloads', label: 'My Downloads', hindi: 'मेरे डाउनलोड्स', icon: Download },
                  { id: 'voice', label: 'Voice Studio', hindi: 'आवाज़ स्टूडियो', icon: Mic2 },
                  { id: 'music', label: 'Music Library', hindi: 'संगीत लाइब्रेरी', icon: Music2 },
                  { id: 'settings', label: 'Settings', hindi: 'सेटिंग्स', icon: Settings },
                ] as Array<{
                  id: DashboardSection;
                  label: string;
                  hindi: string;
                  icon: React.ComponentType<{ className?: string }>;
                }>
              ).map((item) => {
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

          {/* Quick Demo & Blank Project Actions */}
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

        {/* Mobile Horizontal Section Switcher (static non-sticky bar) */}
        <div className="md:hidden flex items-center gap-1.5 overflow-x-auto px-3.5 py-2.5 bg-[#0e0a17] border-b border-violet-300/10 max-w-full">
          {(
            [
              { id: 'create', label: 'Create Reel' },
              { id: 'projects', label: 'Projects' },
              { id: 'downloads', label: 'Downloads' },
              { id: 'voice', label: 'Voice' },
              { id: 'music', label: 'Music' },
              { id: 'settings', label: 'Settings' },
            ] as Array<{ id: DashboardSection; label: string }>
          ).map((tab) => (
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
          {activeSection === 'create' && (
            <div className="space-y-6">
              {/* Project Header Bar */}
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
                  {saveNotice && (
                    <span className="text-xs text-emerald-300 mr-1">{saveNotice}</span>
                  )}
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

              {/* Two-Column Studio Grid: Active Step Editor + Live 9:16 Vertical Preview */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 lg:gap-6 items-start min-w-0">
                <div className="xl:col-span-8 min-w-0 p-4 sm:p-5 lg:p-6 rounded-2xl bg-[#120d1d] border border-violet-300/12">
                  {activeStep === 1 && (
                    <Step1Content
                      project={project}
                      serverStatus={serverStatus}
                      showHindiTips={preferences.showHindiTips}
                      onChange={updateProject}
                      onNextStep={() => setActiveStep(2)}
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

                {/* Persistent 9:16 Vertical Video Preview */}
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

          {activeSection === 'voice' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 lg:gap-6 items-start min-w-0">
              <div className="xl:col-span-8 min-w-0 p-4 sm:p-5 lg:p-6 rounded-2xl bg-[#120d1d] border border-violet-300/12">
                <Step4VoiceStudio
                  project={project}
                  serverStatus={serverStatus}
                  showHindiTips={preferences.showHindiTips}
                  standaloneMode
                  onChange={updateProject}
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

          {activeSection === 'music' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 lg:gap-6 items-start min-w-0">
              <div className="xl:col-span-8 min-w-0 p-4 sm:p-5 lg:p-6 rounded-2xl bg-[#120d1d] border border-violet-300/12">
                <Step5MusicLibrary
                  project={project}
                  showHindiTips={preferences.showHindiTips}
                  standaloneMode
                  onChange={updateProject}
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
                const cloudProjects = await fetchProjectsFromCloudFirestore();
                for (const cp of cloudProjects) {
                  await saveProjectLocal(cp);
                }
                const merged = await listProjectsLocal();
                setSavedProjects(merged);
              }}
              onImportChatGptDraft={handleImportChatGptDraft}
            />
          )}
        </main>
      </div>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-violet-300/10 py-4 px-4 sm:px-6 text-xs text-zinc-500 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <span>ReelSuno · Apni Shayari, Apni Awaaz, Apni Reel.</span>
        <span>Standalone 9:16 Hindi Shayari Video Studio · Real Browser MP4 Export</span>
      </footer>
    </div>
  );
}
