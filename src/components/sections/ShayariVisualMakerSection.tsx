import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  ImagePlus,
  Mic,
  Music,
  Play,
  Search,
  SlidersHorizontal,
  Sparkles,
  Upload,
  Wand2,
} from 'lucide-react';
import type {
  CreativePreferencesState,
  GlobalCreativeIntelligence,
  HindiSubtitleFont,
  IndividualCreativeMemory,
  LearningEventType,
  ParticleKind,
  ReelEmotion,
  ReelProject,
  ReelSlide,
  ReelTemplateId,
  ScenePlanItem,
  SlideTransition,
  TextAlignment,
  TextAnimationStyle,
  VideoDuration,
  VisualEffectsConfig,
} from '../../types/reel';
import {
  EMOTION_LIST,
  EMOTION_PRESETS,
  HINDI_FONT_OPTIONS,
  PARTICLE_OPTIONS,
  REEL_TEMPLATES,
  TEXT_ANIMATION_OPTIONS,
  buildRuleBasedScenePlan,
  detectEmotionFromText,
  getBuiltInTemplateById,
  scenePlanToSubtitleCues,
} from '../../lib/creativeDirector';
import { buildKineticTypographyPlan } from '../../lib/kineticDirector';
import { resolveMemoryAwareDirectorRecommendations } from '../../lib/learningEngine';
import {
  buildProjectMusicFromSelection,
  searchAndSelectBestMusic,
} from '../../lib/musicEngine';
import { ORIGINAL_STARTER_SHAYARI, SHAYARI_THEMES } from '../../lib/sampleTemplates';

interface ShayariVisualMakerSectionProps {
  project: ReelProject;
  onUpdateProject: (updater: (prev: ReelProject) => ReelProject) => void;
  preferences: CreativePreferencesState;
  individualMemory?: IndividualCreativeMemory | null;
  globalIntelligence?: GlobalCreativeIntelligence | null;
  onRecordLearningEvent?: (params: {
    project: ReelProject;
    eventType: LearningEventType;
    removedEffects?: string[];
    addedEffects?: string[];
    source: string;
  }) => void;
  onJumpToExport: () => void;
  onOpenMusic: () => void;
  onOpenVoice: () => void;
  onOpenKinetic: () => void;
  onOpenLibrary: () => void;
  onStartPreview: () => void;
  onAutoSyncReel?: () => Promise<void> | void;
}

export const ShayariVisualMakerSection: React.FC<ShayariVisualMakerSectionProps> = ({
  project,
  onUpdateProject,
  preferences,
  individualMemory,
  globalIntelligence,
  onRecordLearningEvent,
  onJumpToExport,
  onOpenMusic,
  onOpenVoice,
  onOpenKinetic,
  onOpenLibrary,
  onStartPreview,
  onAutoSyncReel,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bgUploadRef = useRef<HTMLInputElement | null>(null);

  const [moodMode, setMoodMode] = useState<'auto' | ReelEmotion>('auto');
  const [selectedTemplate, setSelectedTemplate] = useState<ReelTemplateId>(
    project.reelTemplate || 'ai-auto'
  );
  const [autoPerLine, setAutoPerLine] = useState(true);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showAllMoods, setShowAllMoods] = useState(false);
  const [showAllTemplates, setShowAllTemplates] = useState(false);
  const [templateSearch, setTemplateSearch] = useState('');
  const [isAutoSyncing, setIsAutoSyncing] = useState(false);
  const [statusNote, setStatusNote] = useState('');
  const [createdBanner, setCreatedBanner] = useState('');

  useEffect(() => {
    setSelectedTemplate(project.reelTemplate || 'ai-auto');
    setMoodMode(project.emotion || 'auto');
    setCreatedBanner('');
    // Only resync template/mood selector when switching to another reel project
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id]);

  const flashNote = (msg: string) => {
    setStatusNote(msg);
    window.setTimeout(() => setStatusNote(''), 3200);
  };

  const handleCreateReelWithAI = (opts?: {
    overrideMood?: 'auto' | ReelEmotion;
    overrideTemplate?: ReelTemplateId;
    overrideDuration?: VideoDuration;
    overrideText?: string;
    playAfter?: boolean;
  }) => {
    const text = (opts?.overrideText ?? project.shayariText).trim();
    if (!text) {
      flashNote('पहले अपनी शायरी लिखें या कोई सैंपल चुनें।');
      return;
    }

    const dur = opts?.overrideDuration ?? project.duration;
    const activeMoodChoice = opts?.overrideMood ?? moodMode;
    const requestedTplChoice = opts?.overrideTemplate ?? selectedTemplate;

    const detected = detectEmotionFromText(
      text,
      activeMoodChoice === 'auto' ? project.emotion || 'romantic' : activeMoodChoice
    );
    const chosenEmotion: ReelEmotion =
      activeMoodChoice === 'auto' ? detected.emotion : activeMoodChoice;
    const emotionPreset = EMOTION_PRESETS[chosenEmotion] || EMOTION_PRESETS.romantic;

    // Consult Individual + Global learned memory before creating the reel
    const memoryRec = resolveMemoryAwareDirectorRecommendations({
      shayariText: text,
      explicitEmotion: chosenEmotion,
      explicitTemplateId: requestedTplChoice,
      learningEnabled: preferences.learningEnabled,
      individualMemory,
      globalIntelligence,
    });

    const chosenTplChoice: ReelTemplateId =
      requestedTplChoice === 'ai-auto' && memoryRec.recommendedTemplateId
        ? memoryRec.recommendedTemplateId
        : requestedTplChoice;
    const templateDef = getBuiltInTemplateById(chosenTplChoice, chosenEmotion);

    const chosenParticle =
      memoryRec.recommendedParticle &&
      !memoryRec.avoidEffects.includes(`particle:${memoryRec.recommendedParticle}`)
        ? memoryRec.recommendedParticle
        : memoryRec.avoidEffects.includes(`particle:${templateDef.particleType}`)
          ? emotionPreset.particleType
          : templateDef.particleType;

    const chosenAnimation =
      memoryRec.recommendedAnimation &&
      !memoryRec.avoidEffects.includes(`anim:${memoryRec.recommendedAnimation}`)
        ? memoryRec.recommendedAnimation
        : preferences.learningEnabled
          ? preferences.preferredAnimation
          : emotionPreset.animation;

    const shouldPickLibraryTrack =
      project.music.source === 'none' || project.music.source === 'library';
    const hasVoiceTrack =
      project.voiceover.source !== 'none' && Boolean(project.voiceover.audioDataUrl);
    const preferredMusicCategory = memoryRec.recommendedMusicCategory;
    const pickedMusicMatch = shouldPickLibraryTrack
      ? searchAndSelectBestMusic({
          query: preferredMusicCategory || chosenEmotion,
          shayariText: text,
          emotion: chosenEmotion,
        }).bestMatch
      : null;
    const resolvedMusic = pickedMusicMatch
      ? buildProjectMusicFromSelection({
          selection: pickedMusicMatch,
          baseMusic: project.music,
          durationSec: dur,
          hasVoiceover: hasVoiceTrack,
          volumeOverride: preferences.learningEnabled
            ? preferences.preferredMusicVolume
            : memoryRec.recommendedMusicVolume ?? emotionPreset.suggestedMusicVolume,
        })
      : {
          ...project.music,
          category:
            project.music.source === 'library' && memoryRec.recommendedMusicCategory
              ? memoryRec.recommendedMusicCategory
              : project.music.category,
          volume: preferences.learningEnabled
            ? preferences.preferredMusicVolume
            : memoryRec.recommendedMusicVolume ?? emotionPreset.suggestedMusicVolume,
        };

    const scenes = buildRuleBasedScenePlan({
      shayariText: text,
      durationSec: dur,
      overrideEmotion: activeMoodChoice === 'auto' ? undefined : chosenEmotion,
      useAutoPerLine: activeMoodChoice === 'auto' ? autoPerLine : false,
      preferences,
      beatTimes: resolvedMusic.beatTimes || project.music.beatTimes,
      speechSegments: project.voiceover.detectedSegments,
    });

    const cues = scenePlanToSubtitleCues(scenes, dur, '', project.voiceover.detectedSegments);

    const kineticPlan = buildKineticTypographyPlan({
      shayariText: text,
      durationSec: dur,
      overrideEmotion: activeMoodChoice === 'auto' ? undefined : chosenEmotion,
      audioAnalysis: project.audioAnalysis,
      speechSegments: project.voiceover.detectedSegments,
      speakingWpm: project.voiceover.speakingWpm,
    });

    const wasAlreadyGenerated =
      Boolean(project.kineticPlan && project.kineticPlan.length > 0) && !project.isDemo;

    const mergedVisualEffects = {
      ...(project.visualEffects || {}),
      ...(memoryRec.recommendedVisualEffects || {}),
    };
    for (const avoided of memoryRec.avoidEffects) {
      if (avoided === 'vfx:lightSweep') mergedVisualEffects.lightSweep = false;
      if (avoided === 'vfx:textReflection') mergedVisualEffects.textReflection = false;
      if (avoided === 'vfx:lensFlare') mergedVisualEffects.lensFlare = false;
      if (avoided === 'vfx:lightRays') mergedVisualEffects.lightRays = false;
      if (avoided === 'vfx:glowBreathing') mergedVisualEffects.glowBreathing = false;
    }

    const updatedSnapshot: ReelProject = (() => {
      const hasUserMedia = project.slides.some(
        (s) => s.mediaType !== 'gradient' && !s.id.startsWith('demo-') && !s.id.startsWith('tpl-')
      );

      let nextSlides = project.slides;
      if (!hasUserMedia) {
        const slide: ReelSlide = {
          id: `tpl-${templateDef.id}`,
          name: templateDef.name,
          imageUrl: templateDef.backdropUrl || '',
          mediaType: templateDef.backdropUrl ? 'image' : 'gradient',
          gradientColors: templateDef.gradientColors,
          duration: dur,
          zoom: 1.06,
          panX: 0,
          panY: 0,
          fitMode: 'cover',
          effect: 'zoom-in',
          transition: memoryRec.recommendedTransition || templateDef.transition,
        };
        nextSlides = [slide];
      }

      return {
        ...project,
        isDemo: false,
        shayariText: text,
        duration: dur,
        emotion: chosenEmotion,
        reelTemplate: chosenTplChoice,
        effectIntensity: templateDef.effectIntensity,
        particleType: chosenParticle,
        globalTransition: memoryRec.recommendedTransition || templateDef.transition,
        visualEffects: mergedVisualEffects,
        slides: nextSlides,
        scenePlan: scenes,
        kineticPlan,
        subtitles: cues,
        music: resolvedMusic,
        subtitleStyle: {
          ...project.subtitleStyle,
          fontFamily: preferences.learningEnabled
            ? preferences.preferredFont
            : templateDef.fontFamily,
          fontSize: preferences.learningEnabled
            ? preferences.preferredFontSize
            : project.subtitleStyle.fontSize,
          textAlign: preferences.preferredTextAlign,
          textColor:
            preferences.learningEnabled && preferences.preferredTextColor !== '#FFFFFF'
              ? preferences.preferredTextColor
              : templateDef.textColor,
          highlightColor: preferences.learningEnabled
            ? preferences.preferredHighlightColor
            : templateDef.highlightColor,
          glowColor: preferences.learningEnabled
            ? preferences.preferredGlowColor
            : templateDef.glowColor,
          animation: chosenAnimation,
          useEmojis: preferences.preferredUseEmojis,
        },
      };
    })();

    onUpdateProject(() => updatedSnapshot);

    onRecordLearningEvent?.({
      project: updatedSnapshot,
      eventType: wasAlreadyGenerated ? 'regenerated' : 'reel_generated',
      source: 'ShayariVisualMaker',
    });

    const moodLabel = `${emotionPreset.label} (${emotionPreset.labelHindi})`;
    const memReason = memoryRec.explanations[0] ? ` · ${memoryRec.explanations[0]}` : '';
    setCreatedBanner(
      `रील तैयार है · ${moodLabel} · ${templateDef.name} (${templateDef.nameHindi}) · ${kineticPlan.length} animated lines${memReason}`
    );

    if (opts?.playAfter !== false) {
      onStartPreview();
    }
  };

  const handleUploadTxt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = (await file.text()).slice(0, 5000);
      onUpdateProject((prev) => ({
        ...prev,
        title: file.name.replace(/\.txt$/i, '').slice(0, 80) || prev.title,
        shayariText: text,
      }));
      handleCreateReelWithAI({ overrideText: text, playAfter: false });
    } catch {
      flashNote('Text file पढ़ी नहीं जा सकी।');
    } finally {
      e.target.value = '';
    }
  };

  const handleOptionalBgUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const uploadedSlides: ReelSlide[] = [];
    for (const file of files.slice(0, 6)) {
      const isVideo = file.type.startsWith('video/');
      const url = await new Promise<string>((resolve) => {
        if (isVideo) {
          resolve(URL.createObjectURL(file));
        } else {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => resolve('');
          reader.readAsDataURL(file);
        }
      });
      if (!url) continue;
      uploadedSlides.push({
        id: `user-slide-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        imageUrl: url,
        mediaType: isVideo ? 'video' : 'image',
        duration: Math.max(3, Math.round(project.duration / Math.max(1, files.length))),
        zoom: 1.06,
        panX: 0,
        panY: 0,
        fitMode: 'cover',
        effect: 'zoom-in',
        transition: 'crossfade',
      });
    }

    if (uploadedSlides.length > 0) {
      onUpdateProject((prev) => ({
        ...prev,
        slides: uploadedSlides,
      }));
      flashNote(`${uploadedSlides.length} अपना फोटो/वीडियो बैकग्राउंड जोड़ा गया।`);
    }
  };

  const handleUpdateScene = (sceneId: string, patch: Partial<ScenePlanItem>) => {
    onUpdateProject((prev) => {
      const scenes = (prev.scenePlan || []).map((s) => (s.id === sceneId ? { ...s, ...patch } : s));
      const cues = scenePlanToSubtitleCues(scenes, prev.duration, '', prev.voiceover.detectedSegments);
      return { ...prev, scenePlan: scenes, subtitles: cues };
    });
  };

  const linesCount = project.shayariText
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean).length;
  const wordCount = project.shayariText.trim()
    ? project.shayariText.trim().split(/\s+/).length
    : 0;

  const detectedMood = detectEmotionFromText(
    project.shayariText || '',
    project.emotion || 'romantic'
  );
  const effectiveMood: ReelEmotion =
    moodMode === 'auto' ? detectedMood.emotion : moodMode;
  const primaryMoods = EMOTION_LIST.slice(0, 8);
  const extraMoods = EMOTION_LIST.slice(8);
  const visibleMoods = showAllMoods ? EMOTION_LIST : primaryMoods;
  const scenes = project.scenePlan || [];

  return (
    <div className="space-y-5 min-w-0">
      {/* Simple Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            Create Shayari Reel · शायरी रील बनाएँ
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            बस अपनी शायरी लिखें, मूड और टेम्पलेट चुनें — और एक क्लिक में सिनेमैटिक रील पाएँ।
          </p>
        </div>
        {statusNote && (
          <span className="text-xs text-amber-300 font-medium">
            {statusNote}
          </span>
        )}
      </div>

      {/* STEP 1: Write or Paste Shayari */}
      <section className="bg-[#141418] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-lg bg-amber-500/15 border border-amber-400/35 text-amber-300 text-xs font-bold inline-flex items-center justify-center font-mono-num">
              1
            </span>
            <div>
              <h2 className="text-sm sm:text-base font-semibold text-white">
                Write or Paste Shayari · अपनी शायरी लिखें
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,text/plain"
              onChange={handleUploadTxt}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[40px] px-3 rounded-xl border border-white/12 bg-[#1b1b21] hover:border-amber-400/40 text-xs text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-amber-400" />
              <span>.txt अपलोड</span>
            </button>
          </div>
        </div>

        <textarea
          rows={4}
          value={project.shayariText}
          onChange={(e) => onUpdateProject((prev) => ({ ...prev, shayariText: e.target.value }))}
          placeholder="अपनी हिंदी या Hinglish शायरी यहाँ लिखें या पेस्ट करें...&#10;(हर नई लाइन पर अलग इमोशनल एनीमेशन बनेगा)"
          className="w-full rounded-xl bg-[#0c0c0f] border border-white/12 focus:border-amber-400/70 focus:outline-none p-3.5 text-base sm:text-lg leading-relaxed text-white placeholder:text-zinc-500"
          style={{
            fontFamily: `"${project.subtitleStyle.fontFamily}", "Noto Sans Devanagari", sans-serif`,
          }}
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-zinc-400 inline-flex items-center gap-1 mr-1">
              <FileText className="w-3 h-3 text-amber-400" /> सैंपल शायरी:
            </span>
            {SHAYARI_THEMES.slice(0, 6).map((t) => (
              <button
                key={t.theme}
                type="button"
                onClick={() => {
                  const st = ORIGINAL_STARTER_SHAYARI[t.theme];
                  onUpdateProject((prev) => ({
                    ...prev,
                    theme: t.theme,
                    title: st.title,
                    shayariText: st.shayariText,
                    caption: st.caption,
                    hashtags: st.hashtags,
                  }));
                  flashNote(`"${t.labelHindi}" शायरी भरी गई।`);
                }}
                className="min-h-[34px] px-2.5 py-1 rounded-lg border border-white/10 bg-[#1b1b21] hover:border-amber-400/45 text-[11px] text-zinc-200 cursor-pointer"
              >
                {t.labelHindi}
              </button>
            ))}
          </div>

          <span className="text-xs text-zinc-400 font-mono-num">
            {linesCount} lines · {wordCount} words
          </span>
        </div>
      </section>

      {/* STEP 2: Select Mood or AI Auto Detect */}
      <section className="bg-[#141418] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-lg bg-amber-500/15 border border-amber-400/35 text-amber-300 text-xs font-bold inline-flex items-center justify-center font-mono-num">
              2
            </span>
            <h2 className="text-sm sm:text-base font-semibold text-white">
              Select Mood · मूड चुनें
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setMoodMode('auto')}
            className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              moodMode === 'auto'
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-white/12 bg-[#1b1b21] text-zinc-300 hover:border-amber-400/40'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>
              AI Auto Detect ({EMOTION_PRESETS[detectedMood.emotion].labelHindi})
            </span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {visibleMoods.map((em) => {
            const isSelected = moodMode === em.id;
            const isAutoMatched = moodMode === 'auto' && effectiveMood === em.id;
            return (
              <button
                key={em.id}
                type="button"
                onClick={() => setMoodMode(em.id)}
                className={`min-h-[48px] text-left rounded-xl px-3 py-2 border transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-amber-400 bg-amber-500/18 text-white'
                    : isAutoMatched
                      ? 'border-orange-400/45 bg-orange-500/10 text-zinc-100'
                      : 'border-white/10 bg-[#0e0e12] text-zinc-300 hover:border-white/25'
                }`}
              >
                <div className="text-xs font-semibold flex items-center gap-1.5">
                  <span aria-hidden="true">{em.emoji}</span>
                  <span className="truncate">{em.labelHindi}</span>
                </div>
                <div className="text-[11px] text-zinc-400 truncate mt-0.5">{em.label}</div>
              </button>
            );
          })}
        </div>

        {extraMoods.length > 0 && (
          <button
            type="button"
            onClick={() => setShowAllMoods((v) => !v)}
            className="text-xs text-amber-300 hover:text-amber-200 inline-flex items-center gap-1 cursor-pointer"
          >
            {showAllMoods ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" /> कम मूड दिखाएँ
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" /> और मूड देखें ({extraMoods.length})
              </>
            )}
          </button>
        )}
      </section>

      {/* STEP 3: Select Template or AI Auto (All 30+ Built-in Templates) */}
      <section className="bg-[#141418] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-lg bg-amber-500/15 border border-amber-400/35 text-amber-300 text-xs font-bold inline-flex items-center justify-center font-mono-num">
              3
            </span>
            <div>
              <h2 className="text-sm sm:text-base font-semibold text-white">
                Choose Template · टेम्पलेट चुनें ({REEL_TEMPLATES.length})
              </h2>
              <p className="text-[11px] text-zinc-400">
                फोटो/वीडियो अपलोड करना ज़रूरी नहीं — सभी {REEL_TEMPLATES.length} सिनेमैटिक टेम्पलेट तैयार हैं।
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={templateSearch}
                onChange={(e) => setTemplateSearch(e.target.value)}
                placeholder="Search template..."
                className="min-h-[38px] w-40 sm:w-48 pl-8 pr-2.5 rounded-xl bg-[#0c0c0f] border border-white/12 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
              />
            </div>
            <input
              ref={bgUploadRef}
              type="file"
              accept="image/*,video/*"
              multiple
              onChange={handleOptionalBgUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => bgUploadRef.current?.click()}
              className="min-h-[38px] px-3 rounded-xl border border-white/12 bg-[#1b1b21] hover:border-amber-400/40 text-xs text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5 text-amber-400" />
              <span>अपना फोटो/वीडियो (Optional)</span>
            </button>
          </div>
        </div>

        {/* AI Auto Hero Card */}
        <button
          type="button"
          onClick={() => setSelectedTemplate('ai-auto')}
          className={`w-full min-h-[56px] rounded-xl p-3.5 border text-left transition-colors flex items-center justify-between gap-3 cursor-pointer ${
            selectedTemplate === 'ai-auto'
              ? 'border-amber-400 bg-gradient-to-r from-amber-500/20 via-orange-500/15 to-[#18181d]'
              : 'border-white/10 bg-[#0e0e12] hover:border-amber-400/35'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-zinc-950 flex items-center justify-center shrink-0">
              <Wand2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-white">
                AI Auto Template · बेस्ट टेम्पलेट खुद चुनें
              </div>
              <div className="text-xs text-zinc-400 truncate">
                आपकी शायरी के भाव के हिसाब से खुद बैकग्राउंड, रंग, रोशनी और इफ़ेक्ट चुनेगा
              </div>
            </div>
          </div>
          <span className="text-xs font-semibold text-amber-300 shrink-0">
            {selectedTemplate === 'ai-auto' ? 'Selected' : 'Select'}
          </span>
        </button>

        {/* Filtered / Curated 30+ Visual Template Cards */}
        {(() => {
          const q = templateSearch.trim().toLowerCase();
          const matched = q
            ? REEL_TEMPLATES.filter(
                (t) =>
                  t.name.toLowerCase().includes(q) ||
                  t.nameHindi.toLowerCase().includes(q) ||
                  t.emotion.toLowerCase().includes(q) ||
                  t.tagline.toLowerCase().includes(q)
              )
            : REEL_TEMPLATES;
          const visibleTemplates = q || showAllTemplates ? matched : matched.slice(0, 8);
          return (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                {visibleTemplates.map((tpl) => {
                  const active = selectedTemplate === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setSelectedTemplate(tpl.id)}
                      className={`group rounded-xl overflow-hidden border text-left transition-transform active:scale-[0.98] cursor-pointer flex flex-col ${
                        active
                          ? 'border-amber-400 ring-1 ring-amber-400/50'
                          : 'border-white/10 hover:border-amber-400/40'
                      }`}
                    >
                      <div
                        className="relative aspect-[16/10] w-full overflow-hidden flex items-center justify-center p-2.5"
                        style={{
                          background: `radial-gradient(circle at 50% 35%, ${tpl.gradientColors[1]}, ${tpl.gradientColors[0]} 60%, ${tpl.gradientColors[2]})`,
                        }}
                      >
                        {tpl.backdropUrl && (
                          <img
                            src={tpl.backdropUrl}
                            alt={tpl.name}
                            loading="lazy"
                            className="absolute inset-0 w-full h-full object-cover opacity-55 group-hover:scale-105 transition-transform duration-300"
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                        <span
                          className="relative z-10 text-xs sm:text-sm font-semibold text-center leading-snug drop-shadow"
                          style={{
                            color: tpl.textColor,
                            fontFamily: `"${tpl.fontFamily}", "Noto Sans Devanagari", sans-serif`,
                            textShadow: `0 0 10px ${tpl.glowColor}`,
                          }}
                        >
                          {tpl.previewSample}
                        </span>
                      </div>
                      <div className="p-2.5 bg-[#0f0f13] flex-1">
                        <div className="text-xs font-semibold text-white truncate">{tpl.name}</div>
                        <div className="text-[11px] text-amber-300/90 truncate">{tpl.nameHindi}</div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {!q && matched.length > 8 && (
                <button
                  type="button"
                  onClick={() => setShowAllTemplates((v) => !v)}
                  className="text-xs text-amber-300 hover:text-amber-200 inline-flex items-center gap-1 cursor-pointer"
                >
                  {showAllTemplates ? (
                    <>
                      <ChevronUp className="w-3.5 h-3.5" /> कम टेम्पलेट दिखाएँ
                    </>
                  ) : (
                    <>
                      <ChevronDown className="w-3.5 h-3.5" /> सभी {matched.length} टेम्पलेट देखें
                    </>
                  )}
                </button>
              )}
            </>
          );
        })()}
      </section>

      {/* STEP 4: Primary Action — Create My Reel with AI + Auto Sync */}
      <section className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => handleCreateReelWithAI({ playAfter: true })}
            className="sm:col-span-2 min-h-[56px] px-6 py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-amber-500 hover:brightness-105 active:scale-[0.99] text-zinc-950 text-base font-bold inline-flex items-center justify-center gap-2.5 shadow-lg shadow-orange-500/20 transition-all cursor-pointer"
          >
            <Sparkles className="w-5 h-5" />
            <span>Create My Reel with AI · AI से रील बनाएँ</span>
          </button>

          {onAutoSyncReel && (
            <button
              type="button"
              disabled={isAutoSyncing}
              onClick={async () => {
                setIsAutoSyncing(true);
                try {
                  await onAutoSyncReel();
                  setCreatedBanner('Shayari + Voice + Music Beat Sync पूरा हो गया!');
                  onStartPreview();
                } finally {
                  setIsAutoSyncing(false);
                }
              }}
              className="min-h-[56px] px-4 py-3.5 rounded-2xl border border-amber-400/45 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Wand2 className="w-4 h-4" />
              <span>{isAutoSyncing ? 'Syncing Audio...' : 'Auto Sync All Audio'}</span>
            </button>
          )}
        </div>

        {createdBanner && (
          <div className="rounded-xl bg-emerald-500/12 border border-emerald-400/30 px-4 py-3 flex items-center gap-2.5 text-xs sm:text-sm text-emerald-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{createdBanner}</span>
          </div>
        )}
      </section>

      {/* STEP 5: Quick Preview, Edit & Download Actions */}
      <section className="bg-[#141418] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-lg bg-amber-500/15 border border-amber-400/35 text-amber-300 text-xs font-bold inline-flex items-center justify-center font-mono-num">
            5
          </span>
          <h2 className="text-sm sm:text-base font-semibold text-white">
            Preview, Add Audio & Download · प्रीव्यू, एडिट और डाउनलोड
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <button
            type="button"
            onClick={onStartPreview}
            className="min-h-[46px] px-4 rounded-xl border border-amber-400/35 bg-amber-500/12 hover:bg-amber-500/20 text-xs font-semibold text-amber-200 inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4" />
            <span>Preview Reel</span>
          </button>

          <button
            type="button"
            onClick={onOpenMusic}
            className="min-h-[46px] px-4 rounded-xl border border-white/12 bg-[#1b1b21] hover:border-amber-400/40 text-xs font-medium text-zinc-100 inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Music className="w-4 h-4 text-amber-400" />
            <span>Music / Song</span>
          </button>

          <button
            type="button"
            onClick={onOpenVoice}
            className="min-h-[46px] px-4 rounded-xl border border-white/12 bg-[#1b1b21] hover:border-amber-400/40 text-xs font-medium text-zinc-100 inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Mic className="w-4 h-4 text-orange-400" />
            <span>Upload Voice</span>
          </button>

          <button
            type="button"
            onClick={onJumpToExport}
            className="min-h-[46px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download Reel</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
          <button
            type="button"
            onClick={onOpenKinetic}
            className="text-amber-300 hover:text-amber-200 inline-flex items-center gap-1.5 font-medium cursor-pointer"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>Edit Word Animations (Kinetic AI Director)</span>
          </button>
          <span className="text-zinc-600" aria-hidden="true">·</span>
          <button
            type="button"
            onClick={onOpenLibrary}
            className="text-zinc-300 hover:text-white cursor-pointer"
          >
            Change Backgrounds & Effects
          </button>
        </div>
      </section>

      {/* Expandable Advanced Settings Panel (Hidden by Default) */}
      <div className="bg-[#141418] border border-white/10 rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="w-full min-h-[52px] px-4 sm:px-5 py-3 flex items-center justify-between gap-2 text-left hover:bg-white/[0.02] cursor-pointer"
        >
          <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-zinc-200">
            <SlidersHorizontal className="w-4 h-4 text-amber-400" />
            <span>Advanced Settings & Line Editor · एडवांस सेटिंग्स</span>
          </span>
          {showAdvanced ? (
            <ChevronUp className="w-4 h-4 text-zinc-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-zinc-400" />
          )}
        </button>

        {showAdvanced && (
          <div className="p-4 sm:p-5 border-t border-white/8 space-y-5">
            {/* Title, Duration & Resolution */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <label className="space-y-1 text-xs text-zinc-300">
                <span>Reel Title</span>
                <input
                  type="text"
                  value={project.title}
                  onChange={(e) => onUpdateProject((prev) => ({ ...prev, title: e.target.value }))}
                  className="w-full min-h-[40px] rounded-xl bg-[#0c0c0f] border border-white/12 px-3 text-xs text-white"
                />
              </label>

              <div className="space-y-1 text-xs text-zinc-300">
                <span>Duration</span>
                <div className="flex items-center gap-1.5">
                  {([15, 30, 45, 60] as VideoDuration[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        onUpdateProject((prev) => ({ ...prev, duration: d }));
                        if (project.shayariText.trim()) {
                          handleCreateReelWithAI({ overrideDuration: d, playAfter: false });
                        }
                      }}
                      className={`min-h-[40px] flex-1 rounded-xl border text-xs font-mono-num font-semibold cursor-pointer ${
                        project.duration === d
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-white/12 text-zinc-300'
                      }`}
                    >
                      {d}s
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1 text-xs text-zinc-300">
                <span>Video Quality</span>
                <div className="flex items-center gap-1.5">
                  {(['1080p', '720p'] as const).map((res) => (
                    <button
                      key={res}
                      type="button"
                      onClick={() => onUpdateProject((prev) => ({ ...prev, resolution: res }))}
                      className={`min-h-[40px] flex-1 rounded-xl border text-xs font-mono-num cursor-pointer ${
                        project.resolution === res
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-white/12 text-zinc-300'
                      }`}
                    >
                      {res === '1080p' ? '1080p HD' : '720p Fast'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Font, Animation, Particle, Alignment */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <label className="space-y-1 text-xs text-zinc-300">
                <span>Hindi Font</span>
                <select
                  value={project.subtitleStyle.fontFamily}
                  onChange={(e) =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      subtitleStyle: {
                        ...prev.subtitleStyle,
                        fontFamily: e.target.value as HindiSubtitleFont,
                      },
                      subtitles: prev.subtitles.map((c) => ({
                        ...c,
                        fontFamily: e.target.value as HindiSubtitleFont,
                      })),
                    }))
                  }
                  className="w-full min-h-[40px] rounded-xl bg-[#0c0c0f] border border-white/12 px-2.5 text-xs text-white"
                >
                  {HINDI_FONT_OPTIONS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-xs text-zinc-300">
                <span>Fallback Text Style</span>
                <select
                  value={project.subtitleStyle.animation || 'glow'}
                  onChange={(e) =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      subtitleStyle: {
                        ...prev.subtitleStyle,
                        animation: e.target.value as TextAnimationStyle,
                      },
                    }))
                  }
                  className="w-full min-h-[40px] rounded-xl bg-[#0c0c0f] border border-white/12 px-2.5 text-xs text-white"
                >
                  {TEXT_ANIMATION_OPTIONS.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label} ({a.labelHindi})
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-xs text-zinc-300">
                <span>Particles</span>
                <select
                  value={project.particleType || 'rose-petals'}
                  onChange={(e) =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      particleType: e.target.value as ParticleKind,
                      kineticPlan: prev.kineticPlan?.map((kl) => ({
                        ...kl,
                        particleType: e.target.value as ParticleKind,
                      })),
                    }))
                  }
                  className="w-full min-h-[40px] rounded-xl bg-[#0c0c0f] border border-white/12 px-2.5 text-xs text-white"
                >
                  {PARTICLE_OPTIONS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </label>

              <div className="space-y-1 text-xs text-zinc-300">
                <span>Alignment</span>
                <div className="flex items-center gap-1.5">
                  {(['left', 'center', 'right'] as TextAlignment[]).map((al) => (
                    <button
                      key={al}
                      type="button"
                      onClick={() =>
                        onUpdateProject((prev) => ({
                          ...prev,
                          subtitleStyle: { ...prev.subtitleStyle, textAlign: al },
                        }))
                      }
                      className={`min-h-[40px] flex-1 rounded-xl border text-xs capitalize cursor-pointer ${
                        (project.subtitleStyle.textAlign || 'center') === al
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-white/12 text-zinc-400'
                      }`}
                    >
                      {al}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Sliders + Colors */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs text-zinc-300">
              <label className="space-y-1">
                <span>Effect Intensity: {project.effectIntensity ?? 75}%</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={project.effectIntensity ?? 75}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    onUpdateProject((prev) => ({
                      ...prev,
                      effectIntensity: val,
                      kineticPlan: prev.kineticPlan?.map((kl) => ({ ...kl, effectIntensity: val })),
                    }));
                  }}
                  className="w-full accent-amber-500"
                />
              </label>

              <label className="space-y-1">
                <span>Text Size: {project.subtitleStyle.fontSize}px</span>
                <input
                  type="range"
                  min={34}
                  max={84}
                  value={project.subtitleStyle.fontSize}
                  onChange={(e) =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      subtitleStyle: { ...prev.subtitleStyle, fontSize: Number(e.target.value) },
                    }))
                  }
                  className="w-full accent-amber-500"
                />
              </label>

              <label className="space-y-1">
                <span>Vertical Position: {project.subtitleStyle.verticalPosition}%</span>
                <input
                  type="range"
                  min={22}
                  max={74}
                  value={project.subtitleStyle.verticalPosition}
                  onChange={(e) =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      subtitleStyle: {
                        ...prev.subtitleStyle,
                        verticalPosition: Number(e.target.value),
                      },
                    }))
                  }
                  className="w-full accent-amber-500"
                />
              </label>

              <div className="space-y-1">
                <span>Text & Glow Colors</span>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={project.subtitleStyle.textColor}
                    onChange={(e) =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        subtitleStyle: { ...prev.subtitleStyle, textColor: e.target.value },
                      }))
                    }
                    aria-label="Text color"
                    className="w-9 h-9 rounded bg-transparent cursor-pointer"
                  />
                  <input
                    type="color"
                    value={project.subtitleStyle.glowColor || '#F59E0B'}
                    onChange={(e) =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        subtitleStyle: { ...prev.subtitleStyle, glowColor: e.target.value },
                      }))
                    }
                    aria-label="Glow color"
                    className="w-9 h-9 rounded bg-transparent cursor-pointer"
                  />
                  <label className="inline-flex items-center gap-1.5 ml-auto text-[11px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoPerLine}
                      onChange={(e) => setAutoPerLine(e.target.checked)}
                      className="accent-amber-500"
                    />
                    Per-line AI mood
                  </label>
                </div>
              </div>
            </div>

            {/* Reusable Visual & Light Effects */}
            <div className="space-y-2 pt-3 border-t border-white/8">
              <h3 className="text-xs font-semibold text-amber-300">
                Cinema Light &amp; Text Reflection Effects
              </h3>
              <div className="flex flex-wrap gap-2 text-xs">
                {(
                  [
                    { key: 'lightSweep', label: 'Moving Light Sweep' },
                    { key: 'textReflection', label: 'Text Shine & Reflection' },
                    { key: 'lensFlare', label: 'Lens Flare' },
                    { key: 'lightRays', label: 'Light Rays' },
                    { key: 'glowBreathing', label: 'Soft Glow Breathing' },
                  ] as Array<{ key: keyof VisualEffectsConfig; label: string }>
                ).map((item) => {
                  const enabled = Boolean(project.visualEffects?.[item.key]);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        const currentlyEnabled = Boolean(project.visualEffects?.[item.key]);
                        const nextEnabled = !currentlyEnabled;
                        const nextProject: ReelProject = {
                          ...project,
                          visualEffects: {
                            ...(project.visualEffects || {}),
                            [item.key]: nextEnabled,
                          },
                        };
                        onUpdateProject(() => nextProject);
                        onRecordLearningEvent?.({
                          project: nextProject,
                          eventType: 'manual_edit',
                          addedEffects: nextEnabled ? [`vfx:${item.key}`] : [],
                          removedEffects: !nextEnabled ? [`vfx:${item.key}`] : [],
                          source: 'ShayariVisualMaker-VFX',
                        });
                      }}
                      className={`min-h-[34px] px-3 rounded-lg border text-xs font-medium cursor-pointer ${
                        enabled
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-white/12 bg-[#0c0c0f] text-zinc-300 hover:border-amber-400/35'
                      }`}
                    >
                      {enabled ? '✓ ' : ''}
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Per-Line Scene Overrides */}
            {scenes.length > 0 && (
              <div className="space-y-2 pt-3 border-t border-white/8">
                <h3 className="text-xs font-semibold text-zinc-200">
                  Line-by-Line Scene Adjustments ({scenes.length} lines)
                </h3>
                <div className="space-y-2">
                  {scenes.map((scene, idx) => (
                    <div
                      key={scene.id}
                      className="rounded-xl border border-white/10 bg-[#0e0e12] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-[11px] font-mono-num text-amber-300">
                          Line {idx + 1} · {scene.durationSec.toFixed(1)}s
                        </p>
                        <p className="text-xs text-white truncate">{scene.text}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <select
                          value={scene.emotion}
                          onChange={(e) => {
                            const nextEm = e.target.value as ReelEmotion;
                            const pr = EMOTION_PRESETS[nextEm];
                            handleUpdateScene(scene.id, {
                              emotion: nextEm,
                              particleType: pr.particleType,
                              lightingColor: pr.lightingColor,
                            });
                          }}
                          className="rounded-lg bg-[#18181f] border border-white/10 px-2 py-1.5 text-[11px] text-zinc-200"
                        >
                          {EMOTION_LIST.map((em) => (
                            <option key={em.id} value={em.id}>
                              {em.label}
                            </option>
                          ))}
                        </select>
                        <select
                          value={scene.particleType}
                          onChange={(e) =>
                            handleUpdateScene(scene.id, {
                              particleType: e.target.value as ParticleKind,
                            })
                          }
                          className="rounded-lg bg-[#18181f] border border-white/10 px-2 py-1.5 text-[11px] text-zinc-200"
                        >
                          {PARTICLE_OPTIONS.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.label}
                            </option>
                          ))}
                        </select>
                        <select
                          value={scene.transition}
                          onChange={(e) =>
                            handleUpdateScene(scene.id, {
                              transition: e.target.value as SlideTransition,
                            })
                          }
                          className="rounded-lg bg-[#18181f] border border-white/10 px-2 py-1.5 text-[11px] text-zinc-200"
                        >
                          <option value="crossfade">Crossfade</option>
                          <option value="slide-up">Slide Up</option>
                          <option value="zoom-dissolve">Zoom Dissolve</option>
                          <option value="soft-flash">Soft Flash</option>
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
