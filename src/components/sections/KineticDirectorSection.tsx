import React, { useMemo, useState } from 'react';
import {
  Activity,
  Film,
  Music,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import type {
  KineticExitType,
  KineticMotionPath,
  KineticMotionType,
  LineKineticPlan,
  ParticleKind,
  ReelEmotion,
  ReelProject,
  SlideTransition,
  WordKineticPlan,
} from '../../types/reel';
import {
  EMOTION_LIST,
  EMOTION_PRESETS,
  PARTICLE_OPTIONS,
} from '../../lib/creativeDirector';
import {
  KINETIC_EXIT_OPTIONS,
  KINETIC_MOTION_OPTIONS,
  KINETIC_PATH_OPTIONS,
  buildKineticTypographyPlan,
} from '../../lib/kineticDirector';

interface KineticDirectorSectionProps {
  project: ReelProject;
  currentTime: number;
  isPlaying: boolean;
  onTimeChange: (t: number) => void;
  onPlayingChange: (playing: boolean) => void;
  onUpdateProject: (updater: (prev: ReelProject) => ReelProject) => void;
  onOpenMusic: () => void;
  onOpenVoice: () => void;
  onJumpToExport: () => void;
}

const IMPORTANCE_STYLES = {
  anchor: 'bg-amber-500/25 border-amber-400/55 text-amber-100',
  lead: 'bg-pink-500/25 border-pink-400/50 text-pink-100',
  support: 'bg-violet-500/20 border-violet-400/40 text-violet-100',
  whisper: 'bg-zinc-800/70 border-zinc-600/50 text-zinc-300',
} as const;

export const KineticDirectorSection: React.FC<KineticDirectorSectionProps> = ({
  project,
  currentTime,
  isPlaying,
  onTimeChange,
  onPlayingChange,
  onUpdateProject,
  onOpenMusic,
  onOpenVoice,
  onJumpToExport,
}) => {
  const plan = project.kineticPlan || [];
  const [selectedLineId, setSelectedLineId] = useState<string>(plan[0]?.id || '');
  const [selectedWordId, setSelectedWordId] = useState<string>(plan[0]?.words[0]?.id || '');
  const [statusNote, setStatusNote] = useState('');

  const selectedLine = useMemo(
    () => plan.find((l) => l.id === selectedLineId) || plan[0] || null,
    [plan, selectedLineId]
  );

  const selectedWord = useMemo(() => {
    if (!selectedLine) return null;
    return selectedLine.words.find((w) => w.id === selectedWordId) || selectedLine.words[0] || null;
  }, [selectedLine, selectedWordId]);

  const handleAutoDirect = () => {
    if (!project.shayariText.trim()) {
      setStatusNote('Add Shayari text in Shayari Visual Maker first before generating word-level direction.');
      return;
    }
    const generated = buildKineticTypographyPlan({
      shayariText: project.shayariText,
      durationSec: project.duration,
      overrideEmotion: project.emotion,
      audioAnalysis: project.audioAnalysis,
      speechSegments: project.voiceover.detectedSegments,
      speakingWpm: project.voiceover.speakingWpm,
    });
    onUpdateProject((prev) => ({
      ...prev,
      kineticPlan: generated,
    }));
    if (generated.length > 0) {
      setSelectedLineId(generated[0].id);
      setSelectedWordId(generated[0].words[0]?.id || '');
      onTimeChange(0);
    }
    const totalWords = generated.reduce((s, l) => s + l.words.length, 0);
    const beatCount = project.audioAnalysis?.beatTimes.length || 0;
    setStatusNote(
      `Directed ${generated.length} lines & ${totalWords} words${
        beatCount > 0 ? ` aligned with ${beatCount} detected music beats` : ''
      }${project.voiceover.detectedSegments?.length ? ' and uploaded voice timing' : ''}.`
    );
  };

  const updateLine = (lineId: string, updater: (line: LineKineticPlan) => LineKineticPlan) => {
    onUpdateProject((prev) => ({
      ...prev,
      kineticPlan: (prev.kineticPlan || []).map((l) => (l.id === lineId ? updater(l) : l)),
    }));
  };

  const updateWord = (
    lineId: string,
    wordId: string,
    updater: (word: WordKineticPlan) => WordKineticPlan
  ) => {
    updateLine(lineId, (line) => ({
      ...line,
      words: line.words.map((w) => (w.id === wordId ? updater(w) : w)),
    }));
  };

  const totalDur = Math.max(1, project.duration);
  const playheadPct = Math.max(0, Math.min(100, (currentTime / totalDur) * 100));
  const audioAnalysis = project.audioAnalysis;

  return (
    <div className="space-y-5 min-w-0">
      {/* Header */}
      <div className="pb-4 border-b border-violet-300/12 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-pink-400 shrink-0" />
            <span>Kinetic Typography AI Director</span>
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            Har shabd ka apna emotion-driven acting direction — soft reveal, flowing drift, fall,
            break, blur-focus, sway, ink wipe, still hold, aur music-synced pauses.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleAutoDirect}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-4 rounded-xl bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 text-xs font-semibold text-white cursor-pointer"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>{plan.length > 0 ? 'Re-Direct All Lines' : 'Auto-Direct Shayari'}</span>
          </button>
          {plan.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onUpdateProject((prev) => ({ ...prev, kineticPlan: undefined }));
                setStatusNote('Cleared kinetic word plan. Preview switched back to standard subtitles.');
              }}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-xl border border-rose-400/25 text-xs text-rose-300 hover:bg-rose-500/10 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* Sync Readiness Badges */}
      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        <button
          type="button"
          onClick={onOpenMusic}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border cursor-pointer ${
            audioAnalysis
              ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
              : 'bg-zinc-900 border-zinc-700 text-zinc-300 hover:border-violet-400/50'
          }`}
        >
          <Music className="w-3 h-3" />
          <span>
            {audioAnalysis
              ? `Music Synced: ~${audioAnalysis.estimatedBpm} BPM · ${audioAnalysis.beatTimes.length} beats`
              : 'Upload Song for Beat Sync'}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenVoice}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border cursor-pointer ${
            project.voiceover.detectedSegments?.length
              ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
              : 'bg-zinc-900 border-zinc-700 text-zinc-300 hover:border-pink-400/50'
          }`}
        >
          <Activity className="w-3 h-3" />
          <span>
            {project.voiceover.detectedSegments?.length
              ? `Voice Synced: ${project.voiceover.detectedSegments.length} segments · ~${project.voiceover.speakingWpm || 0} WPM`
              : 'Optional: Upload Voice for Speech Sync'}
          </span>
        </button>

        <span className="text-zinc-500">
          100% browser-side rules &amp; Web Audio analysis (no external LLM APIs).
        </span>
      </div>

      {statusNote && (
        <div className="p-3 rounded-xl bg-violet-950/45 border border-violet-400/30 text-xs text-violet-100">
          {statusNote}
        </div>
      )}

      {plan.length === 0 ? (
        <div className="p-8 rounded-2xl bg-[#120d1d] border border-violet-300/15 text-center space-y-4">
          <Sparkles className="w-9 h-9 text-pink-400 mx-auto" />
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-white">No Kinetic Performance Plan Yet</h2>
            <p className="text-xs text-zinc-400 max-w-lg mx-auto leading-relaxed">
              Click <strong>Auto-Direct Shayari</strong> to analyze every line and word of your
              Shayari, assign distinct emotional motions, breathing pauses, camera zoom/pan, and
              music-beat markers in real time.
            </p>
          </div>
          <button
            type="button"
            onClick={handleAutoDirect}
            className="min-h-[44px] inline-flex items-center gap-2 px-5 rounded-xl bg-gradient-to-r from-violet-600 to-pink-600 text-xs font-semibold text-white cursor-pointer"
          >
            <Wand2 className="w-4 h-4" />
            <span>Auto-Direct Full Shayari</span>
          </button>
        </div>
      ) : (
        <>
          {/* Real-Time Line + Word + Waveform Timeline */}
          <div className="p-4 rounded-2xl bg-[#120d1d] border border-violet-300/15 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onPlayingChange(!isPlaying)}
                  className="min-h-[36px] inline-flex items-center gap-1.5 px-3 rounded-lg bg-gradient-to-r from-violet-600 to-pink-600 text-xs font-semibold text-white cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isPlaying ? 'Pause' : 'Play'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onPlayingChange(false);
                    onTimeChange(0);
                  }}
                  aria-label="Restart timeline"
                  className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-violet-300/20 text-zinc-200 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <span className="text-xs font-mono-num text-zinc-300">
                  {currentTime.toFixed(2)}s / {totalDur}s
                </span>
              </div>
              <button
                type="button"
                onClick={onJumpToExport}
                className="min-h-[34px] inline-flex items-center gap-1.5 px-3 rounded-lg border border-violet-300/25 bg-violet-500/10 text-[11px] font-medium text-violet-100 cursor-pointer"
              >
                <Film className="w-3.5 h-3.5" />
                <span>Export Kinetic Reel</span>
              </button>
            </div>

            {/* Scrubber Track Container */}
            <div className="relative rounded-xl bg-[#090612] border border-violet-300/15 p-3 space-y-2.5 overflow-hidden">
              {/* Playhead vertical line */}
              <div
                style={{ left: `calc(12px + (100% - 24px) * ${playheadPct / 100})` }}
                className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-pink-400 z-10"
              />

              {/* Waveform & Beat Markers Lane */}
              <div className="space-y-1">
                <div className="text-[10px] text-zinc-500 flex justify-between">
                  <span>Music Waveform &amp; Beat Markers</span>
                  <span>{audioAnalysis ? `${audioAnalysis.beatTimes.length} detected beats` : 'No song analyzed yet'}</span>
                </div>
                <div className="relative h-9 rounded-lg bg-[#110c1e] flex items-end gap-[1px] px-0.5 overflow-hidden">
                  {audioAnalysis ? (
                    <>
                      {audioAnalysis.waveformPeaks.slice(0, 120).map((peak, idx) => (
                        <div
                          key={idx}
                          style={{ height: `${Math.max(12, peak * 92)}%` }}
                          className={`flex-1 rounded-t-sm ${
                            peak > 0.65 ? 'bg-pink-500/65' : 'bg-violet-500/45'
                          }`}
                        />
                      ))}
                      {audioAnalysis.beatTimes.map((bt, idx) =>
                        bt <= totalDur ? (
                          <div
                            key={`b-${idx}`}
                            style={{ left: `${(bt / totalDur) * 100}%` }}
                            className="absolute top-0 bottom-0 w-[1.5px] bg-amber-300/75"
                          />
                        ) : null
                      )}
                    </>
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[10px] text-zinc-600">
                      Upload music in Music Studio to visualize waveform &amp; sync words to beats
                    </div>
                  )}
                </div>
              </div>

              {/* Line-Level Timeline Lane */}
              <div className="space-y-1">
                <div className="text-[10px] text-zinc-500">Line Timeline (click any line to edit camera &amp; emotion)</div>
                <div className="relative h-9 rounded-lg bg-[#110c1e] overflow-hidden">
                  {plan.map((line) => {
                    const leftPct = (line.startTime / totalDur) * 100;
                    const widthPct = Math.max(4, ((line.endTime - line.startTime) / totalDur) * 100);
                    const active = selectedLine?.id === line.id;
                    const em = EMOTION_PRESETS[line.emotion];
                    return (
                      <button
                        key={line.id}
                        type="button"
                        onClick={() => {
                          setSelectedLineId(line.id);
                          setSelectedWordId(line.words[0]?.id || '');
                          onTimeChange(Math.min(totalDur, line.startTime + line.visualSilenceBefore + 0.1));
                        }}
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                        title={line.text}
                        className={`absolute top-1 bottom-1 px-2 rounded-md border text-[10px] font-medium truncate text-left cursor-pointer transition-colors ${
                          active
                            ? 'bg-violet-600/45 border-pink-400 text-white'
                            : 'bg-[#1a132c] border-violet-300/20 text-zinc-300 hover:border-violet-300/50'
                        }`}
                      >
                        {em.emoji} L{line.lineIndex + 1}: {line.text}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Word-Level Timeline Lane for Selected Line */}
              {selectedLine && (
                <div className="space-y-1">
                  <div className="text-[10px] text-zinc-500 flex justify-between">
                    <span>Word Timeline — Line {selectedLine.lineIndex + 1}</span>
                    <span>Amber: Anchor · Pink: Lead · Violet: Support · Gray: Whisper/Still</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {selectedLine.words.map((wp) => {
                      const active = selectedWord?.id === wp.id;
                      return (
                        <button
                          key={wp.id}
                          type="button"
                          onClick={() => {
                            setSelectedWordId(wp.id);
                            onTimeChange(Math.min(totalDur, wp.startTime + 0.08));
                          }}
                          className={`px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer transition-transform ${
                            IMPORTANCE_STYLES[wp.importance]
                          } ${active ? 'ring-2 ring-white scale-[1.03]' : ''}`}
                        >
                          <div className="font-semibold leading-tight">{wp.word}</div>
                          <div className="text-[9px] opacity-80 font-mono-num">
                            {wp.startTime.toFixed(2)}s · {wp.motionType}
                            {wp.beatSynced ? ' ♪' : ''}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <input
                type="range"
                min={0}
                max={totalDur}
                step={0.05}
                value={Math.min(totalDur, currentTime)}
                onChange={(e) => onTimeChange(Number(e.target.value))}
                aria-label="Scrub kinetic timeline"
                className="w-full accent-pink-500 cursor-pointer"
              />
            </div>
          </div>

          {/* Editors Grid: Selected Line + Selected Word */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Line Direction Inspector */}
            {selectedLine && (
              <div className="p-4 rounded-2xl bg-[#120d1d] border border-violet-300/15 space-y-3.5 text-xs">
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    Line {selectedLine.lineIndex + 1} Direction
                  </h2>
                  <p className="text-zinc-300 mt-1 text-sm leading-relaxed">{selectedLine.text}</p>
                  <p className="text-[11px] text-violet-300/90 mt-1">{selectedLine.reason}</p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="text-zinc-400">Emotion</span>
                    <select
                      value={selectedLine.emotion}
                      onChange={(e) => {
                        const em = e.target.value as ReelEmotion;
                        const p = EMOTION_PRESETS[em];
                        updateLine(selectedLine.id, (l) => ({
                          ...l,
                          emotion: em,
                          lightingColor: p.lightingColor,
                          particleType: p.particleType,
                        }));
                      }}
                      className="w-full min-h-[36px] px-2 rounded-lg bg-[#0a0712] border border-violet-300/20 text-zinc-100"
                    >
                      {EMOTION_LIST.map((em) => (
                        <option key={em.id} value={em.id}>
                          {em.emoji} {em.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-zinc-400">Particle Effect</span>
                    <select
                      value={selectedLine.particleType}
                      onChange={(e) =>
                        updateLine(selectedLine.id, (l) => ({
                          ...l,
                          particleType: e.target.value as ParticleKind,
                        }))
                      }
                      className="w-full min-h-[36px] px-2 rounded-lg bg-[#0a0712] border border-violet-300/20 text-zinc-100"
                    >
                      {PARTICLE_OPTIONS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-zinc-400">Scene Transition</span>
                    <select
                      value={selectedLine.sceneTransition}
                      onChange={(e) =>
                        updateLine(selectedLine.id, (l) => ({
                          ...l,
                          sceneTransition: e.target.value as SlideTransition,
                        }))
                      }
                      className="w-full min-h-[36px] px-2 rounded-lg bg-[#0a0712] border border-violet-300/20 text-zinc-100"
                    >
                      <option value="crossfade">crossfade</option>
                      <option value="zoom-dissolve">zoom-dissolve</option>
                      <option value="slide-up">slide-up</option>
                      <option value="soft-flash">soft-flash</option>
                    </select>
                  </label>

                  <label className="space-y-1">
                    <div className="flex justify-between text-zinc-400">
                      <span>Effect Intensity</span>
                      <span className="font-mono-num">{selectedLine.effectIntensity}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={selectedLine.effectIntensity}
                      onChange={(e) =>
                        updateLine(selectedLine.id, (l) => ({
                          ...l,
                          effectIntensity: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-pink-500 mt-1.5"
                    />
                  </label>

                  <label className="space-y-1">
                    <div className="flex justify-between text-zinc-400">
                      <span>Camera Zoom Start</span>
                      <span className="font-mono-num">{selectedLine.cameraZoomFrom.toFixed(2)}×</span>
                    </div>
                    <input
                      type="range"
                      min={0.95}
                      max={1.25}
                      step={0.01}
                      value={selectedLine.cameraZoomFrom}
                      onChange={(e) =>
                        updateLine(selectedLine.id, (l) => ({
                          ...l,
                          cameraZoomFrom: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-violet-500"
                    />
                  </label>

                  <label className="space-y-1">
                    <div className="flex justify-between text-zinc-400">
                      <span>Camera Zoom End</span>
                      <span className="font-mono-num">{selectedLine.cameraZoomTo.toFixed(2)}×</span>
                    </div>
                    <input
                      type="range"
                      min={0.95}
                      max={1.3}
                      step={0.01}
                      value={selectedLine.cameraZoomTo}
                      onChange={(e) =>
                        updateLine(selectedLine.id, (l) => ({
                          ...l,
                          cameraZoomTo: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-violet-500"
                    />
                  </label>

                  <label className="space-y-1">
                    <div className="flex justify-between text-zinc-400">
                      <span>Silence Before</span>
                      <span className="font-mono-num">{selectedLine.visualSilenceBefore.toFixed(2)}s</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1.2}
                      step={0.05}
                      value={selectedLine.visualSilenceBefore}
                      onChange={(e) =>
                        updateLine(selectedLine.id, (l) => ({
                          ...l,
                          visualSilenceBefore: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-amber-400"
                    />
                  </label>

                  <label className="space-y-1">
                    <div className="flex justify-between text-zinc-400">
                      <span>Silence After</span>
                      <span className="font-mono-num">{selectedLine.visualSilenceAfter.toFixed(2)}s</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1.2}
                      step={0.05}
                      value={selectedLine.visualSilenceAfter}
                      onChange={(e) =>
                        updateLine(selectedLine.id, (l) => ({
                          ...l,
                          visualSilenceAfter: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-amber-400"
                    />
                  </label>
                </div>
              </div>
            )}

            {/* Word-Level Acting Editor */}
            {selectedLine && selectedWord && (
              <div className="p-4 rounded-2xl bg-[#120d1d] border border-violet-300/15 space-y-3.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-white">
                      Word Acting: <span className="text-amber-300">&ldquo;{selectedWord.word}&rdquo;</span>
                    </h2>
                    <p className="text-[11px] text-zinc-400 mt-0.5">{selectedWord.roleReason}</p>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] border capitalize ${IMPORTANCE_STYLES[selectedWord.importance]}`}>
                    {selectedWord.importance}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="text-zinc-400">Entry Animation</span>
                    <select
                      value={selectedWord.motionType}
                      onChange={(e) =>
                        updateWord(selectedLine.id, selectedWord.id, (w) => ({
                          ...w,
                          motionType: e.target.value as KineticMotionType,
                          stillHold: e.target.value === 'still',
                        }))
                      }
                      className="w-full min-h-[36px] px-2 rounded-lg bg-[#0a0712] border border-violet-300/20 text-zinc-100"
                    >
                      {KINETIC_MOTION_OPTIONS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-zinc-400">Exit Movement</span>
                    <select
                      value={selectedWord.exitType}
                      onChange={(e) =>
                        updateWord(selectedLine.id, selectedWord.id, (w) => ({
                          ...w,
                          exitType: e.target.value as KineticExitType,
                        }))
                      }
                      className="w-full min-h-[36px] px-2 rounded-lg bg-[#0a0712] border border-violet-300/20 text-zinc-100"
                    >
                      {KINETIC_EXIT_OPTIONS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-zinc-400">Motion Path</span>
                    <select
                      value={selectedWord.motionPath}
                      onChange={(e) =>
                        updateWord(selectedLine.id, selectedWord.id, (w) => ({
                          ...w,
                          motionPath: e.target.value as KineticMotionPath,
                        }))
                      }
                      className="w-full min-h-[36px] px-2 rounded-lg bg-[#0a0712] border border-violet-300/20 text-zinc-100"
                    >
                      {KINETIC_PATH_OPTIONS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1">
                    <div className="flex justify-between text-zinc-400">
                      <span>Duration</span>
                      <span className="font-mono-num">{selectedWord.animDuration.toFixed(2)}s</span>
                    </div>
                    <input
                      type="range"
                      min={0.18}
                      max={1.8}
                      step={0.04}
                      value={selectedWord.animDuration}
                      onChange={(e) =>
                        updateWord(selectedLine.id, selectedWord.id, (w) => ({
                          ...w,
                          animDuration: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-pink-500 mt-1.5"
                    />
                  </label>

                  <label className="space-y-1">
                    <div className="flex justify-between text-zinc-400">
                      <span>Start Time</span>
                      <span className="font-mono-num">{selectedWord.startTime.toFixed(2)}s</span>
                    </div>
                    <input
                      type="range"
                      min={selectedLine.startTime}
                      max={Math.max(selectedLine.startTime, selectedLine.endTime - 0.3)}
                      step={0.05}
                      value={selectedWord.startTime}
                      onChange={(e) =>
                        updateWord(selectedLine.id, selectedWord.id, (w) => ({
                          ...w,
                          startTime: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-violet-500"
                    />
                  </label>

                  <label className="space-y-1">
                    <div className="flex justify-between text-zinc-400">
                      <span>Delay</span>
                      <span className="font-mono-num">{selectedWord.delay.toFixed(2)}s</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1.5}
                      step={0.05}
                      value={selectedWord.delay}
                      onChange={(e) =>
                        updateWord(selectedLine.id, selectedWord.id, (w) => ({
                          ...w,
                          delay: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-violet-500"
                    />
                  </label>

                  <label className="space-y-1">
                    <div className="flex justify-between text-zinc-400">
                      <span>Offset X / Position</span>
                      <span className="font-mono-num">{selectedWord.offsetX}px</span>
                    </div>
                    <input
                      type="range"
                      min={-120}
                      max={120}
                      step={2}
                      value={selectedWord.offsetX}
                      onChange={(e) =>
                        updateWord(selectedLine.id, selectedWord.id, (w) => ({
                          ...w,
                          offsetX: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-sky-400"
                    />
                  </label>

                  <label className="space-y-1">
                    <div className="flex justify-between text-zinc-400">
                      <span>Offset Y / Position</span>
                      <span className="font-mono-num">{selectedWord.offsetY}px</span>
                    </div>
                    <input
                      type="range"
                      min={-120}
                      max={120}
                      step={2}
                      value={selectedWord.offsetY}
                      onChange={(e) =>
                        updateWord(selectedLine.id, selectedWord.id, (w) => ({
                          ...w,
                          offsetY: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-sky-400"
                    />
                  </label>

                  <label className="space-y-1">
                    <div className="flex justify-between text-zinc-400">
                      <span>Rotation</span>
                      <span className="font-mono-num">{selectedWord.rotationDeg}°</span>
                    </div>
                    <input
                      type="range"
                      min={-25}
                      max={25}
                      step={1}
                      value={selectedWord.rotationDeg}
                      onChange={(e) =>
                        updateWord(selectedLine.id, selectedWord.id, (w) => ({
                          ...w,
                          rotationDeg: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-amber-400"
                    />
                  </label>

                  <label className="space-y-1">
                    <div className="flex justify-between text-zinc-400">
                      <span>Blur In</span>
                      <span className="font-mono-num">{selectedWord.blurFromPx}px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={16}
                      step={1}
                      value={selectedWord.blurFromPx}
                      onChange={(e) =>
                        updateWord(selectedLine.id, selectedWord.id, (w) => ({
                          ...w,
                          blurFromPx: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-amber-400"
                    />
                  </label>

                  <label className="space-y-1">
                    <div className="flex justify-between text-zinc-400">
                      <span>Scale Start → End</span>
                      <span className="font-mono-num">
                        {selectedWord.scaleFrom.toFixed(2)}→{selectedWord.scaleTo.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex gap-1.5">
                      <input
                        type="range"
                        min={0.5}
                        max={1.6}
                        step={0.05}
                        value={selectedWord.scaleFrom}
                        onChange={(e) =>
                          updateWord(selectedLine.id, selectedWord.id, (w) => ({
                            ...w,
                            scaleFrom: Number(e.target.value),
                          }))
                        }
                        className="w-1/2 accent-violet-500"
                      />
                      <input
                        type="range"
                        min={0.7}
                        max={1.5}
                        step={0.05}
                        value={selectedWord.scaleTo}
                        onChange={(e) =>
                          updateWord(selectedLine.id, selectedWord.id, (w) => ({
                            ...w,
                            scaleTo: Number(e.target.value),
                          }))
                        }
                        className="w-1/2 accent-pink-500"
                      />
                    </div>
                  </label>

                  <label className="space-y-1">
                    <div className="flex justify-between text-zinc-400">
                      <span>Depth Z / Opacity</span>
                      <span className="font-mono-num">
                        {selectedWord.depthZ.toFixed(1)} · {Math.round(selectedWord.opacityPeak * 100)}%
                      </span>
                    </div>
                    <div className="flex gap-1.5">
                      <input
                        type="range"
                        min={-1}
                        max={1}
                        step={0.1}
                        value={selectedWord.depthZ}
                        onChange={(e) =>
                          updateWord(selectedLine.id, selectedWord.id, (w) => ({
                            ...w,
                            depthZ: Number(e.target.value),
                          }))
                        }
                        className="w-1/2 accent-emerald-400"
                      />
                      <input
                        type="range"
                        min={0.3}
                        max={1}
                        step={0.05}
                        value={selectedWord.opacityPeak}
                        onChange={(e) =>
                          updateWord(selectedLine.id, selectedWord.id, (w) => ({
                            ...w,
                            opacityPeak: Number(e.target.value),
                          }))
                        }
                        className="w-1/2 accent-emerald-400"
                      />
                    </div>
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <label className="inline-flex items-center gap-2 text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedWord.stillHold}
                      onChange={(e) =>
                        updateWord(selectedLine.id, selectedWord.id, (w) => ({
                          ...w,
                          stillHold: e.target.checked,
                          motionType: e.target.checked ? 'still' : w.motionType,
                        }))
                      }
                      className="accent-violet-500"
                    />
                    <span>Hold Word Still</span>
                  </label>

                  <label className="inline-flex items-center gap-2 text-zinc-300">
                    <span>Word Color</span>
                    <input
                      type="color"
                      value={selectedWord.colorOverride || project.subtitleStyle.textColor || '#FFFFFF'}
                      onChange={(e) =>
                        updateWord(selectedLine.id, selectedWord.id, (w) => ({
                          ...w,
                          colorOverride: e.target.value,
                        }))
                      }
                      className="w-8 h-7 rounded border border-violet-300/20 bg-transparent cursor-pointer"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      <div className="p-3.5 rounded-xl bg-[#120d1d] border border-violet-300/10 text-[11px] text-zinc-400 leading-relaxed">
        <strong className="text-zinc-200">Local Engine Note:</strong> Emotion understanding, word
        importance ranking, visual silence, and beat/pause sync run deterministically inside your
        browser via Web Audio API and Canvas 2D — zero Gemini, GPT, or external AI APIs. For deep
        poetic nuances or complex mixed music tracks, you can fine-tune any individual word above.
      </div>
    </div>
  );
};
