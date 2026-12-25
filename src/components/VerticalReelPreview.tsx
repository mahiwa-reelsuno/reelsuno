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
  const lastProjectIdRef = useRef<string>(project.id);
  const currentTimeRef = useRef<number>(currentTime);

  const [isMuted, setIsMuted] = useState(false);
  const [audioReadyUrl, setAudioReadyUrl] = useState<string>('');
  const [isMixingAudio, setIsMixingAudio] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [imagesVersion, setImagesVersion] = useState(0);

  useEffect(() => {
    currentTimeRef.current = currentTime;
  }, [currentTime]);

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
    project.id,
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
    const isProjectSwitch = lastProjectIdRef.current !== project.id || !activeAudioUrlRef.current;
    lastProjectIdRef.current = project.id;
    setIsMixingAudio(true);

    const delayMs = isProjectSwitch ? 20 : 160;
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
          const audio = audioRef.current;
          if (audio) {
            audio.src = res.wavBlobUrl;
            audio.load();
          }
        })
        .catch((err) => {
          console.warn('Preview audio mix error:', err);
        })
        .finally(() => {
          if (!cancelled) setIsMixingAudio(false);
        });
    }, delayMs);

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

    const startAudioElement = () => {
      if (!audio || !audioReadyUrl) return;
      if (Math.abs(audio.currentTime - currentTimeRef.current) > 0.25) {
        audio.currentTime = Math.min(currentTimeRef.current, project.duration);
      }
      audio.muted = isMuted;
      audio.volume = 1;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            setAutoplayBlocked(false);
          })
          .catch((err: unknown) => {
            const name = err instanceof Error ? err.name : '';
            if (name === 'NotAllowedError') {
              setAutoplayBlocked(true);
            }
          });
      }
    };

    startAudioElement();

    lastFrameTsRef.current = performance.now();
    let localTime = currentTimeRef.current >= project.duration ? 0 : currentTimeRef.current;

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
    setAutoplayBlocked(false);
    if (!isPlaying && currentTime >= project.duration - 0.1) {
      onTimeChange(0);
      if (audioRef.current) audioRef.current.currentTime = 0;
    }
    if (!isPlaying && audioRef.current && audioReadyUrl) {
      audioRef.current.muted = isMuted;
      audioRef.current.play().catch(() => undefined);
    }
    onPlayingChange(!isPlaying);
  };

  const handleUnlockAudio = () => {
    const audio = audioRef.current;
    if (!audio || !audioReadyUrl) return;
    audio.muted = false;
    setIsMuted(false);
    if (Math.abs(audio.currentTime - currentTimeRef.current) > 0.25) {
      audio.currentTime = Math.min(currentTimeRef.current, project.duration);
    }
    audio
      .play()
      .then(() => setAutoplayBlocked(false))
      .catch(() => undefined);
  };

  const handleScrub = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    onTimeChange(val);
    if (audioRef.current) {
      audioRef.current.currentTime = val;
    }
  };

  const hasMusic = project.music.source !== 'none' && project.music.volume > 0;
  const hasVoice = project.voiceover.source !== 'none' && Boolean(project.voiceover.audioDataUrl);

  return (
    <div className="flex flex-col bg-[#141418] border border-white/10 rounded-2xl p-3.5 sm:p-4 w-full min-w-0">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="text-xs text-zinc-400 truncate">
          <span className="font-semibold text-zinc-100">Live Preview</span>
          <span className="mx-1.5" aria-hidden="true">·</span>
          <span className="font-mono-num">{project.resolution}</span>
          <span className="mx-1.5" aria-hidden="true">·</span>
          <span className="font-mono-num">{project.duration}s</span>
        </div>
        {isMixingAudio ? (
          <span className="text-[11px] text-amber-300 shrink-0">Preparing audio...</span>
        ) : hasMusic || hasVoice ? (
          <span className="text-[11px] text-emerald-300/90 shrink-0 truncate max-w-[130px]">
            {hasMusic ? `${project.music.title}` : 'Voice ready'}
          </span>
        ) : null}
      </div>

      {/* Responsive 9:16 Vertical Viewport */}
      <div className="relative mx-auto w-full max-w-[215px] min-[360px]:max-w-[250px] sm:max-w-[280px] xl:max-w-[295px] 2xl:max-w-[330px] aspect-[9/16] rounded-xl overflow-hidden bg-[#09090b] border border-white/12">
        <canvas
          ref={canvasRef}
          width={540}
          height={960}
          onClick={handleTogglePlay}
          className="w-full h-full object-contain cursor-pointer block"
        />

        {project.slides.length === 0 && !project.shayariText.trim() && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-5 text-center bg-black/40">
            <p className="text-sm font-semibold text-zinc-100 mb-1">
              अपनी शायरी लिखें
            </p>
            <p className="text-xs text-zinc-300">
              शायरी लिखें और &ldquo;Create My Reel with AI&rdquo; दबाएँ — लाइव 9:16 प्रीव्यू यहाँ दिखेगा।
            </p>
          </div>
        )}

        {autoplayBlocked && isPlaying && (
          <button
            type="button"
            onClick={handleUnlockAudio}
            className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-xl bg-amber-400 text-zinc-950 text-xs font-bold shadow-lg cursor-pointer whitespace-nowrap"
          >
            Tap for Sound
          </button>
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
          className="w-full accent-amber-500 h-2 bg-zinc-800 rounded-lg cursor-pointer"
        />

        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleTogglePlay}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-105 text-zinc-950 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
              className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-xl border border-white/12 text-zinc-300 hover:text-white hover:border-amber-400/40 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                const nextMuted = !isMuted;
                setIsMuted(nextMuted);
                if (!nextMuted && isPlaying) {
                  setAutoplayBlocked(false);
                  audioRef.current?.play().catch(() => undefined);
                }
              }}
              title={isMuted ? 'Unmute preview' : 'Mute preview'}
              aria-label={isMuted ? 'Unmute preview' : 'Mute preview'}
              className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-xl border border-white/12 text-zinc-300 hover:text-white hover:border-amber-400/40 transition-colors cursor-pointer"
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
            className="w-full mt-1 inline-flex items-center justify-center gap-2 min-h-[44px] py-2 px-4 rounded-xl border border-amber-400/35 bg-amber-500/12 hover:bg-amber-500/20 text-amber-200 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            <Film className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Download MP4 · वीडियो डाउनलोड करें</span>
          </button>
        )}
      </div>
    </div>
  );
};
