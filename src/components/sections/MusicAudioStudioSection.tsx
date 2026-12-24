import React, { useEffect, useRef, useState } from 'react';
import { AudioWaveform, Music, Pause, Play, Sparkles, Upload } from 'lucide-react';
import type { AudioAnalysisResult, ReelProject } from '../../types/reel';
import { analyzeMusicBuffer, decodeAudioFileToBuffer } from '../../lib/audioAnalyzer';
import { ROYALTY_FREE_LIBRARY } from '../../lib/musicEngine';

interface MusicAudioStudioSectionProps {
  project: ReelProject;
  onUpdateProject: (updater: (prev: ReelProject) => ReelProject) => void;
  onOpenMaker: () => void;
}

export const MusicAudioStudioSection: React.FC<MusicAudioStudioSectionProps> = ({
  project,
  onUpdateProject,
  onOpenMaker,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const waveformCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const [analysis, setAnalysis] = useState<AudioAnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState('');
  const [isPlayingTrack, setIsPlayingTrack] = useState(false);

  // Draw real waveform + detected beat lines + pauses
  useEffect(() => {
    const canvas = waveformCanvasRef.current;
    if (!canvas || !analysis) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#0a0712';
    ctx.fillRect(0, 0, w, h);

    // Highlight pauses
    for (const pause of analysis.pauses) {
      const px = (pause.startSec / Math.max(0.1, analysis.durationSec)) * w;
      const pw = Math.max(2, ((pause.endSec - pause.startSec) / Math.max(0.1, analysis.durationSec)) * w);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.14)';
      ctx.fillRect(px, 0, pw, h);
    }

    // Draw waveform bars
    const peaks = analysis.waveformPeaks;
    const barW = w / Math.max(1, peaks.length);
    peaks.forEach((p, idx) => {
      const bh = Math.max(4, p * (h * 0.78));
      const x = idx * barW;
      const y = (h - bh) / 2;
      ctx.fillStyle = p > 0.65 ? '#F472B6' : '#8B5CF6';
      ctx.fillRect(x, y, Math.max(1.5, barW - 1.5), bh);
    });

    // Draw detected beat ticks
    ctx.fillStyle = 'rgba(253, 224, 71, 0.65)';
    for (const bt of analysis.beatTimes.slice(0, 80)) {
      const bx = (bt / Math.max(0.1, analysis.durationSec)) * w;
      ctx.fillRect(bx, 0, 1.5, 10);
      ctx.fillRect(bx, h - 10, 1.5, 10);
    }
  }, [analysis]);

  const handleUploadMusic = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setIsAnalyzing(true);
    try {
      const { audioBuffer, dataUrl } = await decodeAudioFileToBuffer(file);
      const res = analyzeMusicBuffer(audioBuffer);
      setAnalysis(res);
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
          loop: prev.music.loop !== false,
          fadeInSec: prev.music.fadeInSec ?? 0.65,
          fadeOutSec: prev.music.fadeOutSec ?? 1.2,
        },
      }));
    } catch (err) {
      setError(
        err instanceof Error
          ? `Could not decode audio: ${err.message}. Try MP3, WAV, or M4A supported by your browser.`
          : 'Could not decode uploaded audio.'
      );
    } finally {
      setIsAnalyzing(false);
      e.target.value = '';
    }
  };

  const togglePreview = () => {
    const el = previewAudioRef.current;
    if (!el || !project.music.uploadedDataUrl) return;
    if (isPlayingTrack) {
      el.pause();
      setIsPlayingTrack(false);
    } else {
      el.currentTime = project.music.trimStartSec ?? 0;
      el.volume = Math.max(0, Math.min(1, project.music.volume / 100));
      el.play().catch(() => undefined);
      setIsPlayingTrack(true);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
            <AudioWaveform className="w-5 h-5 text-violet-300" />
            <span>Music & Audio Studio</span>
          </h2>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            Browser-side waveform, tempo/beat estimate, intensity shifts & non-destructive trimming.
            Your original uploaded audio file is never modified.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenMaker}
          className="min-h-[38px] px-3.5 rounded-lg border border-violet-400/25 bg-violet-500/10 text-violet-200 text-xs font-medium cursor-pointer"
        >
          Back to Visual Maker
        </button>
      </div>

      {/* Upload & Analyze */}
      <div className="bg-[#120d1d] border border-violet-300/12 rounded-2xl p-4 space-y-3.5">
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
            className="min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-violet-600 to-pink-600 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Upload className="w-4 h-4" />
            <span>{isAnalyzing ? 'Analyzing Audio...' : 'Upload Music (MP3 / WAV / M4A)'}</span>
          </button>

          {project.music.source === 'uploaded' && project.music.uploadedDataUrl && (
            <button
              type="button"
              onClick={togglePreview}
              className="min-h-[42px] px-3.5 rounded-xl border border-violet-300/25 bg-violet-500/10 text-zinc-100 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              {isPlayingTrack ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isPlayingTrack ? 'Pause Track' : 'Preview Uploaded'}</span>
            </button>
          )}
        </div>

        <audio
          ref={previewAudioRef}
          src={project.music.uploadedDataUrl || undefined}
          onEnded={() => setIsPlayingTrack(false)}
          className="hidden"
        />

        {error && (
          <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-400/20 rounded-lg p-2.5">
            {error}
          </p>
        )}

        {/* Waveform Visualization */}
        {analysis && (
          <div className="space-y-3 pt-1">
            <canvas
              ref={waveformCanvasRef}
              width={900}
              height={120}
              className="w-full h-28 rounded-xl border border-violet-300/15 block"
            />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="rounded-lg bg-[#0c0815] border border-violet-300/10 p-2.5">
                <p className="text-zinc-400">Duration</p>
                <p className="text-white font-mono-num font-semibold mt-0.5">{analysis.durationSec}s</p>
              </div>
              <div className="rounded-lg bg-[#0c0815] border border-violet-300/10 p-2.5">
                <p className="text-zinc-400">Est. Tempo</p>
                <p className="text-amber-200 font-mono-num font-semibold mt-0.5">~{analysis.estimatedBpm} BPM</p>
              </div>
              <div className="rounded-lg bg-[#0c0815] border border-violet-300/10 p-2.5">
                <p className="text-zinc-400">Detected Beats</p>
                <p className="text-pink-200 font-mono-num font-semibold mt-0.5">{analysis.beatTimes.length}</p>
              </div>
              <div className="rounded-lg bg-[#0c0815] border border-violet-300/10 p-2.5">
                <p className="text-zinc-400">Mood Estimate</p>
                <p className="text-violet-200 font-semibold mt-0.5 truncate">{analysis.moodEstimate}</p>
              </div>
            </div>
            <p className="text-[11px] text-zinc-400">{analysis.moodNote}</p>

            {/* Suggestions */}
            {analysis.suggestions.length > 0 && (
              <div className="rounded-xl bg-[#0c0815] border border-violet-300/10 p-3 space-y-1.5">
                <p className="text-xs font-semibold text-amber-200 inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> Smart Timing & Effect Suggestions
                </p>
                {analysis.suggestions.map((sug, i) => (
                  <p key={`${sug.type}-${i}`} className="text-[11px] text-zinc-300">
                    <span className="font-mono-num text-violet-300 mr-2">{sug.timeSec.toFixed(1)}s</span>
                    {sug.label}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Independent Track Mix Controls */}
      <div className="bg-[#120d1d] border border-violet-300/12 rounded-2xl p-4 space-y-3.5">
        <h3 className="text-sm font-semibold text-white">Mix, Trim, Fade & Loop Controls</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs text-zinc-300">
          <label className="space-y-1">
            <span>Music Volume: {project.music.volume}%</span>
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
              className="w-full accent-pink-500"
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
              className="w-full accent-violet-500"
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
              className="w-full accent-violet-500"
            />
          </label>
          {project.music.source === 'uploaded' && (
            <>
              <label className="space-y-1">
                <span>Trim Start: {(project.music.trimStartSec ?? 0).toFixed(1)}s</span>
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  value={project.music.trimStartSec ?? 0}
                  onChange={(e) =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      music: { ...prev.music, trimStartSec: Math.max(0, Number(e.target.value) || 0) },
                    }))
                  }
                  className="w-full min-h-[36px] rounded-lg bg-[#0b0713] border border-violet-300/20 px-2.5 text-white font-mono-num"
                />
              </label>
              <label className="space-y-1">
                <span>Trim End (s)</span>
                <input
                  type="number"
                  min={1}
                  step={0.5}
                  value={project.music.trimEndSec ?? project.duration}
                  onChange={(e) =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      music: { ...prev.music, trimEndSec: Math.max(1, Number(e.target.value) || prev.duration) },
                    }))
                  }
                  className="w-full min-h-[36px] rounded-lg bg-[#0b0713] border border-violet-300/20 px-2.5 text-white font-mono-num"
                />
              </label>
            </>
          )}
          <div className="flex flex-wrap items-center gap-4 pt-2">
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
                className="accent-violet-500"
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
                className="accent-pink-500"
              />
              <span>Auto-Duck Under Voice</span>
            </label>
          </div>
        </div>
      </div>

      {/* Built-in Synthesized Royalty-Free Library */}
      <div className="bg-[#120d1d] border border-violet-300/12 rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-white flex items-center gap-1.5">
            <Music className="w-4 h-4 text-pink-300" /> Built-in Royalty-Free Library
          </h3>
          <button
            type="button"
            onClick={() =>
              onUpdateProject((prev) => ({
                ...prev,
                music: { ...prev.music, source: 'none', title: 'No background music' },
              }))
            }
            className="text-xs text-zinc-400 hover:text-white cursor-pointer"
          >
            Mute Music
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {ROYALTY_FREE_LIBRARY.map((track) => {
            const selected = project.music.source === 'library' && project.music.trackId === track.id;
            return (
              <button
                key={track.id}
                type="button"
                onClick={() =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    music: {
                      ...prev.music,
                      source: 'library',
                      trackId: track.id,
                      title: `${track.titleHindi} · ${track.title}`,
                      category: track.category,
                      detectedBpm: track.bpm,
                    },
                  }))
                }
                className={`text-left rounded-xl p-3 border cursor-pointer ${
                  selected
                    ? 'border-pink-400/60 bg-pink-500/12'
                    : 'border-violet-300/12 bg-[#0c0815] hover:border-violet-300/30'
                }`}
              >
                <p className="text-xs font-semibold text-white truncate">{track.titleHindi}</p>
                <p className="text-[11px] text-zinc-400 truncate mt-0.5">{track.title} · {track.bpm} BPM</p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
