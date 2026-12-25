import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ImagePlus,
  Search,
  Trash2,
  Plus,
} from 'lucide-react';
import type {
  ReelProject,
  ReelSlide,
  ServerCapabilityStatus,
  SlideEffect,
  SlideTransition,
} from '../../types/reel';
import {
  BUNDLED_AESTHETIC_BACKDROPS,
  distributeSlidesAcrossDuration,
} from '../../lib/sampleTemplates';
import { apiFetch } from '../../lib/api';

interface Step2ImagesProps {
  project: ReelProject;
  serverStatus: ServerCapabilityStatus;
  showHindiTips: boolean;
  onChange: (updater: (prev: ReelProject) => ReelProject) => void;
  onPrevStep: () => void;
  onNextStep: () => void;
}

async function readAndOptimizeUploadedImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        const maxDim = 1920;
        if (img.naturalWidth <= maxDim && img.naturalHeight <= maxDim) {
          resolve(dataUrl);
          return;
        }
        const scale = Math.min(maxDim / img.naturalWidth, maxDim / img.naturalHeight);
        const targetW = Math.round(img.naturalWidth * scale);
        const targetH = Math.round(img.naturalHeight * scale);
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        resolve(canvas.toDataURL('image/jpeg', 0.88));
      };
      img.onerror = () => reject(new Error(`Invalid image format: ${file.name}`));
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export const Step2Images: React.FC<Step2ImagesProps> = ({
  project,
  serverStatus,
  showHindiTips,
  onChange,
  onPrevStep,
  onNextStep,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedSlideId, setSelectedSlideId] = useState<string>(
    project.slides[0]?.id || ''
  );
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const [searchQuery, setSearchQuery] = useState('rain evening night');
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [searchResults, setSearchResults] = useState<
    Array<{
      id: string;
      url: string;
      thumbUrl: string;
      photographer: string;
      alt: string;
    }>
  >([]);

  const appendSlides = (incoming: Array<{ name: string; imageUrl: string; attribution?: string }>) => {
    if (incoming.length === 0) return;
    onChange((prev) => {
      const created: ReelSlide[] = incoming.map((item) => ({
        id: `slide-${crypto.randomUUID().slice(0, 8)}`,
        name: item.name,
        imageUrl: item.imageUrl,
        duration: 5,
        zoom: 1.05,
        panX: 0,
        panY: 0,
        fitMode: 'cover',
        effect: prev.globalEffect,
        transition: prev.globalTransition,
        attribution: item.attribution,
      }));
      const merged = distributeSlidesAcrossDuration([...prev.slides, ...created], prev.duration);
      if (!selectedSlideId && created[0]) {
        setSelectedSlideId(created[0].id);
      }
      return {
        ...prev,
        slides: merged,
      };
    });
  };

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadError('');
    setIsUploading(true);

    try {
      const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
      const validFiles = Array.from(files).filter((f) => allowedTypes.includes(f.type));
      if (validFiles.length === 0) {
        setUploadError('Please upload JPG, PNG, or WEBP images only.');
        return;
      }

      const processed: Array<{ name: string; imageUrl: string }> = [];
      for (const file of validFiles) {
        const optimizedUrl = await readAndOptimizeUploadedImage(file);
        processed.push({
          name: file.name.replace(/\.[^.]+$/, ''),
          imageUrl: optimizedUrl,
        });
      }
      appendSlides(processed);
    } catch (err: unknown) {
      setUploadError(err instanceof Error ? err.message : 'Error reading uploaded images.');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleMoveSlide = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= project.slides.length) return;
    onChange((prev) => {
      const copy = [...prev.slides];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return { ...prev, slides: copy };
    });
  };

  const handleRemoveSlide = (id: string) => {
    onChange((prev) => {
      const remaining = prev.slides.filter((s) => s.id !== id);
      const redistributed = distributeSlidesAcrossDuration(remaining, prev.duration);
      if (selectedSlideId === id) {
        setSelectedSlideId(redistributed[0]?.id || '');
      }
      return { ...prev, slides: redistributed };
    });
  };

  const updateSlide = (id: string, patch: Partial<ReelSlide>) => {
    onChange((prev) => ({
      ...prev,
      slides: prev.slides.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  };

  const handleLegalImageSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!serverStatus.imageSearchConfigured) return;
    setIsSearching(true);
    setSearchError('');
    try {
      const res = await apiFetch(`/api/images/search?q=${encodeURIComponent(searchQuery.trim())}`);
      const data = (await res.json()) as {
        error?: string;
        photos?: Array<{
          id: string;
          url: string;
          thumbUrl: string;
          photographer: string;
          alt: string;
        }>;
      };
      if (!res.ok) {
        setSearchError(data.error || 'Image search failed.');
        return;
      }
      setSearchResults(data.photos || []);
    } catch {
      setSearchError('Could not connect to image search service.');
    } finally {
      setIsSearching(false);
    }
  };

  const activeSlide =
    project.slides.find((s) => s.id === selectedSlideId) || project.slides[0] || null;

  return (
    <div className="space-y-6 min-w-0">
      <div>
        <h2 className="text-lg sm:text-xl font-semibold text-white">
          02. Images, Framing & Transitions · तस्वीरें जोड़ें और सजाएँ
        </h2>
        {showHindiTips && (
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            अपने मोबाइल या कंप्यूटर से एक या अधिक तस्वीरें (JPG, PNG, WEBP) अपलोड करें, या नीचे दिए गए रॉयल्टी-फ्री बैकग्राउंड चुनें।
          </p>
        )}
      </div>

      <div className="p-4 sm:p-5 rounded-xl bg-[#161024] border border-dashed border-violet-400/30 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="space-y-1 text-center sm:text-left">
          <p className="text-sm font-medium text-white">
            Upload Multiple Photos · अपनी तस्वीरें अपलोड करें
          </p>
          <p className="text-xs text-zinc-400">
            Supports JPG, PNG, and WEBP · Automatically optimized for smooth 9:16 rendering
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={(e) => handleFilesSelected(e.target.files)}
          className="hidden"
        />
        <button
          type="button"
          disabled={isUploading}
          onClick={() => fileInputRef.current?.click()}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ImagePlus className="w-4 h-4" />
          <span>{isUploading ? 'Optimizing...' : 'Choose Images'}</span>
        </button>
      </div>

      {uploadError && (
        <p className="text-xs text-rose-300 bg-rose-950/40 border border-rose-500/30 rounded-lg px-3 py-2">
          {uploadError}
        </p>
      )}

      <div className="space-y-2.5">
        <div className="text-xs text-zinc-300">
          <span className="font-medium text-white">ReelSuno Studio Backdrops</span>
          <span className="mx-1.5 text-zinc-500">·</span>
          <span>100% Royalty-Free 9:16 Poetic Backgrounds (Tap to add)</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {BUNDLED_AESTHETIC_BACKDROPS.map((bg) => (
            <button
              key={bg.id}
              type="button"
              onClick={() =>
                appendSlides([
                  {
                    name: bg.name,
                    imageUrl: bg.url,
                    attribution: 'ReelSuno Original Backdrop',
                  },
                ])
              }
              className="group relative aspect-[9/13] rounded-xl overflow-hidden bg-[#130e1e] border border-violet-300/15 hover:border-violet-400 text-left transition-colors cursor-pointer"
            >
              <img
                src={bg.url}
                alt={bg.name}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent p-2.5 flex flex-col justify-end">
                <span className="text-xs font-medium text-white leading-snug">{bg.nameHindi}</span>
                <span className="text-[11px] text-zinc-300 inline-flex items-center gap-1 mt-0.5">
                  <Plus className="w-3 h-3" /> Add to Reel
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {serverStatus.imageSearchConfigured ? (
        <div className="p-4 rounded-xl bg-[#161024] border border-violet-300/12 space-y-3">
          <form onSubmit={handleLegalImageSearch} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search royalty-free vertical photos..."
              className="flex-1 min-h-[42px] px-3.5 py-2 rounded-lg bg-[#0d0915] border border-violet-300/15 text-sm text-zinc-100 focus:outline-none focus:border-violet-400"
            />
            <button
              type="submit"
              disabled={isSearching}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span>{isSearching ? 'Searching...' : 'Search Photos'}</span>
            </button>
          </form>
          {searchError && <p className="text-xs text-rose-300">{searchError}</p>}
          {searchResults.length > 0 && (
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
              {searchResults.map((photo) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() =>
                    appendSlides([
                      {
                        name: photo.alt || 'Pexels Photo',
                        imageUrl: photo.url,
                        attribution: `Photo by ${photo.photographer} on Pexels`,
                      },
                    ])
                  }
                  className="relative aspect-[9/14] rounded-lg overflow-hidden border border-violet-300/15 hover:border-pink-400 cursor-pointer"
                >
                  <img
                    src={photo.thumbUrl}
                    alt={photo.alt}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="px-4 py-3 rounded-xl bg-[#130e20] border border-violet-300/10 text-xs text-zinc-400">
          External stock image search is currently disabled because no <code className="text-violet-300">PEXELS_API_KEY</code> is configured on the server. Upload your own JPG/PNG/WEBP images or choose from the built-in royalty-free backdrops above.
        </div>
      )}

      {project.slides.length > 0 && (
        <div className="space-y-4 pt-2 border-t border-violet-300/10">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-zinc-200">
              Timeline Slides ({project.slides.length}) · क्रम बदलें या क्रॉप/ज़ूम सेट करें
            </span>
            <span className="text-xs text-zinc-400 font-mono-num shrink-0">
              Total: {project.duration}s
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {project.slides.map((slide, idx) => {
              const isSelected = activeSlide?.id === slide.id;
              return (
                <div
                  key={slide.id}
                  onClick={() => setSelectedSlideId(slide.id)}
                  className={`rounded-xl p-2 bg-[#150f23] border transition-colors cursor-pointer ${
                    isSelected ? 'border-pink-500' : 'border-violet-300/12 hover:border-violet-300/30'
                  }`}
                >
                  <div className="aspect-[9/13] rounded-lg overflow-hidden bg-black mb-2">
                    <img
                      src={slide.imageUrl}
                      alt={slide.name}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-zinc-300 mb-1.5">
                    <span className="truncate font-medium">
                      {idx + 1}. {slide.name}
                    </span>
                    <span className="font-mono-num text-zinc-400 shrink-0 ml-1">
                      {slide.duration}s
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMoveSlide(idx, -1);
                        }}
                        aria-label="Move slide earlier"
                        className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded bg-[#0d0915] text-zinc-300 hover:text-white disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === project.slides.length - 1}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMoveSlide(idx, 1);
                        }}
                        aria-label="Move slide later"
                        className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded bg-[#0d0915] text-zinc-300 hover:text-white disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveSlide(slide.id);
                      }}
                      aria-label="Remove slide"
                      className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded bg-[#0d0915] text-rose-400 hover:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {activeSlide && (
            <div className="p-4 rounded-xl bg-[#161024] border border-violet-300/12 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white truncate">
                  Editing Slide: {activeSlide.name} · क्रॉप, ज़ूम और ट्रांज़िशन
                </span>

                <div className="flex items-center gap-1 bg-[#0d0915] p-1 rounded-lg border border-violet-300/10">
                  {(['cover', 'contain'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => updateSlide(activeSlide.id, { fitMode: mode })}
                      className={`min-h-[34px] px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        activeSlide.fitMode === mode
                          ? 'bg-violet-600 text-white'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {mode === 'cover' ? '9:16 Fill' : 'Fit Full'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <div className="flex justify-between text-xs text-zinc-400 mb-1">
                    <span>Zoom</span>
                    <span className="font-mono-num">{activeSlide.zoom.toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={2.2}
                    step={0.05}
                    value={activeSlide.zoom}
                    onChange={(e) =>
                      updateSlide(activeSlide.id, { zoom: Number(e.target.value) })
                    }
                    className="w-full accent-violet-500"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs text-zinc-400 mb-1">
                    <span>Horizontal (X)</span>
                    <span className="font-mono-num">{activeSlide.panX}%</span>
                  </div>
                  <input
                    type="range"
                    min={-50}
                    max={50}
                    step={1}
                    value={activeSlide.panX}
                    onChange={(e) =>
                      updateSlide(activeSlide.id, { panX: Number(e.target.value) })
                    }
                    className="w-full accent-violet-500"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs text-zinc-400 mb-1">
                    <span>Vertical (Y)</span>
                    <span className="font-mono-num">{activeSlide.panY}%</span>
                  </div>
                  <input
                    type="range"
                    min={-50}
                    max={50}
                    step={1}
                    value={activeSlide.panY}
                    onChange={(e) =>
                      updateSlide(activeSlide.id, { panY: Number(e.target.value) })
                    }
                    className="w-full accent-violet-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-xs text-zinc-400">Motion Effect</label>
                  <select
                    value={activeSlide.effect}
                    onChange={(e) =>
                      updateSlide(activeSlide.id, {
                        effect: e.target.value as SlideEffect,
                      })
                    }
                    className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-[#0d0915] border border-violet-300/15 text-xs text-zinc-100"
                  >
                    <option value="zoom-in">Zoom-In (Ken Burns)</option>
                    <option value="zoom-out">Zoom-Out</option>
                    <option value="fade">Gentle Fade</option>
                    <option value="slow-motion">Slow-Motion Drift</option>
                    <option value="pan-up">Vertical Pan-Up</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs text-zinc-400">Incoming Transition</label>
                  <select
                    value={activeSlide.transition}
                    onChange={(e) =>
                      updateSlide(activeSlide.id, {
                        transition: e.target.value as SlideTransition,
                      })
                    }
                    className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-[#0d0915] border border-violet-300/15 text-xs text-zinc-100"
                  >
                    <option value="crossfade">Smooth Crossfade</option>
                    <option value="zoom-dissolve">Zoom Dissolve</option>
                    <option value="slide-up">Vertical Slide-Up</option>
                    <option value="soft-flash">Warm Rose Glow</option>
                  </select>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-3 border-t border-violet-300/10">
        <button
          type="button"
          onClick={onPrevStep}
          className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-lg border border-violet-300/20 text-zinc-300 hover:text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <button
          type="button"
          onClick={onNextStep}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>Next: Video Settings · वीडियो सेटिंग्स</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
