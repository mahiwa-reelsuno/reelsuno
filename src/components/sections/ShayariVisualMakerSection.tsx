import React, { useRef, useState } from 'react';
import {
  FileText,
  Film,
  Sparkles,
  Upload,
  Wand2,
} from 'lucide-react';
import type {
  CreativePreferencesState,
  HindiSubtitleFont,
  ParticleKind,
  ReelEmotion,
  ReelProject,
  ScenePlanItem,
  SlideTransition,
  TextAlignment,
  TextAnimationStyle,
  VideoDuration,
} from '../../types/reel';
import {
  EMOTION_LIST,
  EMOTION_PRESETS,
  HINDI_FONT_OPTIONS,
  PARTICLE_OPTIONS,
  TEXT_ANIMATION_OPTIONS,
  buildRuleBasedScenePlan,
  detectEmotionFromText,
  scenePlanToSubtitleCues,
} from '../../lib/creativeDirector';
import { ORIGINAL_STARTER_SHAYARI, SHAYARI_THEMES } from '../../lib/sampleTemplates';

interface ShayariVisualMakerSectionProps {
  project: ReelProject;
  onUpdateProject: (updater: (prev: ReelProject) => ReelProject) => void;
  preferences: CreativePreferencesState;
  onJumpToExport: () => void;
  onOpenMusic: () => void;
  onOpenVoice: () => void;
  onOpenAssistant: () => void;
}

export const ShayariVisualMakerSection: React.FC<ShayariVisualMakerSectionProps> = ({
  project,
  onUpdateProject,
  preferences,
  onJumpToExport,
  onOpenMusic,
  onOpenVoice,
  onOpenAssistant,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [autoPerLine, setAutoPerLine] = useState(true);
  const [statusNote, setStatusNote] = useState('');

  const flashNote = (msg: string) => {
    setStatusNote(msg);
    window.setTimeout(() => setStatusNote(''), 3000);
  };

  const applyScenePlan = (opts?: {
    overrideEmotion?: ReelEmotion;
    duration?: VideoDuration;
    text?: string;
    autoLine?: boolean;
  }) => {
    const text = opts?.text ?? project.shayariText;
    if (!text.trim()) {
      flashNote('Write or paste Shayari lines first.');
      return;
    }
    const dur = opts?.duration ?? project.duration;
    const usePerLine = opts?.autoLine ?? autoPerLine;
    const detected = detectEmotionFromText(text, opts?.overrideEmotion || project.emotion || 'romantic');
    const chosenEmotion = opts?.overrideEmotion || detected.emotion;
    const preset = EMOTION_PRESETS[chosenEmotion];

    const scenes = buildRuleBasedScenePlan({
      shayariText: text,
      durationSec: dur,
      overrideEmotion: opts?.overrideEmotion,
      useAutoPerLine: usePerLine,
      preferences,
      beatTimes: project.music.beatTimes,
      speechSegments: project.voiceover.detectedSegments,
    });

    const cues = scenePlanToSubtitleCues(scenes, dur, '', project.voiceover.detectedSegments);

    onUpdateProject((prev) => ({
      ...prev,
      duration: dur,
      emotion: chosenEmotion,
      effectIntensity: preset.effectIntensity,
      particleType: preset.particleType,
      scenePlan: scenes,
      subtitles: cues,
      music: {
        ...prev.music,
        volume: preferences.learningEnabled ? preferences.preferredMusicVolume : preset.suggestedMusicVolume,
      },
      subtitleStyle: {
        ...prev.subtitleStyle,
        fontFamily: preferences.learningEnabled ? preferences.preferredFont : preset.fontFamily,
        fontSize: preferences.learningEnabled ? preferences.preferredFontSize : prev.subtitleStyle.fontSize,
        textAlign: preferences.preferredTextAlign,
        highlightColor: preferences.learningEnabled ? preferences.preferredHighlightColor : preset.highlightColor,
        glowColor: preferences.learningEnabled ? preferences.preferredGlowColor : preset.glowColor,
        animation: preferences.learningEnabled ? preferences.preferredAnimation : preset.animation,
        useEmojis: preferences.preferredUseEmojis,
      },
    }));

    flashNote(`Planned ${scenes.length} scene${scenes.length === 1 ? '' : 's'} for "${preset.label}" mood.`);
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
      applyScenePlan({ text });
    } catch {
      flashNote('Could not read text file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleUpdateScene = (sceneId: string, patch: Partial<ScenePlanItem>) => {
    onUpdateProject((prev) => {
      const scenes = (prev.scenePlan || []).map((s) => (s.id === sceneId ? { ...s, ...patch } : s));
      const cues = scenePlanToSubtitleCues(scenes, prev.duration, '', prev.voiceover.detectedSegments);
      return { ...prev, scenePlan: scenes, subtitles: cues };
    });
  };

  const scenes = project.scenePlan || [];
  const activeEmotion: ReelEmotion = project.emotion || 'romantic';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
            <Wand2 className="w-5 h-5 text-pink-400" />
            <span>Shayari Visual Maker</span>
          </h2>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            शायरी लिखें या पेस्ट करें — automatic emotion-based scenes, particles, Hindi animations & 9:16 export.
          </p>
        </div>
        {statusNote && (
          <span className="px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-400/25 text-xs text-emerald-200">
            {statusNote}
          </span>
        )}
      </div>

      {/* Shayari Input Card */}
      <div className="bg-[#120d1d] border border-violet-300/12 rounded-2xl p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <input
            type="text"
            value={project.title}
            onChange={(e) => onUpdateProject((prev) => ({ ...prev, title: e.target.value }))}
            placeholder="Reel title..."
            className="flex-1 min-w-[180px] min-h-[38px] rounded-lg bg-[#0b0713] border border-violet-300/15 px-3 text-sm font-medium text-white"
          />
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
              className="min-h-[38px] px-3 rounded-lg border border-violet-300/20 bg-violet-500/10 hover:bg-violet-500/20 text-xs text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" /> Upload .txt
            </button>
          </div>
        </div>

        {/* Starter Templates */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-zinc-400 mr-1 inline-flex items-center gap-1">
            <FileText className="w-3 h-3" /> Starters:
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
                applyScenePlan({ text: st.shayariText });
              }}
              className="px-2.5 py-1 rounded-md border border-violet-300/15 bg-white/[0.03] hover:bg-violet-500/15 text-[11px] text-zinc-300 cursor-pointer"
            >
              {t.theme} ({t.labelHindi})
            </button>
          ))}
        </div>

        <textarea
          rows={5}
          value={project.shayariText}
          onChange={(e) => onUpdateProject((prev) => ({ ...prev, shayariText: e.target.value }))}
          placeholder="अपनी हिंदी या Hinglish शायरी यहाँ लिखें (हर नई लाइन एक नया सीन बनेगी)..."
          className="w-full rounded-xl bg-[#0b0713] border border-violet-300/20 p-3.5 text-base leading-relaxed text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
          style={{ fontFamily: `"${project.subtitleStyle.fontFamily}", "Noto Sans Devanagari", sans-serif` }}
        />

        {/* Duration, Mode & Action Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-zinc-400">Duration:</span>
            {([15, 30, 60] as VideoDuration[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => {
                  onUpdateProject((prev) => ({ ...prev, duration: d }));
                  if (project.shayariText.trim()) applyScenePlan({ duration: d });
                }}
                className={`min-h-[34px] px-3 rounded-lg border text-xs font-mono-num font-semibold cursor-pointer ${
                  project.duration === d
                    ? 'border-pink-400/50 bg-pink-500/20 text-pink-200'
                    : 'border-violet-300/15 text-zinc-300 hover:bg-white/5'
                }`}
              >
                {d}s
              </button>
            ))}

            <span className="text-xs text-zinc-400 ml-2">Resolution:</span>
            {(['1080p', '720p'] as const).map((res) => (
              <button
                key={res}
                type="button"
                onClick={() => onUpdateProject((prev) => ({ ...prev, resolution: res }))}
                className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-mono-num cursor-pointer ${
                  project.resolution === res
                    ? 'border-violet-400/50 bg-violet-500/20 text-violet-200'
                    : 'border-violet-300/15 text-zinc-300 hover:bg-white/5'
                }`}
              >
                {res === '1080p' ? '1080×1920' : '720×1280'}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={autoPerLine}
              onChange={(e) => setAutoPerLine(e.target.checked)}
              className="accent-pink-500"
            />
            <span>Auto emotion per line</span>
          </label>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={() => applyScenePlan()}
            className="min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Auto-Plan Scenes & Effects</span>
          </button>
          <button
            type="button"
            onClick={onOpenMusic}
            className="min-h-[42px] px-3.5 rounded-xl border border-violet-300/20 bg-violet-500/10 hover:bg-violet-500/20 text-xs text-zinc-200 cursor-pointer"
          >
            + Music / Song Analysis
          </button>
          <button
            type="button"
            onClick={onOpenVoice}
            className="min-h-[42px] px-3.5 rounded-xl border border-violet-300/20 bg-violet-500/10 hover:bg-violet-500/20 text-xs text-zinc-200 cursor-pointer"
          >
            + Upload My Voice
          </button>
          <button
            type="button"
            onClick={onOpenAssistant}
            className="min-h-[42px] px-3.5 rounded-xl border border-amber-400/25 bg-amber-500/10 hover:bg-amber-500/20 text-xs text-amber-200 cursor-pointer"
          >
            Ask Creative Assistant
          </button>
        </div>
      </div>

      {/* 12 Emotion Style Selector + Effect Intensity */}
      <div className="bg-[#120d1d] border border-violet-300/12 rounded-2xl p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-white">12 Emotion Cinematic Styles</h3>
          <div className="flex items-center gap-2 text-xs text-zinc-300">
            <span>Effect Intensity:</span>
            <input
              type="range"
              min={0}
              max={100}
              value={project.effectIntensity ?? 75}
              onChange={(e) =>
                onUpdateProject((prev) => ({
                  ...prev,
                  effectIntensity: Number(e.target.value),
                  scenePlan: (prev.scenePlan || []).map((s) => ({
                    ...s,
                    effectIntensity: Number(e.target.value),
                  })),
                  subtitles: prev.subtitles.map((c) => ({
                    ...c,
                    effectIntensity: Number(e.target.value),
                  })),
                }))
              }
              className="w-24 sm:w-32 accent-pink-500"
            />
            <span className="font-mono-num w-9 text-right">{project.effectIntensity ?? 75}%</span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
          {EMOTION_LIST.map((em) => {
            const selected = activeEmotion === em.id;
            return (
              <button
                key={em.id}
                type="button"
                onClick={() => applyScenePlan({ overrideEmotion: em.id, autoLine: false })}
                className={`text-left rounded-xl p-2.5 border transition-colors cursor-pointer ${
                  selected
                    ? 'border-pink-400/60 bg-pink-500/15'
                    : 'border-violet-300/12 bg-[#0e0918] hover:border-violet-300/30'
                }`}
              >
                <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <span>{em.emoji}</span>
                  <span className="truncate">{em.label}</span>
                </div>
                <p className="text-[11px] text-zinc-400 truncate mt-0.5">{em.labelHindi}</p>
              </button>
            );
          })}
        </div>

        {/* Text Animation, Font, Alignment & Global Particle Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-white/8">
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
              className="w-full min-h-[38px] rounded-lg bg-[#0b0713] border border-violet-300/20 px-2.5 text-xs text-white"
            >
              {HINDI_FONT_OPTIONS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs text-zinc-300">
            <span>Text Animation</span>
            <select
              value={project.subtitleStyle.animation || 'glow'}
              onChange={(e) =>
                onUpdateProject((prev) => ({
                  ...prev,
                  subtitleStyle: {
                    ...prev.subtitleStyle,
                    animation: e.target.value as TextAnimationStyle,
                  },
                  subtitles: prev.subtitles.map((c) => ({
                    ...c,
                    animation: e.target.value as TextAnimationStyle,
                  })),
                }))
              }
              className="w-full min-h-[38px] rounded-lg bg-[#0b0713] border border-violet-300/20 px-2.5 text-xs text-white"
            >
              {TEXT_ANIMATION_OPTIONS.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label} ({a.labelHindi})
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs text-zinc-300">
            <span>Particle Effect</span>
            <select
              value={project.particleType || 'rose-petals'}
              onChange={(e) =>
                onUpdateProject((prev) => ({
                  ...prev,
                  particleType: e.target.value as ParticleKind,
                  subtitles: prev.subtitles.map((c) => ({
                    ...c,
                    particleType: e.target.value as ParticleKind,
                  })),
                }))
              }
              className="w-full min-h-[38px] rounded-lg bg-[#0b0713] border border-violet-300/20 px-2.5 text-xs text-white"
            >
              {PARTICLE_OPTIONS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs text-zinc-300">
            <span>Text Alignment & Size ({project.subtitleStyle.fontSize}px)</span>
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
                  className={`min-h-[38px] flex-1 rounded-lg border text-[11px] capitalize cursor-pointer ${
                    (project.subtitleStyle.textAlign || 'center') === al
                      ? 'border-violet-400 bg-violet-500/20 text-white'
                      : 'border-violet-300/15 text-zinc-400'
                  }`}
                >
                  {al}
                </button>
              ))}
            </div>
          </label>
        </div>

        {/* Fine sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-zinc-300">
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
              className="w-full accent-violet-500"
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
                  subtitleStyle: { ...prev.subtitleStyle, verticalPosition: Number(e.target.value) },
                }))
              }
              className="w-full accent-violet-500"
            />
          </label>
          <label className="space-y-1">
            <span>Glow Color & Text Color</span>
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
                className="w-9 h-8 rounded bg-transparent cursor-pointer"
              />
              <input
                type="color"
                value={project.subtitleStyle.glowColor || '#F472B6'}
                onChange={(e) =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    subtitleStyle: { ...prev.subtitleStyle, glowColor: e.target.value },
                  }))
                }
                aria-label="Glow color"
                className="w-9 h-8 rounded bg-transparent cursor-pointer"
              />
              <label className="inline-flex items-center gap-1.5 ml-auto text-[11px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={project.subtitleStyle.showSafeZoneGuide}
                  onChange={(e) =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      subtitleStyle: { ...prev.subtitleStyle, showSafeZoneGuide: e.target.checked },
                    }))
                  }
                  className="accent-violet-500"
                />
                Safe Zone
              </label>
            </div>
          </label>
        </div>
      </div>

      {/* Per-Line Scene Planner Breakdown */}
      {scenes.length > 0 && (
        <div className="bg-[#120d1d] border border-violet-300/12 rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-white">
              Scene Plan ({scenes.length} scenes · Rule-Based Creative Director)
            </h3>
            <button
              type="button"
              onClick={onJumpToExport}
              className="min-h-[36px] px-3.5 rounded-lg bg-gradient-to-r from-violet-600 to-pink-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Film className="w-3.5 h-3.5" /> Render & Export
            </button>
          </div>
          <div className="space-y-2.5">
            {scenes.map((scene, idx) => (
              <div
                key={scene.id}
                className="rounded-xl border border-violet-300/12 bg-[#0d0816] p-3 space-y-2"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-mono-num text-violet-300">
                      Scene {idx + 1} · {scene.durationSec.toFixed(1)}s · {EMOTION_PRESETS[scene.emotion].label}
                    </p>
                    <p
                      className="text-sm text-white mt-0.5 leading-relaxed"
                      style={{ fontFamily: `"${scene.fontFamily}", "Noto Sans Devanagari", sans-serif` }}
                    >
                      {scene.emoji ? `${scene.text} ${scene.emoji}` : scene.text}
                    </p>
                    <p className="text-[11px] text-zinc-400 mt-1">{scene.reason}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                  <select
                    value={scene.emotion}
                    onChange={(e) => {
                      const nextEm = e.target.value as ReelEmotion;
                      const pr = EMOTION_PRESETS[nextEm];
                      handleUpdateScene(scene.id, {
                        emotion: nextEm,
                        particleType: pr.particleType,
                        lightingColor: pr.lightingColor,
                        lighting: pr.lighting,
                        emoji: project.subtitleStyle.useEmojis === false ? '' : pr.emoji,
                      });
                    }}
                    className="rounded-md bg-[#160f24] border border-violet-300/15 px-2 py-1 text-[11px] text-zinc-200"
                  >
                    {EMOTION_LIST.map((em) => (
                      <option key={em.id} value={em.id}>
                        {em.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={scene.particleType}
                    onChange={(e) => handleUpdateScene(scene.id, { particleType: e.target.value as ParticleKind })}
                    className="rounded-md bg-[#160f24] border border-violet-300/15 px-2 py-1 text-[11px] text-zinc-200"
                  >
                    {PARTICLE_OPTIONS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={scene.animation}
                    onChange={(e) => handleUpdateScene(scene.id, { animation: e.target.value as TextAnimationStyle })}
                    className="rounded-md bg-[#160f24] border border-violet-300/15 px-2 py-1 text-[11px] text-zinc-200"
                  >
                    {TEXT_ANIMATION_OPTIONS.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={scene.transition}
                    onChange={(e) => handleUpdateScene(scene.id, { transition: e.target.value as SlideTransition })}
                    className="rounded-md bg-[#160f24] border border-violet-300/15 px-2 py-1 text-[11px] text-zinc-200"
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
  );
};
