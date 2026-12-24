import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Volume2, VolumeX, Film } from 'lucide-react';
import type { ReelProject } from '../types/reel';
import { mixProjectMasterAudio } from '../lib/audioMixer';
import { ImageBitmapCache, renderReelFrame } from '../lib/canvasRenderer';

interface VerticalReelPreviewProps {
  project: ReelProject;
  currentTime: number;
  onTimeChange: (t: number) => void;
  isPlaying: boolean;
  onPlayingChange: (playing: boolean) => void;
  onJumpToExport?: () => void;
}

function formatTimecode(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe % 1) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export const VerticalReelPreview: React.FC<VerticalReelPreviewProps> = ({
  project,
  currentTime,
  onTimeChange,
  isPlaying,
  onPlayingChange,
  onJumpToExport,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageCacheRef = useRef<ImageBitmapCache>(new ImageBitmapCache());
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameTsRef = useRef<number>(0);
  const activeAudioUrlRef = useRef<string>('');

  const [isMuted, setIsMuted] = useState(false);
  const [audioReadyUrl, setAudioReadyUrl] = useState<string>('');
  const [isMixingAudio, setIsMixingAudio] = useState(false);
  const [imagesVersion, setImagesVersion] = useState(0);

  // Clean up object URL on unmount
  useEffect(() => {
    return () => {
      if (activeAudioUrlRef.current) {
        URL.revokeObjectURL(activeAudioUrlRef.current);
        activeAudioUrlRef.current = '';
      }
    };
  }, []);

  const slideUrlsKey = project.slides.map((s) => s.imageUrl).join('|');
  useEffect(() => {
    let active = true;
    imageCacheRef.current
      .preloadProjectSlides(project.slides)
      .then(() => {
        if (active) setImagesVersion((v) => v + 1);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [slideUrlsKey, project.slides]);

  const audioConfigKey = [
    project.duration,
    project.voiceover.source,
    project.voiceover.audioDataUrl.slice(0, 64),
    project.voiceover.audioDataUrl.length,
    project.voiceover.startOffsetSec || 0,
    project.voiceover.speed,
    project.voiceover.volume,
    project.music.source,
    project.music.trackId,
    project.music.uploadedDataUrl?.length || 0,
    project.music.volume,
    project.music.autoDuckWhenVoicePlays,
    project.music.trimStartSec || 0,
    project.music.trimEndSec || 0,
    project.music.fadeInSec || 0,
    project.music.fadeOutSec || 0,
    project.music.loop === false ? 0 : 1,
  ].join('::');

  useEffect(() => {
    let cancelled = false;
    setIsMixingAudio(true);

    const timer = window.setTimeout(() => {
      mixProjectMasterAudio(project)
        .then((res) => {
          if (cancelled) {
            URL.revokeObjectURL(res.wavBlobUrl);
            return;
          }
          if (activeAudioUrlRef.current) {
            URL.revokeObjectURL(activeAudioUrlRef.current);
          }
          activeAudioUrlRef.current = res.wavBlobUrl;
          setAudioReadyUrl(res.wavBlobUrl);
        })
        .catch((err) => {
          console.warn('Preview audio mix error:', err);
        })
        .finally(() => {
          if (!cancelled) setIsMixingAudio(false);
        });
    }, 260);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [audioConfigKey]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderReelFrame(ctx, project, imageCacheRef.current, currentTime, false);
  }, [project, currentTime, imagesVersion]);

  useEffect(() => {
    const audio = audioRef.current;

    if (!isPlaying) {
      if (audio && !audio.paused) {
        audio.pause();
      }
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    if (audio && audioReadyUrl) {
      if (Math.abs(audio.currentTime - currentTime) > 0.25) {
        audio.currentTime = Math.min(currentTime, project.duration);
      }
      audio.muted = isMuted;
      audio.play().catch(() => undefined);
    }

    lastFrameTsRef.current = performance.now();
    let localTime = currentTime >= project.duration ? 0 : currentTime;

    const tick = (now: number) => {
      const dt = (now - lastFrameTsRef.current) / 1000;
      lastFrameTsRef.current = now;

      if (audio && !audio.paused && audioReadyUrl && audio.readyState >= 2) {
        localTime = audio.currentTime;
      } else {
        localTime += dt;
      }

      if (localTime >= project.duration) {
        onTimeChange(project.duration);
        onPlayingChange(false);
        if (audio) audio.pause();
        return;
      }

      onTimeChange(localTime);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isPlaying, audioReadyUrl, project.duration, isMuted]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = isMuted;
    }
  }, [isMuted]);

  const handleTogglePlay = () => {
    if (!isPlaying && currentTime >= project.duration - 0.1) {
      onTimeChange(0);
      if (audioRef.current) audioRef.current.currentTime = 0;
    }
    onPlayingChange(!isPlaying);
  };

  const handleScrub = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    onTimeChange(val);
    if (audioRef.current) {
      audioRef.current.currentTime = val;
    }
  };

  return (
    <div className="flex flex-col bg-[#120d1d] border border-violet-300/12 rounded-2xl p-3.5 sm:p-4 w-full min-w-0">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="text-xs text-zinc-400 truncate">
          <span className="font-medium text-zinc-200">Live 9:16 Preview</span>
          <span className="mx-1.5" aria-hidden="true">·</span>
          <span className="font-mono-num">{project.resolution}</span>
          <span className="mx-1.5" aria-hidden="true">·</span>
          <span className="font-mono-num">{project.duration}s</span>
        </div>
        {isMixingAudio && (
          <span className="text-[11px] text-violet-300 font-mono-num shrink-0">Syncing...</span>
        )}
      </div>

      {/* Responsive 9:16 Vertical Viewport */}
      <div className="relative mx-auto w-full max-w-[260px] sm:max-w-[280px] xl:max-w-[300px] 2xl:max-w-[340px] aspect-[9/16] rounded-xl overflow-hidden bg-[#08050e] border border-violet-300/15">
        <canvas
          ref={canvasRef}
          width={540}
          height={960}
          onClick={handleTogglePlay}
          className="w-full h-full object-contain cursor-pointer block"
        />

        {project.slides.length === 0 && !project.shayariText.trim() && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-5 text-center bg-black/35">
            <p className="text-sm font-medium text-zinc-100 mb-1">
              अपनी शायरी और तस्वीरें जोड़ें
            </p>
            <p className="text-xs text-zinc-400">
              Enter Shayari in Step 1 and add photos in Step 2 to preview your vertical reel.
            </p>
          </div>
        )}
      </div>

      <audio ref={audioRef} src={audioReadyUrl || undefined} preload="auto" className="hidden" />

      <div className="mt-3.5 space-y-2.5">
        <input
          type="range"
          min={0}
          max={project.duration}
          step={0.05}
          value={Math.min(currentTime, project.duration)}
          onChange={handleScrub}
          aria-label="Scrub video timeline"
          className="w-full accent-violet-500 h-2 bg-zinc-800 rounded-lg cursor-pointer"
        />

        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleTogglePlay}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isPlaying ? 'Pause' : 'Play'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onPlayingChange(false);
                onTimeChange(0);
                if (audioRef.current) audioRef.current.currentTime = 0;
              }}
              title="Restart from 0:00"
              aria-label="Restart preview"
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-violet-300/15 text-zinc-300 hover:text-white hover:bg-violet-500/10 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setIsMuted((m) => !m)}
              title={isMuted ? 'Unmute preview' : 'Mute preview'}
              aria-label={isMuted ? 'Unmute preview' : 'Mute preview'}
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-violet-300/15 text-zinc-300 hover:text-white hover:bg-violet-500/10 transition-colors cursor-pointer"
            >
              {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
          </div>

          <div className="text-xs text-zinc-400 font-mono-num whitespace-nowrap shrink-0">
            {formatTimecode(currentTime)} / {formatTimecode(project.duration)}
          </div>
        </div>

        {onJumpToExport && (
          <button
            type="button"
            onClick={onJumpToExport}
            className="w-full mt-1 inline-flex items-center justify-center gap-2 min-h-[42px] py-2 px-4 rounded-lg border border-violet-400/25 bg-violet-500/10 hover:bg-violet-500/20 text-violet-200 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
          >
            <Film className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Create & Download MP4 · रील डाउनलोड</span>
          </button>
        )}
      </div>
    </div>
  );
};
