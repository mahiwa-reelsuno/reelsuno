import React, { useRef, useState } from 'react';
import {
  ImagePlus,
  Search,
  Sparkles,
  Trash2,
  Video,
} from 'lucide-react';
import type {
  ParticleKind,
  ReelEmotion,
  ReelProject,
  ReelSlide,
  VisualEffectsConfig,
} from '../../types/reel';
import {
  EMOTION_LIST,
  EMOTION_PRESETS,
  PARTICLE_OPTIONS,
} from '../../lib/creativeDirector';
import { apiFetch } from '../../lib/api';

interface EffectsLibrarySectionProps {
  project: ReelProject;
  imageSearchConfigured: boolean;
  onUpdateProject: (updater: (prev: ReelProject) => ReelProject) => void;
  onOpenMaker: () => void;
}

const CINEMATIC_BACKDROPS: Array<{
  id: string;
  label: string;
  labelHindi: string;
  colors: [string, string, string];
  emotion: ReelEmotion;
}> = [
  { id: 'rose-twilight', label: 'Golden Rose Twilight', labelHindi: 'गुलाबी शाम', colors: ['#3b0d30', '#7e1d4a', '#1d0a1f'], emotion: 'romantic' },
  { id: 'rain-night', label: 'Midnight Rain', labelHindi: 'बारिश की रात', colors: ['#091529', '#162b4d', '#060c18'], emotion: 'sad' },
  { id: 'crimson-break', label: 'Crimson Shadows', labelHindi: 'टूटा दिल', colors: ['#1b0509', '#4f0a17', '#080305'], emotion: 'heartbreak' },
  { id: 'golden-dawn', label: 'Sunrise Gold', labelHindi: 'सुनहरी सुबह', colors: ['#1e1005', '#6b3410', '#120804'], emotion: 'motivation' },
  { id: 'royal-obsidian', label: 'Royal Obsidian Red', labelHindi: 'तेवर लाल', colors: ['#09090b', '#3b070e', '#050507'], emotion: 'attitude' },
  { id: 'warm-dost', label: 'Amber Friendship', labelHindi: 'यारी की शाम', colors: ['#1f1308', '#4c2c12', '#120b05'], emotion: 'friendship' },
  { id: 'saffron-diya', label: 'Temple Diya', labelHindi: 'भक्ति दीपक', colors: ['#1a0c04', '#5c2808', '#0d0603'], emotion: 'devotional' },
  { id: 'tricolor-sky', label: 'Tiranga Horizon', labelHindi: 'तिरंगा आकाश', colors: ['#3b1a07', '#133b1e', '#0b1d3a'], emotion: 'patriotic' },
  { id: 'forest-mist', label: 'Emerald Forest', labelHindi: 'हरी प्रकृति', colors: ['#062119', '#0f4c3a', '#051510'], emotion: 'nature' },
  { id: 'noir-fog', label: 'Noir Mystery', labelHindi: 'रहस्यमयी कोहरा', colors: ['#0a0b10', '#1e2230', '#050608'], emotion: 'suspense' },
];

interface StockPhotoResult {
  id: string;
  url: string;
  photographer?: string;
}

export const EffectsLibrarySection: React.FC<EffectsLibrarySectionProps> = ({
  project,
  imageSearchConfigured,
  onUpdateProject,
  onOpenMaker,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [searchQuery, setSearchQuery] = useState('romantic sunset silhouette');
  const [searching, setSearching] = useState(false);
  const [stockResults, setStockResults] = useState<StockPhotoResult[]>([]);
  const [statusMsg, setStatusMsg] = useState('');

  const activeEmotion = project.emotion || 'romantic';
  const activeIntensity =
    project.effectIntensity ?? EMOTION_PRESETS[activeEmotion]?.effectIntensity ?? 75;
  const activeParticle =
    project.particleType || EMOTION_PRESETS[activeEmotion]?.particleType || 'rose-petals';

  const handleApplyEmotion = (emotion: ReelEmotion) => {
    const preset = EMOTION_PRESETS[emotion];
    onUpdateProject((prev) => ({
      ...prev,
      emotion,
      particleType: preset.particleType,
      effectIntensity: preset.effectIntensity,
      subtitleStyle: {
        ...prev.subtitleStyle,
        fontFamily: preset.fontFamily,
        textColor: preset.textColor,
        highlightColor: preset.highlightColor,
        glowColor: preset.glowColor,
        animation: preset.animation,
      },
    }));
    setStatusMsg(`Applied ${preset.label} cinematic lighting, font & ${preset.particleType} effect.`);
  };

  const handleApplyBackdrop = (backdrop: (typeof CINEMATIC_BACKDROPS)[number]) => {
    const slide: ReelSlide = {
      id: `grad-${Date.now()}`,
      name: backdrop.label,
      imageUrl: '',
      mediaType: 'gradient',
      gradientColors: backdrop.colors,
      duration: project.duration,
      zoom: 1.05,
      panX: 0,
      panY: 0,
      fitMode: 'cover',
      effect: 'slow-motion',
      transition: 'crossfade',
    };
    onUpdateProject((prev) => ({
      ...prev,
      emotion: backdrop.emotion,
      slides: [slide],
    }));
    setStatusMsg(`Applied "${backdrop.label}" backdrop to live preview.`);
  };

  const handleUploadMedia = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const newSlides: ReelSlide[] = [];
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
      newSlides.push({
        id: `slide-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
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

    if (newSlides.length > 0) {
      onUpdateProject((prev) => ({
        ...prev,
        slides: [...prev.slides.filter((s) => s.mediaType !== 'gradient'), ...newSlides],
      }));
      const hasVideo = newSlides.some((s) => s.mediaType === 'video');
      setStatusMsg(
        hasVideo
          ? `Added ${newSlides.length} media item(s). Note: uploaded video slides use a best-effort frame preview in browser Canvas export.`
          : `Added ${newSlides.length} custom photo background(s) to your reel.`
      );
    }
  };

  const handleSearchStock = async () => {
    if (!searchQuery.trim()) return;
    setSearching(true);
    setStatusMsg('');
    try {
      const res = await apiFetch(`/api/images/search?q=${encodeURIComponent(searchQuery.trim())}`);
      if (!res.ok) throw new Error('Stock image search unavailable.');
      const data = (await res.json()) as { images?: StockPhotoResult[] };
      setStockResults(Array.isArray(data.images) ? data.images : []);
      if (!data.images?.length) setStatusMsg('No stock photos found for that keyword.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Stock search failed.');
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="space-y-5 min-w-0">
      <div className="pb-4 border-b border-white/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">
            Background &amp; Effects Library{' '}
            <span className="text-zinc-500 text-base font-normal">· बैकग्राउंड व इफ़ेक्ट्स</span>
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            Apply 17+ emotion effects &amp; 30 visual templates, toggle Moving Light Sweep, Lens
            Flare, Light Rays &amp; Text Reflection, or upload your own backgrounds.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenMaker}
          className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-xs font-bold text-zinc-950 cursor-pointer shrink-0"
        >
          Back to Maker
        </button>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-xl bg-emerald-950/35 border border-emerald-500/35 text-xs text-emerald-200">
          {statusMsg}
        </div>
      )}

      {/* Custom Media Upload */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#141418] border border-white/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-white flex items-center gap-1.5">
              <ImagePlus className="w-4 h-4 text-amber-400" />
              <span>Your Uploaded Backgrounds ({project.slides.length})</span>
            </h2>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Upload high-res vertical photos or short clips. Everything stays private in your
              browser.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*,video/*"
              multiple
              onChange={handleUploadMedia}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-4 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-xs font-bold text-zinc-950 cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>Upload Image / Video</span>
            </button>
            {project.slides.length > 0 && (
              <button
                type="button"
                onClick={() => onUpdateProject((prev) => ({ ...prev, slides: [] }))}
                className="min-h-[40px] px-3 rounded-xl border border-rose-400/25 text-xs text-rose-300 hover:bg-rose-500/10 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {project.slides.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            {project.slides.map((slide) => (
              <div
                key={slide.id}
                className="relative aspect-[9/14] rounded-xl overflow-hidden border border-white/10 bg-[#0c0c0f] group"
              >
                {slide.mediaType === 'gradient' && slide.gradientColors ? (
                  <div
                    className="w-full h-full"
                    style={{
                      background: `linear-gradient(160deg, ${slide.gradientColors[0]}, ${slide.gradientColors[1]}, ${slide.gradientColors[2]})`,
                    }}
                  />
                ) : slide.mediaType === 'video' ? (
                  <div className="w-full h-full flex flex-col items-center justify-center text-zinc-300 gap-1.5 p-2 text-center">
                    <Video className="w-6 h-6 text-amber-400" />
                    <span className="text-[10px] truncate w-full">{slide.name}</span>
                  </div>
                ) : (
                  <img src={slide.imageUrl} alt={slide.name} className="w-full h-full object-cover" />
                )}
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      slides: prev.slides.filter((s) => s.id !== slide.id),
                    }))
                  }
                  aria-label={`Remove ${slide.name}`}
                  className="absolute top-1.5 right-1.5 w-7 h-7 rounded-lg bg-black/70 text-rose-300 flex items-center justify-center hover:bg-rose-600 hover:text-white cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Reusable Light & Text Effects + Particles */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#141418] border border-white/10 space-y-4">
        <h2 className="text-sm font-semibold text-white flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span>{EMOTION_LIST.length} Emotion Cinematic Effects &amp; Cinema Light Layers</span>
        </h2>

        {/* Reusable Light & Reflection Layers */}
        <div className="flex flex-wrap gap-2 text-xs">
          {(
            [
              { key: 'lightSweep', label: 'Moving Light Sweep' },
              { key: 'textReflection', label: 'Text Shine & Reflection' },
              { key: 'lensFlare', label: 'Lens Flare' },
              { key: 'lightRays', label: 'Light Rays' },
              { key: 'glowBreathing', label: 'Glow Breathing' },
            ] as Array<{ key: keyof VisualEffectsConfig; label: string }>
          ).map((item) => {
            const active = Boolean(project.visualEffects?.[item.key]);
            return (
              <button
                key={item.key}
                type="button"
                onClick={() =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    visualEffects: {
                      ...(prev.visualEffects || {}),
                      [item.key]: !prev.visualEffects?.[item.key],
                    },
                  }))
                }
                className={`min-h-[36px] px-3 rounded-xl border text-xs font-medium cursor-pointer ${
                  active
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-white/12 bg-[#0c0c0f] text-zinc-300 hover:border-amber-400/35'
                }`}
              >
                {active ? '✓ ' : ''}
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <label className="space-y-1.5">
            <span className="text-zinc-400">Particle Overlay</span>
            <select
              value={activeParticle}
              onChange={(e) =>
                onUpdateProject((prev) => ({
                  ...prev,
                  particleType: e.target.value as ParticleKind,
                }))
              }
              className="w-full min-h-[40px] px-3 rounded-lg bg-[#0c0c0f] border border-white/12 text-zinc-100"
            >
              {PARTICLE_OPTIONS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1.5">
            <div className="flex justify-between text-zinc-400">
              <span>Effect Intensity</span>
              <span className="font-mono-num text-zinc-100">{activeIntensity}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={activeIntensity}
              onChange={(e) =>
                onUpdateProject((prev) => ({
                  ...prev,
                  effectIntensity: Number(e.target.value),
                }))
              }
              className="w-full accent-amber-500 mt-2"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {EMOTION_LIST.map((em) => {
            const active = activeEmotion === em.id;
            return (
              <button
                key={em.id}
                type="button"
                onClick={() => handleApplyEmotion(em.id)}
                className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-amber-400 bg-amber-500/18 text-white'
                    : 'border-white/10 bg-[#0c0c0f] text-zinc-300 hover:border-amber-400/35'
                }`}
              >
                <div
                  className="h-7 w-full rounded-md mb-2 border border-white/10"
                  style={{
                    background: `linear-gradient(120deg, ${em.gradientColors[0]}, ${em.gradientColors[1]}, ${em.gradientColors[2]})`,
                  }}
                />
                <div className="text-xs font-semibold">
                  {em.emoji} {em.label}
                </div>
                <div className="text-[10px] text-zinc-400 truncate mt-0.5">{em.lighting}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bundled Cinematic Backdrops */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#141418] border border-white/10 space-y-3">
        <h2 className="text-sm font-semibold text-white">Offline Cinematic Gradient Backdrops</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {CINEMATIC_BACKDROPS.map((bg) => (
            <button
              key={bg.id}
              type="button"
              onClick={() => handleApplyBackdrop(bg)}
              className="rounded-xl overflow-hidden border border-white/10 hover:border-amber-400 text-left cursor-pointer group"
            >
              <div
                className="h-24 w-full"
                style={{
                  background: `linear-gradient(155deg, ${bg.colors[0]}, ${bg.colors[1]}, ${bg.colors[2]})`,
                }}
              />
              <div className="p-2 bg-[#0c0c0f]">
                <div className="text-[11px] font-medium text-zinc-100 truncate">{bg.label}</div>
                <div className="text-[10px] text-zinc-400">{bg.labelHindi}</div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Optional Stock Photo Search */}
      {imageSearchConfigured && (
        <div className="p-4 sm:p-5 rounded-2xl bg-[#141418] border border-white/10 space-y-3">
          <h2 className="text-sm font-semibold text-white flex items-center gap-1.5">
            <Search className="w-4 h-4 text-amber-400" />
            <span>Search Stock Photos (Pexels)</span>
          </h2>
          <div className="flex gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="e.g. rain night window, sunset couple..."
              className="flex-1 min-h-[40px] px-3 rounded-lg bg-[#0c0c0f] border border-white/12 text-xs text-zinc-100"
            />
            <button
              type="button"
              disabled={searching}
              onClick={handleSearchStock}
              className="min-h-[40px] px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-xs font-bold text-zinc-950 cursor-pointer disabled:opacity-50"
            >
              {searching ? 'Searching...' : 'Search'}
            </button>
          </div>
          {stockResults.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              {stockResults.map((img) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => {
                    onUpdateProject((prev) => ({
                      ...prev,
                      slides: [
                        ...prev.slides.filter((s) => s.mediaType !== 'gradient'),
                        {
                          id: `stock-${img.id}`,
                          name: img.photographer ? `Photo by ${img.photographer}` : 'Stock Photo',
                          imageUrl: img.url,
                          mediaType: 'image',
                          duration: 6,
                          zoom: 1.06,
                          panX: 0,
                          panY: 0,
                          fitMode: 'cover',
                          effect: 'zoom-in',
                          transition: 'crossfade',
                          attribution: img.photographer,
                        },
                      ],
                    }));
                    setStatusMsg('Added stock photo to your reel slides.');
                  }}
                  className="aspect-[9/14] rounded-xl overflow-hidden border border-white/15 hover:border-amber-400 cursor-pointer"
                >
                  <img src={img.url} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
