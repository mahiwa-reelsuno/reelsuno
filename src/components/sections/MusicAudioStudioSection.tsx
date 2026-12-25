import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AudioWaveform,
  BookmarkCheck,
  Clock,
  ExternalLink,
  Heart,
  Info,
  Music,
  Pause,
  Play,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import type {
  AudioAnalysisResult,
  LibraryMusicTrack,
  MusicCategory,
  ReelProject,
  SavedMusicTrackItem,
} from '../../types/reel';
import { analyzeMusicBuffer, decodeAudioFileToBuffer } from '../../lib/audioAnalyzer';
import {
  MUSIC_CATEGORIES,
  ROYALTY_FREE_LIBRARY,
  getLibraryTrackPreviewBlobUrl,
  synthesizeLibraryMusicBuffer,
} from '../../lib/musicEngine';

interface MusicAudioStudioSectionProps {
  project: ReelProject;
  savedMusicTracks: SavedMusicTrackItem[];
  onUpdateProject: (updater: (prev: ReelProject) => ReelProject) => void;
  onSaveMusicTrack: (track: SavedMusicTrackItem) => Promise<void>;
  onDeleteMusicTrack: (trackId: string) => Promise<void>;
  onToggleFavoriteMusic: (track: SavedMusicTrackItem) => Promise<void>;
  onUseSavedMusicTrack: (track: SavedMusicTrackItem) => void;
  onAutoSyncBeats: () => Promise<void> | void;
  onOpenMaker: () => void;
}

export const MusicAudioStudioSection: React.FC<MusicAudioStudioSectionProps> = ({
  project,
  savedMusicTracks,
  onUpdateProject,
  onSaveMusicTrack,
  onDeleteMusicTrack,
  onToggleFavoriteMusic,
  onUseSavedMusicTrack,
  onAutoSyncBeats,
  onOpenMaker,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const waveformCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const libraryAudioRef = useRef<HTMLAudioElement | null>(null);
  const libraryBlobUrlRef = useRef<string | null>(null);

  const [analysis, setAnalysis] = useState<AudioAnalysisResult | null>(
    project.audioAnalysis || null
  );
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isPlayingTrack, setIsPlayingTrack] = useState(false);
  const [playingLibraryId, setPlayingLibraryId] = useState<string | null>(null);
  const [loadingLibraryId, setLoadingLibraryId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<'All' | MusicCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  // Private Library Save metadata form (filled after upload)
  const [pendingUploadDataUrl, setPendingUploadDataUrl] = useState('');
  const [pendingAnalysis, setPendingAnalysis] = useState<AudioAnalysisResult | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftMood, setDraftMood] = useState<MusicCategory>('Romantic');
  const [draftSourceLabel, setDraftSourceLabel] = useState('YouTube Audio Library / Personal Upload');
  const [draftLicenseInfo, setDraftLicenseInfo] = useState('Creator-verified license or attribution');
  const [draftAttribution, setDraftAttribution] = useState('');
  const [draftVerifiedSafe, setDraftVerifiedSafe] = useState(false);
  const [savingToLib, setSavingToLib] = useState(false);

  useEffect(() => {
    return () => {
      if (libraryBlobUrlRef.current) {
        URL.revokeObjectURL(libraryBlobUrlRef.current);
      }
    };
  }, []);

  // Draw real waveform + detected beat lines + pauses
  useEffect(() => {
    const canvas = waveformCanvasRef.current;
    if (!canvas || !analysis) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#0c0c0f';
    ctx.fillRect(0, 0, w, h);

    // Highlight pauses
    for (const pause of analysis.pauses) {
      const px = (pause.startSec / Math.max(0.1, analysis.durationSec)) * w;
      const pw = Math.max(
        2,
        ((pause.endSec - pause.startSec) / Math.max(0.1, analysis.durationSec)) * w
      );
      ctx.fillStyle = 'rgba(251, 191, 36, 0.14)';
      ctx.fillRect(px, 0, pw, h);
    }

    // Draw waveform bars (charcoal + gold/amber palette)
    const peaks = analysis.waveformPeaks;
    const barW = w / Math.max(1, peaks.length);
    peaks.forEach((p, idx) => {
      const bh = Math.max(4, p * (h * 0.78));
      const x = idx * barW;
      const y = (h - bh) / 2;
      ctx.fillStyle = p > 0.65 ? '#FBBF24' : '#D97706';
      ctx.fillRect(x, y, Math.max(1.5, barW - 1.5), bh);
    });

    // Draw detected beat ticks
    ctx.fillStyle = 'rgba(254, 240, 138, 0.8)';
    for (const bt of analysis.beatTimes.slice(0, 80)) {
      const bx = (bt / Math.max(0.1, analysis.durationSec)) * w;
      ctx.fillRect(bx, 0, 1.5, 11);
      ctx.fillRect(bx, h - 11, 1.5, 11);
    }
  }, [analysis]);

  const handleUploadMusic = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setNotice('');
    setIsAnalyzing(true);
    try {
      const { audioBuffer, dataUrl } = await decodeAudioFileToBuffer(file);
      const res = analyzeMusicBuffer(audioBuffer);
      setAnalysis(res);
      setPendingUploadDataUrl(dataUrl);
      setPendingAnalysis(res);
      setDraftTitle(file.name.replace(/\.[^.]+$/, '').slice(0, 100));
      setDraftVerifiedSafe(false);

      onUpdateProject((prev) => ({
        ...prev,
        audioAnalysis: res,
        music: {
          ...prev.music,
          source: 'uploaded',
          title: file.name,
          uploadedDataUrl: dataUrl,
          trimStartSec: 0,
          trimEndSec: Number(Math.min(res.durationSec, prev.duration).toFixed(1)),
          detectedBpm: res.estimatedBpm,
          beatTimes: res.beatTimes,
          moodEstimate: res.moodEstimate,
          sourceLabel: 'Uploaded Audio',
          licenseInfo: 'User-uploaded track (verify license before publishing)',
          loop: prev.music.loop !== false,
          fadeInSec: prev.music.fadeInSec ?? 0.65,
          fadeOutSec: prev.music.fadeOutSec ?? 1.2,
        },
      }));
      setNotice(
        `Analyzed ${res.durationSec}s track (~${res.estimatedBpm} BPM, ${res.beatTimes.length} beats). You can also save it to your Private Music Library below.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? `Could not decode audio: ${err.message}. Try MP3, WAV, or M4A supported by your browser.`
          : 'Could not decode uploaded audio.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSaveToPrivateLibrary = async (e: React.FormEvent) => {
    e.preventDefault();
    const dataUrl = pendingUploadDataUrl || project.music.uploadedDataUrl || '';
    if (!dataUrl || !draftTitle.trim()) return;
    setSavingToLib(true);
    setError('');
    try {
      const activeAnal = pendingAnalysis || analysis;
      const item: SavedMusicTrackItem = {
        id: crypto.randomUUID(),
        title: draftTitle.trim().slice(0, 140),
        mood: draftMood,
        durationSec: activeAnal?.durationSec || project.duration,
        sourceLabel: draftSourceLabel.trim() || 'Uploaded Track',
        licenseInfo:
          draftLicenseInfo.trim() ||
          'Creator-supplied file (license verified independently by creator)',
        attribution: draftAttribution.trim(),
        verifiedSafe: draftVerifiedSafe,
        mimeType: 'audio/mpeg',
        audioDataUrl: dataUrl,
        isFavorite: false,
        lastUsedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        detectedBpm: activeAnal?.estimatedBpm || project.music.detectedBpm,
        beatTimes: activeAnal?.beatTimes || project.music.beatTimes,
        moodEstimate: activeAnal?.moodEstimate || project.music.moodEstimate,
        audioAnalysis: activeAnal || undefined,
      };
      await onSaveMusicTrack(item);
      setPendingUploadDataUrl('');
      setNotice(`Saved "${item.title}" to your Private Music Library.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed saving track to library.');
    } finally {
      setSavingToLib(false);
    }
  };

  const togglePreviewUploaded = () => {
    const el = previewAudioRef.current;
    if (!el || !project.music.uploadedDataUrl) return;
    if (isPlayingTrack) {
      el.pause();
      setIsPlayingTrack(false);
    } else {
      if (libraryAudioRef.current) {
        libraryAudioRef.current.pause();
        setPlayingLibraryId(null);
      }
      el.currentTime = project.music.trimStartSec ?? 0;
      el.volume = Math.max(0, Math.min(1, project.music.volume / 100));
      el.play().catch(() => undefined);
      setIsPlayingTrack(true);
    }
  };

  const handleToggleLibraryPreview = async (track: LibraryMusicTrack) => {
    const el = libraryAudioRef.current;
    if (!el) return;

    if (playingLibraryId === track.id) {
      el.pause();
      setPlayingLibraryId(null);
      return;
    }

    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      setIsPlayingTrack(false);
    }

    setLoadingLibraryId(track.id);
    try {
      const url = await getLibraryTrackPreviewBlobUrl(track, 16);
      if (libraryBlobUrlRef.current) {
        URL.revokeObjectURL(libraryBlobUrlRef.current);
      }
      libraryBlobUrlRef.current = url;
      el.src = url;
      el.volume = Math.max(0, Math.min(1, project.music.volume / 100));
      await el.play();
      setPlayingLibraryId(track.id);
    } catch {
      setError('Could not synthesize preview in this browser.');
    } finally {
      setLoadingLibraryId(null);
    }
  };

  const handleSelectLibraryTrack = async (track: LibraryMusicTrack) => {
    setError('');
    setIsAnalyzing(true);
    try {
      let trackAnalysis: AudioAnalysisResult | undefined;
      if (typeof OfflineAudioContext !== 'undefined') {
        const buf = await synthesizeLibraryMusicBuffer(track, project.duration);
        trackAnalysis = analyzeMusicBuffer(buf);
        setAnalysis(trackAnalysis);
      }
      onUpdateProject((prev) => ({
        ...prev,
        audioAnalysis: trackAnalysis ?? prev.audioAnalysis,
        music: {
          ...prev.music,
          source: 'library',
          trackId: track.id,
          title: `${track.titleHindi} · ${track.title}`,
          category: track.category,
          detectedBpm: trackAnalysis?.estimatedBpm || track.bpm,
          beatTimes: trackAnalysis?.beatTimes || [],
          moodEstimate: trackAnalysis?.moodEstimate || `${track.category} (${track.bpm} BPM)`,
          sourceLabel: track.sourceLabel,
          licenseInfo: track.licenseInfo,
          attribution: track.attribution,
        },
      }));
      setNotice(`Selected "${track.title}" (${track.category} · ${track.bpm} BPM).`);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredLibrary = useMemo(() => {
    return ROYALTY_FREE_LIBRARY.filter((t) => {
      if (selectedCategory !== 'All' && t.category !== selectedCategory) return false;
      if (!normalizedQuery) return true;
      return (
        t.title.toLowerCase().includes(normalizedQuery) ||
        t.titleHindi.toLowerCase().includes(normalizedQuery) ||
        t.category.toLowerCase().includes(normalizedQuery) ||
        t.description.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [selectedCategory, normalizedQuery]);

  const filteredSaved = useMemo(() => {
    return savedMusicTracks.filter((t) => {
      if (favoritesOnly && !t.isFavorite) return false;
      if (selectedCategory !== 'All' && t.mood !== selectedCategory) return false;
      if (!normalizedQuery) return true;
      return (
        t.title.toLowerCase().includes(normalizedQuery) ||
        t.mood.toLowerCase().includes(normalizedQuery) ||
        t.sourceLabel.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [savedMusicTracks, favoritesOnly, selectedCategory, normalizedQuery]);

  const recentlyUsed = useMemo(() => {
    return [...savedMusicTracks]
      .filter((t) => Boolean(t.lastUsedAt))
      .sort((a, b) => (b.lastUsedAt || '').localeCompare(a.lastUsedAt || ''))
      .slice(0, 5);
  }, [savedMusicTracks]);

  return (
    <div className="space-y-5 min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-white/10">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
            <AudioWaveform className="w-5 h-5 text-amber-400" />
            <span>Music &amp; Audio Studio · म्यूज़िक स्टूडियो</span>
          </h2>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            Browse 11 built-in royalty-free moods, import MP3/WAV from YouTube Audio Library, analyze
            beats/BPM locally, and balance voice clarity above music.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isSyncing}
            onClick={async () => {
              setIsSyncing(true);
              try {
                await onAutoSyncBeats();
                setNotice('Synced Shayari animations & cuts to music beats and voice timing!');
              } finally {
                setIsSyncing(false);
              }
            }}
            className="min-h-[38px] px-3.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-zinc-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>{isSyncing ? 'Syncing...' : 'Auto Sync Beats'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenMaker}
            className="min-h-[38px] px-3.5 rounded-xl border border-white/12 bg-[#18181d] hover:border-amber-400/40 text-zinc-200 text-xs font-medium cursor-pointer"
          >
            Back to Maker
          </button>
        </div>
      </div>

      {error && (
        <p className="text-xs text-rose-200 bg-rose-950/40 border border-rose-500/35 rounded-xl p-3">
          {error}
        </p>
      )}
      {notice && (
        <p className="text-xs text-emerald-200 bg-emerald-950/35 border border-emerald-500/35 rounded-xl p-3">
          {notice}
        </p>
      )}

      {/* YouTube Audio Library Official Workflow + Upload */}
      <div className="bg-[#141418] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-white">
              Upload MP3 / WAV or Use YouTube Audio Library
            </h3>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Your original uploaded audio file stays private in your browser and is never modified
              destructively.
            </p>
          </div>
          <a
            href="https://www.youtube.com/audiolibrary"
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[38px] px-3.5 rounded-xl border border-amber-400/35 bg-amber-500/12 hover:bg-amber-500/20 text-amber-200 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Open YouTube Audio Library</span>
          </a>
        </div>

        <div className="rounded-xl bg-[#0c0c0f] border border-amber-400/20 p-3 flex items-start gap-2.5 text-[11px] text-zinc-300">
          <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="text-amber-200 font-medium">License &amp; Attribution Notice</p>
            <p>
              Download official royalty-free MP3 tracks directly from YouTube Audio Library in a new
              tab, then upload here. User uploads are never automatically marked copyright-free —
              record attribution or license notes below if the creator requires credit.
            </p>
          </div>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="audio/*,.mp3,.wav,.m4a,.ogg"
          onChange={handleUploadMusic}
          className="hidden"
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={isAnalyzing}
            className="min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-zinc-950 text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Upload className="w-4 h-4" />
            <span>{isAnalyzing ? 'Analyzing Beats...' : 'Upload Music (MP3 / WAV / M4A)'}</span>
          </button>

          {project.music.source === 'uploaded' && project.music.uploadedDataUrl && (
            <button
              type="button"
              onClick={togglePreviewUploaded}
              className="min-h-[42px] px-3.5 rounded-xl border border-amber-400/35 bg-amber-500/10 text-amber-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {isPlayingTrack ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isPlayingTrack ? 'Pause Track' : 'Preview Uploaded'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              onUpdateProject((prev) => ({
                ...prev,
                music: { ...prev.music, source: 'none', title: 'No background music' },
              }))
            }
            className="min-h-[42px] px-3.5 rounded-xl border border-white/12 bg-[#0c0c0f] text-zinc-300 hover:text-white text-xs cursor-pointer"
          >
            Mute Music
          </button>
        </div>

        <audio
          ref={previewAudioRef}
          src={project.music.uploadedDataUrl || undefined}
          onEnded={() => setIsPlayingTrack(false)}
          className="hidden"
        />
        <audio
          ref={libraryAudioRef}
          onEnded={() => setPlayingLibraryId(null)}
          className="hidden"
        />

        {/* Save Uploaded Track to Private Music Library */}
        {(pendingUploadDataUrl || project.music.source === 'uploaded') && (
          <form
            onSubmit={handleSaveToPrivateLibrary}
            className="rounded-xl bg-[#0c0c0f] border border-white/10 p-3.5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-amber-300 inline-flex items-center gap-1.5">
                <BookmarkCheck className="w-4 h-4" />
                Save Track to Private Music Library
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
              <input
                type="text"
                required
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="Track title..."
                className="min-h-[36px] rounded-lg bg-[#141418] border border-white/12 px-2.5 text-white"
              />
              <select
                value={draftMood}
                onChange={(e) => setDraftMood(e.target.value as MusicCategory)}
                className="min-h-[36px] rounded-lg bg-[#141418] border border-white/12 px-2.5 text-white"
              >
                {MUSIC_CATEGORIES.map((c) => (
                  <option key={c.category} value={c.category}>
                    {c.category} ({c.labelHindi})
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={draftSourceLabel}
                onChange={(e) => setDraftSourceLabel(e.target.value)}
                placeholder="Source (e.g. YouTube Audio Library)"
                className="min-h-[36px] rounded-lg bg-[#141418] border border-white/12 px-2.5 text-white"
              />
              <input
                type="text"
                value={draftAttribution}
                onChange={(e) => setDraftAttribution(e.target.value)}
                placeholder="Attribution / Artist credit (optional)"
                className="min-h-[36px] rounded-lg bg-[#141418] border border-white/12 px-2.5 text-white"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <input
                type="text"
                value={draftLicenseInfo}
                onChange={(e) => setDraftLicenseInfo(e.target.value)}
                placeholder="License info (e.g. YT Audio Library — No Attribution Required)"
                className="flex-1 min-w-[220px] min-h-[36px] rounded-lg bg-[#141418] border border-white/12 px-2.5 text-zinc-200"
              />
              <label className="inline-flex items-center gap-1.5 text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftVerifiedSafe}
                  onChange={(e) => setDraftVerifiedSafe(e.target.checked)}
                  className="accent-amber-500"
                />
                <span>I verified safe license</span>
              </label>
              <button
                type="submit"
                disabled={savingToLib || !draftTitle.trim()}
                className="min-h-[36px] px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 font-semibold cursor-pointer disabled:opacity-50"
              >
                {savingToLib ? 'Saving...' : 'Save to My Library'}
              </button>
            </div>
          </form>
        )}

        {/* Waveform Visualization */}
        {analysis && (
          <div className="space-y-3 pt-1">
            <canvas
              ref={waveformCanvasRef}
              width={900}
              height={120}
              className="w-full h-28 rounded-xl border border-white/10 block"
            />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="rounded-lg bg-[#0c0c0f] border border-white/10 p-2.5">
                <p className="text-zinc-400">Duration</p>
                <p className="text-white font-mono-num font-semibold mt-0.5">
                  {analysis.durationSec}s
                </p>
              </div>
              <div className="rounded-lg bg-[#0c0c0f] border border-white/10 p-2.5">
                <p className="text-zinc-400">Est. Tempo</p>
                <p className="text-amber-300 font-mono-num font-semibold mt-0.5">
                  ~{analysis.estimatedBpm} BPM
                </p>
              </div>
              <div className="rounded-lg bg-[#0c0c0f] border border-white/10 p-2.5">
                <p className="text-zinc-400">Detected Beats</p>
                <p className="text-orange-300 font-mono-num font-semibold mt-0.5">
                  {analysis.beatTimes.length}
                </p>
              </div>
              <div className="rounded-lg bg-[#0c0c0f] border border-white/10 p-2.5">
                <p className="text-zinc-400">Mood Estimate</p>
                <p className="text-zinc-100 font-semibold mt-0.5 truncate">
                  {analysis.moodEstimate}
                </p>
              </div>
            </div>

            {analysis.suggestions.length > 0 && (
              <div className="rounded-xl bg-[#0c0c0f] border border-white/10 p-3 space-y-1.5">
                <p className="text-xs font-semibold text-amber-300 inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> Beat &amp; Pause Timing Suggestions
                </p>
                {analysis.suggestions.slice(0, 5).map((sug, i) => (
                  <p key={`${sug.type}-${i}`} className="text-[11px] text-zinc-300">
                    <span className="font-mono-num text-amber-400 mr-2">
                      {sug.timeSec.toFixed(1)}s
                    </span>
                    {sug.label}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Independent Music & Voice Mix Controls */}
      <div className="bg-[#141418] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-white">
            Mix, Voice Balance, Trim, Fade &amp; Loop
          </h3>
          <span className="text-[11px] text-amber-300/90">
            Active: {project.music.title}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs text-zinc-300">
          <label className="space-y-1">
            <span className="inline-flex items-center gap-1">
              <Music className="w-3.5 h-3.5 text-amber-400" />
              Music Volume: {project.music.volume}%
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={project.music.volume}
              onChange={(e) =>
                onUpdateProject((prev) => ({
                  ...prev,
                  music: { ...prev.music, volume: Number(e.target.value) },
                }))
              }
              className="w-full accent-amber-500"
            />
          </label>
          <label className="space-y-1">
            <span className="inline-flex items-center gap-1">
              <Volume2 className="w-3.5 h-3.5 text-orange-400" />
              Voice Volume: {project.voiceover.volume}%
            </span>
            <input
              type="range"
              min={0}
              max={150}
              value={project.voiceover.volume}
              onChange={(e) =>
                onUpdateProject((prev) => ({
                  ...prev,
                  voiceover: { ...prev.voiceover, volume: Number(e.target.value) },
                }))
              }
              className="w-full accent-orange-500"
            />
          </label>
          <label className="space-y-1">
            <span>Fade In: {(project.music.fadeInSec ?? 0.65).toFixed(1)}s</span>
            <input
              type="range"
              min={0.1}
              max={4}
              step={0.1}
              value={project.music.fadeInSec ?? 0.65}
              onChange={(e) =>
                onUpdateProject((prev) => ({
                  ...prev,
                  music: { ...prev.music, fadeInSec: Number(e.target.value) },
                }))
              }
              className="w-full accent-amber-500"
            />
          </label>
          <label className="space-y-1">
            <span>Fade Out: {(project.music.fadeOutSec ?? 1.2).toFixed(1)}s</span>
            <input
              type="range"
              min={0.2}
              max={4.5}
              step={0.1}
              value={project.music.fadeOutSec ?? 1.2}
              onChange={(e) =>
                onUpdateProject((prev) => ({
                  ...prev,
                  music: { ...prev.music, fadeOutSec: Number(e.target.value) },
                }))
              }
              className="w-full accent-amber-500"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-zinc-300">
          {project.music.source === 'uploaded' && (
            <>
              <label className="inline-flex items-center gap-1.5">
                <span>Trim Start (s)</span>
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  value={project.music.trimStartSec ?? 0}
                  onChange={(e) =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      music: {
                        ...prev.music,
                        trimStartSec: Math.max(0, Number(e.target.value) || 0),
                      },
                    }))
                  }
                  className="w-20 min-h-[34px] rounded-lg bg-[#0c0c0f] border border-white/12 px-2 text-white font-mono-num"
                />
              </label>
              <label className="inline-flex items-center gap-1.5">
                <span>Trim End (s)</span>
                <input
                  type="number"
                  min={1}
                  step={0.5}
                  value={project.music.trimEndSec ?? project.duration}
                  onChange={(e) =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      music: {
                        ...prev.music,
                        trimEndSec: Math.max(1, Number(e.target.value) || prev.duration),
                      },
                    }))
                  }
                  className="w-20 min-h-[34px] rounded-lg bg-[#0c0c0f] border border-white/12 px-2 text-white font-mono-num"
                />
              </label>
            </>
          )}
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={project.music.loop !== false}
              onChange={(e) =>
                onUpdateProject((prev) => ({
                  ...prev,
                  music: { ...prev.music, loop: e.target.checked },
                }))
              }
              className="accent-amber-500"
            />
            <span>Loop Music</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={project.music.autoDuckWhenVoicePlays}
              onChange={(e) =>
                onUpdateProject((prev) => ({
                  ...prev,
                  music: { ...prev.music, autoDuckWhenVoicePlays: e.target.checked },
                }))
              }
              className="accent-amber-500"
            />
            <span>Auto-Duck Under Voice</span>
          </label>
        </div>
      </div>

      {/* Category Filter Strip + Favorites + Recently Used */}
      <div className="bg-[#141418] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-white flex items-center gap-1.5">
            <Music className="w-4 h-4 text-amber-400" />
            <span>Music Library &amp; Categories ({MUSIC_CATEGORIES.length} Moods)</span>
          </h3>
          <button
            type="button"
            onClick={() => setFavoritesOnly((v) => !v)}
            className={`min-h-[34px] px-3 rounded-lg border text-xs inline-flex items-center gap-1.5 cursor-pointer ${
              favoritesOnly
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-white/12 bg-[#0c0c0f] text-zinc-300'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${favoritesOnly ? 'fill-amber-400 text-amber-400' : ''}`} />
            <span>Favorites Only</span>
          </button>
        </div>

        {/* Search & Filter Row */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search music by title, mood, or Hindi keyword..."
              aria-label="Search music library"
              className="w-full min-h-[44px] pl-9 pr-9 rounded-xl bg-[#0c0c0f] border border-white/12 text-xs sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear music search"
                className="min-h-[36px] min-w-[36px] absolute right-1 top-1/2 -translate-y-1/2 inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Tabs (Horizontal scroll on mobile, wrap on desktop) */}
        <div className="flex overflow-x-auto no-scrollbar lg:flex-wrap gap-1.5 pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('All')}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              selectedCategory === 'All'
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-white/10 bg-[#0c0c0f] text-zinc-400 hover:text-white'
            }`}
          >
            All ({ROYALTY_FREE_LIBRARY.length + savedMusicTracks.length})
          </button>
          {MUSIC_CATEGORIES.map((c) => (
            <button
              key={c.category}
              type="button"
              onClick={() => setSelectedCategory(c.category)}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === c.category
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                  : 'border-white/10 bg-[#0c0c0f] text-zinc-400 hover:text-white'
              }`}
            >
              {c.category}
            </button>
          ))}
        </div>

        {/* Recently Used Strip */}
        {recentlyUsed.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-medium text-zinc-400 inline-flex items-center gap-1">
              <Clock className="w-3 h-3 text-amber-400" /> Recently Used Saved Tracks
            </p>
            <div className="flex flex-wrap gap-2">
              {recentlyUsed.map((track) => (
                <button
                  key={`recent-${track.id}`}
                  type="button"
                  onClick={() => onUseSavedMusicTrack(track)}
                  className="px-3 py-1.5 rounded-lg border border-amber-400/25 bg-amber-500/8 hover:bg-amber-500/18 text-xs text-amber-100 cursor-pointer"
                >
                  {track.title} · {track.mood}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Saved Private Music Library */}
        {filteredSaved.length > 0 && (
          <div className="space-y-2 pt-1">
            <p className="text-xs font-semibold text-amber-300">
              Your Private Saved Music Library ({filteredSaved.length})
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {filteredSaved.map((track) => (
                <div
                  key={track.id}
                  className="rounded-xl p-3 border border-white/10 bg-[#0c0c0f] space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">{track.title}</p>
                      <p className="text-[11px] text-zinc-400 truncate">
                        {track.mood} · {track.durationSec}s
                        {track.detectedBpm ? ` · ~${track.detectedBpm} BPM` : ''}
                      </p>
                      <p className="text-[10px] text-amber-300/80 truncate mt-0.5">
                        {track.sourceLabel} · {track.licenseInfo}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleFavoriteMusic(track)}
                        aria-label="Toggle favorite"
                        className="p-1.5 rounded-lg hover:bg-white/5 text-zinc-400 cursor-pointer"
                      >
                        <Heart
                          className={`w-3.5 h-3.5 ${
                            track.isFavorite ? 'fill-amber-400 text-amber-400' : ''
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteMusicTrack(track.id)}
                        aria-label="Delete saved track"
                        className="p-1.5 rounded-lg hover:bg-rose-500/15 text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onUseSavedMusicTrack(track)}
                      className="flex-1 min-h-[32px] rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 text-[11px] font-bold cursor-pointer"
                    >
                      Select for Reel
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Built-in Synthesized Royalty-Free Library */}
        <div className="space-y-2 pt-1">
          <p className="text-xs font-semibold text-zinc-200">
            Built-in Royalty-Free Studio Library ({filteredLibrary.length})
          </p>
          {filteredLibrary.length === 0 ? (
            <div className="rounded-xl border border-white/10 bg-[#0c0c0f] p-4 text-xs text-zinc-400 flex flex-wrap items-center justify-between gap-2">
              <span>No tracks match &ldquo;{searchQuery.trim() || selectedCategory}&rdquo;.</span>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                }}
                className="min-h-[36px] px-3 rounded-lg border border-amber-400/35 text-amber-300 font-medium cursor-pointer"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {filteredLibrary.map((track) => {
                const selected =
                  project.music.source === 'library' && project.music.trackId === track.id;
                const isPreviewing = playingLibraryId === track.id;
                const isLoading = loadingLibraryId === track.id;
                return (
                  <div
                    key={track.id}
                    className={`rounded-xl p-3 border flex flex-col justify-between gap-2.5 ${
                      selected
                        ? 'border-amber-400 bg-amber-500/12'
                        : 'border-white/10 bg-[#0c0c0f] hover:border-amber-400/35'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-white truncate">{track.titleHindi}</p>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/8 text-amber-300 shrink-0">
                          {track.category}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-300 truncate mt-0.5">
                        {track.title} · {track.bpm} BPM · {track.durationSec}s
                      </p>
                      <p className="text-[10px] text-zinc-500 line-clamp-2 mt-1">
                        {track.description}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isLoading}
                        onClick={() => handleToggleLibraryPreview(track)}
                        className="min-h-[40px] px-3 rounded-lg border border-white/12 bg-[#16161b] hover:border-amber-400/40 text-[11px] text-zinc-200 inline-flex items-center gap-1 cursor-pointer"
                      >
                        {isPreviewing ? (
                          <Pause className="w-3 h-3 text-amber-400" />
                        ) : (
                          <Play className="w-3 h-3 text-amber-400" />
                        )}
                        <span>{isLoading ? '...' : isPreviewing ? 'Stop' : 'Preview'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSelectLibraryTrack(track)}
                        className={`flex-1 min-h-[40px] px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                          selected
                            ? 'bg-amber-400 text-zinc-950'
                            : 'bg-amber-500/15 border border-amber-400/35 text-amber-200 hover:bg-amber-500/25'
                        }`}
                      >
                        {selected ? 'Selected' : 'Use in Reel'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
