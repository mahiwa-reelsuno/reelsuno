import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Music,
  Pause,
  Play,
  Upload,
  VolumeX,
} from 'lucide-react';
import type {
  LibraryMusicTrack,
  MusicCategory,
  ReelProject,
} from '../../types/reel';
import {
  MUSIC_CATEGORIES,
  ROYALTY_FREE_LIBRARY,
  getLibraryTrackPreviewBlobUrl,
} from '../../lib/musicEngine';
import { blobToDataUrl } from '../../lib/audioMixer';

interface Step5MusicLibraryProps {
  project: ReelProject;
  showHindiTips: boolean;
  standaloneMode?: boolean;
  onChange: (updater: (prev: ReelProject) => ReelProject) => void;
  onPrevStep?: () => void;
  onNextStep?: () => void;
}

export const Step5MusicLibrary: React.FC<Step5MusicLibraryProps> = ({
  project,
  showHindiTips,
  standaloneMode = false,
  onChange,
  onPrevStep,
  onNextStep,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const previewBlobUrlRef = useRef<string>('');

  const [activeCategory, setActiveCategory] = useState<MusicCategory | 'All'>('All');
  const [previewingId, setPreviewingId] = useState<string>('');
  const [isGeneratingPreview, setIsGeneratingPreview] = useState<string>('');
  const [uploadError, setUploadError] = useState('');

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      if (previewBlobUrlRef.current) {
        URL.revokeObjectURL(previewBlobUrlRef.current);
      }
    };
  }, []);

  const filteredTracks =
    activeCategory === 'All'
      ? ROYALTY_FREE_LIBRARY
      : ROYALTY_FREE_LIBRARY.filter((t) => t.category === activeCategory);

  const handlePreviewTrack = async (track: LibraryMusicTrack) => {
    const audio = audioRef.current;
    if (!audio) return;

    if (previewingId === track.id) {
      audio.pause();
      setPreviewingId('');
      return;
    }

    setIsGeneratingPreview(track.id);
    try {
      const url = await getLibraryTrackPreviewBlobUrl(track, 16);
      if (previewBlobUrlRef.current) {
        URL.revokeObjectURL(previewBlobUrlRef.current);
      }
      previewBlobUrlRef.current = url;
      audio.src = url;
      audio.volume = Math.min(1, Math.max(0.15, project.music.volume / 100));
      await audio.play();
      setPreviewingId(track.id);
    } catch {
      setPreviewingId('');
    } finally {
      setIsGeneratingPreview('');
    }
  };

  const handleSelectLibraryTrack = (track: LibraryMusicTrack) => {
    onChange((prev) => ({
      ...prev,
      music: {
        ...prev.music,
        source: 'library',
        trackId: track.id,
        title: `${track.titleHindi} · ${track.title}`,
        category: track.category,
        uploadedDataUrl: undefined,
      },
    }));
  };

  const handleUploadCustomMusic = async (file: File | undefined) => {
    if (!file) return;
    setUploadError('');

    const lower = file.name.toLowerCase();
    if (
      !lower.endsWith('.mp3') &&
      !lower.endsWith('.wav') &&
      !lower.endsWith('.m4a') &&
      !file.type.startsWith('audio/')
    ) {
      setUploadError('Please select a royalty-free MP3, WAV, or M4A audio file.');
      return;
    }

    try {
      const dataUrl = await blobToDataUrl(file);
      onChange((prev) => ({
        ...prev,
        music: {
          ...prev.music,
          source: 'uploaded',
          trackId: `custom-${Date.now()}`,
          title: `Uploaded: ${file.name}`,
          uploadedDataUrl: dataUrl,
        },
      }));
    } catch {
      setUploadError('Failed to read uploaded music file.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6 min-w-0">
      <div>
        <h2 className="text-lg sm:text-xl font-semibold text-white">
          {standaloneMode
            ? 'Royalty-Free Music Library · संगीत लाइब्रेरी'
            : '05. Background Music & Auto-Ducking · बैकग्राउंड संगीत'}
        </h2>
        {showHindiTips && (
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            100% कॉपीराइट-मुक्त (Royalty-Free) शायरी बैकग्राउंड म्यूजिक सुनें और चुनें, या अपना खुद का रॉयल्टी-फ्री म्यूजिक अपलोड करें।
          </p>
        )}
      </div>

      <audio
        ref={audioRef}
        onEnded={() => setPreviewingId('')}
        className="hidden"
      />

      <div className="p-4 rounded-xl bg-[#161024] border border-violet-300/12 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="min-w-0">
            <span className="text-zinc-400">Selected Music:</span>{' '}
            <span className="font-semibold text-white break-words">
              {project.music.source === 'none' ? 'Muted (No Background Music)' : project.music.title}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".mp3,.wav,.m4a,audio/*"
              onChange={(e) => handleUploadCustomMusic(e.target.files?.[0])}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg border border-violet-300/20 bg-[#0e0a17] hover:bg-violet-500/10 text-zinc-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Own Music</span>
            </button>

            {project.music.source !== 'none' && (
              <button
                type="button"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    music: { ...prev.music, source: 'none', title: 'No Music' },
                  }))
                }
                className="inline-flex items-center gap-1 min-h-[38px] px-2.5 py-1.5 rounded-lg border border-violet-300/15 text-zinc-400 hover:text-white text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <VolumeX className="w-3.5 h-3.5" />
                <span>No Music</span>
              </button>
            )}
          </div>
        </div>

        {uploadError && <p className="text-xs text-rose-300">{uploadError}</p>}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-violet-300/10">
          <div>
            <div className="flex justify-between text-xs text-zinc-300 mb-1">
              <span>Background Music Volume</span>
              <span className="font-mono-num text-violet-300">{project.music.volume}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={project.music.volume}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  music: { ...prev.music, volume: Number(e.target.value) },
                }))
              }
              className="w-full accent-violet-500"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs text-zinc-300 mb-1">
              <span>Voiceover Volume</span>
              <span className="font-mono-num text-violet-300">{project.voiceover.volume}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={150}
              step={5}
              value={project.voiceover.volume}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  voiceover: { ...prev.voiceover, volume: Number(e.target.value) },
                }))
              }
              className="w-full accent-violet-500"
            />
          </div>
        </div>

        <label className="flex items-start sm:items-center gap-2.5 text-xs text-zinc-200 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={project.music.autoDuckWhenVoicePlays}
            onChange={(e) =>
              onChange((prev) => ({
                ...prev,
                music: { ...prev.music, autoDuckWhenVoicePlays: e.target.checked },
              }))
            }
            className="rounded accent-violet-500 w-4 h-4 mt-0.5 sm:mt-0 shrink-0"
          />
          <span>
            Automatically lower music volume when voiceover is playing · आवाज़ चलते समय संगीत अपने-आप धीमा करें
          </span>
        </label>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveCategory('All')}
          className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeCategory === 'All'
              ? 'bg-gradient-to-r from-violet-600 to-pink-600 text-white'
              : 'bg-[#150f23] border border-violet-300/12 text-zinc-300 hover:text-white'
          }`}
        >
          All (12)
        </button>
        {MUSIC_CATEGORIES.map(({ category, labelHindi }) => (
          <button
            key={category}
            type="button"
            onClick={() => setActiveCategory(category)}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeCategory === category
                ? 'bg-gradient-to-r from-violet-600 to-pink-600 text-white'
                : 'bg-[#150f23] border border-violet-300/12 text-zinc-300 hover:text-white'
            }`}
          >
            {category} · {labelHindi}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {filteredTracks.map((track) => {
          const isSelected =
            project.music.source === 'library' && project.music.trackId === track.id;
          const isPlaying = previewingId === track.id;
          const isLoading = isGeneratingPreview === track.id;

          return (
            <div
              key={track.id}
              className={`p-3.5 rounded-xl border transition-colors flex flex-col justify-between gap-3 ${
                isSelected
                  ? 'bg-violet-600/15 border-pink-500'
                  : 'bg-[#150f23] border-violet-300/12 hover:border-violet-300/25'
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="text-sm font-semibold text-white">
                    {track.titleHindi} · {track.title}
                  </div>
                  <span className="text-[11px] text-zinc-400 font-mono-num shrink-0">
                    {track.category} · {track.bpm} BPM
                  </span>
                </div>
                <p className="text-xs text-zinc-400 mt-1">{track.description}</p>
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handlePreviewTrack(track)}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg border border-violet-300/20 bg-[#0d0915] hover:bg-violet-500/10 text-zinc-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>
                    {isLoading ? 'Loading...' : isPlaying ? 'Stop' : 'Preview'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectLibraryTrack(track)}
                  className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-600 text-white'
                      : 'bg-violet-600 hover:bg-violet-500 text-white'
                  }`}
                >
                  {isSelected ? <Check className="w-3.5 h-3.5" /> : <Music className="w-3.5 h-3.5" />}
                  <span>{isSelected ? 'Selected' : 'Use Track'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <p className="text-[11px] text-zinc-500">
        Copyright Policy: All built-in tracks are synthesized in-studio and 100% royalty-free. Only upload personal or licensed royalty-free music.
      </p>

      {!standaloneMode && (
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
            <span>Next: Text & Subtitles · सबटाइटल सजाएँ</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
