import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Mic,
  MicOff,
  Pause,
  Play,
  Save,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  Wand2,
} from 'lucide-react';
import type {
  ReelProject,
  SavedAudioItem,
  VoiceAnalysisResult,
} from '../../types/reel';
import { analyzeVoiceBuffer, decodeAudioFileToBuffer } from '../../lib/audioAnalyzer';
import {
  buildRuleBasedScenePlan,
  scenePlanToSubtitleCues,
  splitShayariLines,
} from '../../lib/creativeDirector';
import { buildKineticTypographyPlan } from '../../lib/kineticDirector';

interface VoiceUploadStudioSectionProps {
  project: ReelProject;
  onUpdateProject: (updater: (prev: ReelProject) => ReelProject) => void;
  onSaveAudioItem: (item: SavedAudioItem) => Promise<void>;
  onAutoSyncAll: () => Promise<void> | void;
  onOpenMaker: () => void;
  onOpenMusic: () => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

const TONE_LABELS_MAP: Record<string, string> = {
  'soft-calm': 'Soft & Calm',
  'emotional-warm': 'Emotional Warm',
  'intense-passionate': 'Intense & Passionate',
  reflective: 'Reflective & Poetic',
};

export const VoiceUploadStudioSection: React.FC<VoiceUploadStudioSectionProps> = ({
  project,
  onUpdateProject,
  onSaveAudioItem,
  onAutoSyncAll,
  onOpenMaker,
  onOpenMusic,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const waveformCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const timerRef = useRef<number | null>(null);

  const [analysis, setAnalysis] = useState<VoiceAnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isAutoSyncing, setIsAutoSyncing] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isListeningSpeech, setIsListeningSpeech] = useState(false);
  const [speechLang, setSpeechLang] = useState<'hi-IN' | 'en-IN'>('hi-IN');
  const [transcript, setTranscript] = useState(project.voiceover.transcript || project.shayariText);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const speechApiSupported = Boolean(getSpeechRecognitionCtor());
  const micSupported =
    typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  // Draw waveform with detected speech segments & pauses
  useEffect(() => {
    const canvas = waveformCanvasRef.current;
    if (!canvas || !analysis) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#0c0c0f';
    ctx.fillRect(0, 0, w, h);

    for (const p of analysis.pauses) {
      const x = (p.startSec / Math.max(0.1, analysis.durationSec)) * w;
      const pw = Math.max(2, ((p.endSec - p.startSec) / Math.max(0.1, analysis.durationSec)) * w);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.14)';
      ctx.fillRect(x, 0, pw, h);
    }

    for (const seg of analysis.speechSegments) {
      const x = (seg.startSec / Math.max(0.1, analysis.durationSec)) * w;
      const sw = Math.max(2, ((seg.endSec - seg.startSec) / Math.max(0.1, analysis.durationSec)) * w);
      ctx.fillStyle = 'rgba(16, 185, 129, 0.18)';
      ctx.fillRect(x, 0, sw, h);
    }

    const peaks = analysis.waveformPeaks;
    const barW = w / Math.max(1, peaks.length);
    peaks.forEach((peak, idx) => {
      const bh = Math.max(4, peak * (h * 0.78));
      const x = idx * barW;
      const y = (h - bh) / 2;
      ctx.fillStyle = peak > 0.65 ? '#FBBF24' : '#D97706';
      ctx.fillRect(x, y, Math.max(1.5, barW - 1.5), bh);
    });
  }, [analysis]);

  const analyzeAndAttachVoiceFile = async (file: File, source: 'uploaded' | 'recorded') => {
    setError('');
    setNotice('');
    setIsAnalyzing(true);
    try {
      const { audioBuffer, dataUrl } = await decodeAudioFileToBuffer(file);
      const wordCount = (transcript || project.shayariText)
        .trim()
        .split(/\s+/)
        .filter(Boolean).length;
      const result = analyzeVoiceBuffer(audioBuffer, wordCount);
      setAnalysis(result);

      onUpdateProject((prev) => ({
        ...prev,
        voiceover: {
          ...prev.voiceover,
          source,
          label: file.name || (source === 'recorded' ? 'Recorded Shayari Voice' : 'Uploaded Voice'),
          audioDataUrl: dataUrl,
          durationSec: result.durationSec,
          startOffsetSec: prev.voiceover.startOffsetSec ?? 0,
          speed: 1,
          volume: Math.max(105, prev.voiceover.volume || 105),
          detectedSegments: result.speechSegments,
          speakingWpm: result.estimatedWpm,
          overallToneLabel: result.overallToneLabel,
          transcript: transcript || prev.voiceover.transcript,
        },
        music: {
          ...prev.music,
          autoDuckWhenVoicePlays: true,
        },
      }));

      setNotice(
        `Analyzed ${result.durationSec.toFixed(1)}s voice (${result.overallToneLabel || 'Expressive'}): ${result.speechSegments.length} phrases, ~${result.estimatedWpm} WPM.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message} (Note: Some browsers have limited M4A/WMA decoding; WAV or MP3 works best.)`
          : 'Could not decode this audio file in your browser.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await analyzeAndAttachVoiceFile(file, 'uploaded');
  };

  const handleStartRecording = async () => {
    setError('');
    setNotice('');
    if (!micSupported) {
      setError('Microphone recording is not available in this browser or context.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      chunksRef.current = [];
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
        setIsRecording(false);
        const blob = new Blob(chunksRef.current, { type: mimeType || 'audio/webm' });
        if (blob.size < 256) {
          setError('Recording was empty. Please speak clearly and try again.');
          return;
        }
        const file = new File(
          [blob],
          `reelsuno-mic-${new Date().toISOString().slice(11, 19).replace(/:/g, '')}.webm`,
          { type: blob.type }
        );
        await analyzeAndAttachVoiceFile(file, 'recorded');
      };

      recorderRef.current = recorder;
      recorder.start();
      setRecordSeconds(0);
      setIsRecording(true);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch (err) {
      setError(
        err instanceof Error
          ? `Microphone permission error: ${err.message}`
          : 'Could not start microphone recording.'
      );
    }
  };

  const handleStopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  const handleToggleSpeechRecognition = () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setError(
        'Browser SpeechRecognition is not supported here (works best in Chrome / Edge). You can type or paste your script manually below.'
      );
      return;
    }

    if (isListeningSpeech && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListeningSpeech(false);
      return;
    }

    setError('');
    try {
      const rec = new Ctor();
      rec.lang = speechLang;
      rec.continuous = true;
      rec.interimResults = true;
      let finalText = transcript ? `${transcript.trim()}\n` : '';

      rec.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const phrase = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalText += `${phrase.trim()}\n`;
          } else {
            interim += phrase;
          }
        }
        setTranscript(`${finalText}${interim}`.trim());
      };

      rec.onerror = (ev) => {
        setError(`Speech recognition stopped (${ev.error || 'unknown'}). You can edit the text manually.`);
        setIsListeningSpeech(false);
      };

      rec.onend = () => {
        setIsListeningSpeech(false);
      };

      recognitionRef.current = rec;
      rec.start();
      setIsListeningSpeech(true);
    } catch {
      setError('Could not start browser speech recognition.');
      setIsListeningSpeech(false);
    }
  };

  const handleSyncLinesToVoice = () => {
    const activeText = project.shayariText.trim() || transcript.trim();
    if (!activeText) {
      setError('Add Shayari lines first (or enter a transcript) before syncing timing.');
      return;
    }

    const segments = analysis?.speechSegments || project.voiceover.detectedSegments || [];
    const offset = Math.max(0, project.voiceover.startOffsetSec || 0);
    const shiftedSegments = segments.map((s) => ({
      ...s,
      startSec: Number((s.startSec + offset).toFixed(2)),
      endSec: Number((s.endSec + offset).toFixed(2)),
    }));

    const scenes = buildRuleBasedScenePlan({
      shayariText: activeText,
      durationSec: project.duration,
      overrideEmotion: project.emotion,
      useAutoPerLine: true,
      speechSegments: shiftedSegments.length > 0 ? shiftedSegments : undefined,
    });
    const cues = scenePlanToSubtitleCues(
      scenes,
      project.duration,
      '',
      shiftedSegments.length > 0 ? shiftedSegments : undefined
    );
    const kineticPlan = buildKineticTypographyPlan({
      shayariText: activeText,
      durationSec: project.duration,
      overrideEmotion: project.emotion,
      audioAnalysis: project.audioAnalysis,
      speechSegments: segments.length > 0 ? segments : undefined,
      speakingWpm: project.voiceover.speakingWpm,
      voiceStartOffsetSec: offset,
    });

    onUpdateProject((prev) => ({
      ...prev,
      shayariText: activeText,
      scenePlan: scenes,
      kineticPlan,
      subtitles: cues,
      voiceover: {
        ...prev.voiceover,
        transcript: transcript.trim(),
      },
    }));

    setNotice(
      shiftedSegments.length >= splitShayariLines(activeText).length
        ? `Aligned ${cues.length} Shayari lines strictly after spoken voice onset!`
        : `Generated ${cues.length} paced lines across ${project.duration}s (adjust any line manually below).`
    );
  };

  const handleManualCueTimingChange = (
    idx: number,
    field: 'startTime' | 'endTime',
    rawVal: number
  ) => {
    const segments = analysis?.speechSegments || project.voiceover.detectedSegments || [];
    const offset = Math.max(0, project.voiceover.startOffsetSec || 0);
    const segMinStart = segments[idx] ? Number((segments[idx].startSec + offset).toFixed(2)) : 0;

    onUpdateProject((prev) => {
      const nextSubtitles = prev.subtitles.map((cue, cIdx) => {
        if (cIdx !== idx) return cue;
        let nextStart = cue.startTime;
        let nextEnd = cue.endTime;
        if (field === 'startTime') {
          // Enforce text never starts before spoken phrase onset
          nextStart = Math.max(segMinStart, Math.min(prev.duration - 0.5, rawVal));
          if (nextEnd < nextStart + 0.5) nextEnd = Math.min(prev.duration, nextStart + 0.8);
        } else {
          nextEnd = Math.max(nextStart + 0.5, Math.min(prev.duration, rawVal));
        }
        return {
          ...cue,
          startTime: Number(nextStart.toFixed(2)),
          endTime: Number(nextEnd.toFixed(2)),
        };
      });

      const nextKinetic = prev.kineticPlan?.map((kl, kIdx) => {
        if (kIdx !== idx || !nextSubtitles[idx]) return kl;
        const targetStart = nextSubtitles[idx].startTime;
        const targetEnd = nextSubtitles[idx].endTime;
        const delta = targetStart - kl.startTime;
        return {
          ...kl,
          startTime: targetStart,
          endTime: targetEnd,
          words: kl.words.map((w) => ({
            ...w,
            startTime: Number(Math.max(targetStart, w.startTime + delta).toFixed(2)),
            endTime: Number(Math.min(targetEnd, Math.max(targetStart + 0.25, w.endTime + delta)).toFixed(2)),
          })),
        };
      });

      return {
        ...prev,
        subtitles: nextSubtitles,
        kineticPlan: nextKinetic,
      };
    });
  };

  const handleSaveToMyAudio = async () => {
    if (!project.voiceover.audioDataUrl) return;
    setError('');
    try {
      const item: SavedAudioItem = {
        id: crypto.randomUUID(),
        title: project.voiceover.label || project.title || 'My Shayari Voice',
        shayariText: transcript || project.shayariText,
        voiceLabel: project.voiceover.source === 'recorded' ? 'Mic Recording' : 'Uploaded Voice',
        speed: project.voiceover.speed || 1,
        durationSec: project.voiceover.durationSec || 0,
        mimeType: 'audio/wav',
        audioDataUrl: project.voiceover.audioDataUrl,
        createdAt: new Date().toISOString(),
        projectId: project.id,
      };
      await onSaveAudioItem(item);
      setNotice('Saved this voice recording to My Audio library.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save audio clip.');
    }
  };

  const handleTogglePlay = async () => {
    const el = audioPlayerRef.current;
    if (!el || !project.voiceover.audioDataUrl) return;
    if (isPlaying) {
      el.pause();
      setIsPlaying(false);
    } else {
      el.playbackRate = project.voiceover.speed || 1;
      try {
        await el.play();
        setIsPlaying(true);
      } catch {
        setError('Could not play this audio in your browser.');
      }
    }
  };

  const handleRemoveVoice = () => {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      setIsPlaying(false);
    }
    setAnalysis(null);
    onUpdateProject((prev) => ({
      ...prev,
      voiceover: {
        source: 'none',
        label: '',
        audioDataUrl: '',
        durationSec: 0,
        startOffsetSec: 0,
        speed: 1,
        volume: 100,
      },
    }));
    setNotice('Removed voiceover from this reel.');
  };

  const hasVoice = Boolean(project.voiceover.audioDataUrl);
  const activeSegments = analysis?.speechSegments || project.voiceover.detectedSegments || [];
  const voiceOffset = Math.max(0, project.voiceover.startOffsetSec || 0);

  return (
    <div className="space-y-5 min-w-0">
      <div className="pb-4 border-b border-white/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">
            Voice Upload &amp; Timing Studio{' '}
            <span className="text-zinc-500 text-base font-normal">· अपनी आवाज़ स्टूडियो</span>
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            Upload your real voice or record via mic. Local Web Audio analysis detects pauses,
            pitch, speech tone &amp; ensures Shayari text never starts before speech. No fake TTS
            or voice cloning.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isAutoSyncing}
            onClick={async () => {
              setIsAutoSyncing(true);
              try {
                await onAutoSyncAll();
                setNotice('Combined AI Director synced Voice + Music + Shayari timing!');
              } finally {
                setIsAutoSyncing(false);
              }
            }}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-zinc-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>{isAutoSyncing ? 'Syncing...' : 'Auto Sync All'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenMusic}
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-white/12 bg-[#18181d] hover:border-amber-400/40 text-xs text-zinc-200 cursor-pointer"
          >
            Music Studio
          </button>
          <button
            type="button"
            onClick={onOpenMaker}
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-amber-400/35 bg-amber-500/10 hover:bg-amber-500/20 text-xs text-amber-200 cursor-pointer"
          >
            Shayari Maker
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-950/40 border border-rose-500/35 text-xs text-rose-200 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-950/35 border border-emerald-500/35 text-xs text-emerald-200 flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>{notice}</span>
        </div>
      )}

      {/* Upload or Live Mic Recording */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="p-5 rounded-2xl bg-[#141418] border border-white/10 flex flex-col gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Upload className="w-4 h-4 text-amber-400" />
            <span>Upload Voice Recording</span>
          </div>
          <p className="text-xs text-zinc-400">
            Supports WAV, MP3, WebM, OGG, and M4A files. Processed locally in your browser.
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            type="button"
            disabled={isAnalyzing}
            onClick={() => fileInputRef.current?.click()}
            className="mt-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-xs font-bold text-zinc-950 cursor-pointer disabled:opacity-50"
          >
            <Upload className="w-4 h-4" />
            <span>{isAnalyzing ? 'Analyzing Waveform...' : 'Choose Voice Audio File'}</span>
          </button>
        </div>

        <div className="p-5 rounded-2xl bg-[#141418] border border-white/10 flex flex-col gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Mic className="w-4 h-4 text-orange-400" />
            <span>Record Using Microphone</span>
          </div>
          <p className="text-xs text-zinc-400">
            {micSupported
              ? 'Read your Shayari straight into your mic. Stop anytime to detect pauses & voice tone.'
              : 'Microphone recording is unavailable in this browser.'}
          </p>
          {!isRecording ? (
            <button
              type="button"
              disabled={!micSupported || isAnalyzing}
              onClick={handleStartRecording}
              className="mt-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-amber-400/35 bg-amber-500/12 hover:bg-amber-500/20 text-xs font-semibold text-amber-200 cursor-pointer disabled:opacity-50"
            >
              <Mic className="w-4 h-4" />
              <span>Start Recording</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleStopRecording}
              className="mt-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
            >
              <MicOff className="w-4 h-4" />
              <span className="font-mono-num">Stop Recording ({recordSeconds}s)</span>
            </button>
          )}
        </div>
      </div>

      {/* Active Voice Track + Pitch/Tone + Waveform */}
      {hasVoice && (
        <div className="p-4 sm:p-5 rounded-2xl bg-[#141418] border border-white/10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-white truncate">
                {project.voiceover.label || 'Attached Voice Track'}
              </div>
              <div className="text-[11px] text-zinc-400 font-mono-num mt-0.5">
                {project.voiceover.durationSec.toFixed(1)}s
                {analysis
                  ? ` · ${analysis.speechSegments.length} phrases · ~${analysis.estimatedWpm} WPM`
                  : ''}
                {analysis?.pitchMeanHz ? ` · ~${analysis.pitchMeanHz} Hz pitch` : ''}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTogglePlay}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-xs font-bold text-zinc-950 cursor-pointer"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isPlaying ? 'Pause' : 'Play'}</span>
              </button>
              <button
                type="button"
                onClick={handleSaveToMyAudio}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/12 bg-[#0c0c0f] hover:border-amber-400/40 text-xs text-zinc-200 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save</span>
              </button>
              <button
                type="button"
                onClick={handleRemoveVoice}
                aria-label="Remove voiceover"
                className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-rose-400/25 text-rose-300 hover:bg-rose-500/15 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <audio
            ref={audioPlayerRef}
            src={project.voiceover.audioDataUrl}
            onEnded={() => setIsPlaying(false)}
            className="hidden"
          />

          {/* Voice Emotion & Tone Detection Summary */}
          {(analysis || project.voiceover.overallToneLabel) && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="rounded-lg bg-[#0c0c0f] border border-white/10 p-2.5">
                <p className="text-zinc-400">Detected Voice Tone</p>
                <p className="text-amber-300 font-semibold mt-0.5 truncate">
                  {analysis?.overallToneLabel || project.voiceover.overallToneLabel}
                </p>
              </div>
              <div className="rounded-lg bg-[#0c0c0f] border border-white/10 p-2.5">
                <p className="text-zinc-400">Speaking Pace</p>
                <p className="text-white font-mono-num font-semibold mt-0.5">
                  ~{analysis?.estimatedWpm || project.voiceover.speakingWpm || 0} WPM
                </p>
              </div>
              <div className="rounded-lg bg-[#0c0c0f] border border-white/10 p-2.5">
                <p className="text-zinc-400">Mean Pitch</p>
                <p className="text-orange-300 font-mono-num font-semibold mt-0.5">
                  {analysis?.pitchMeanHz ? `${analysis.pitchMeanHz} Hz` : 'Estimated locally'}
                </p>
              </div>
              <div className="rounded-lg bg-[#0c0c0f] border border-white/10 p-2.5">
                <p className="text-zinc-400">Dynamic Range</p>
                <p className="text-emerald-300 font-mono-num font-semibold mt-0.5">
                  {analysis?.dynamicRange !== undefined ? `${Math.round(analysis.dynamicRange * 100)}%` : 'Balanced'}
                </p>
              </div>
            </div>
          )}

          {analysis && (
            <div className="space-y-2">
              <canvas
                ref={waveformCanvasRef}
                width={720}
                height={110}
                className="w-full h-[92px] rounded-xl border border-white/10 block"
              />
              <div className="flex flex-wrap items-center gap-4 text-[11px] text-zinc-400">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500/45 inline-block" />
                  Detected Speech ({analysis.speechDurationSec.toFixed(1)}s)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-amber-400/45 inline-block" />
                  Pauses ({Math.round(analysis.silenceRatio * 100)}% silence)
                </span>
              </div>

              {analysis.speechSegments.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {analysis.speechSegments.map((seg, i) => (
                    <span
                      key={i}
                      className="px-2 py-1 rounded-md bg-[#0c0c0f] border border-white/10 text-[10px] text-zinc-300 font-mono-num"
                    >
                      P{i + 1}: {seg.startSec.toFixed(1)}s–{seg.endSec.toFixed(1)}s ·{' '}
                      <span className="text-amber-300 font-sans">
                        {TONE_LABELS_MAP[seg.toneLabel || 'reflective'] || seg.toneLabel}
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Voice & Music Mixing Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-white/10">
            <label className="space-y-1.5 text-xs">
              <div className="flex justify-between text-zinc-300">
                <span className="inline-flex items-center gap-1">
                  <Volume2 className="w-3.5 h-3.5 text-amber-400" /> Voice Volume
                </span>
                <span className="font-mono-num">{project.voiceover.volume}%</span>
              </div>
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
                className="w-full accent-amber-500"
              />
            </label>

            <label className="space-y-1.5 text-xs">
              <div className="flex justify-between text-zinc-300">
                <span>Playback Speed</span>
                <span className="font-mono-num">{(project.voiceover.speed || 1).toFixed(2)}×</span>
              </div>
              <input
                type="range"
                min={0.75}
                max={1.35}
                step={0.05}
                value={project.voiceover.speed || 1}
                onChange={(e) =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    voiceover: { ...prev.voiceover, speed: Number(e.target.value) },
                  }))
                }
                className="w-full accent-orange-500"
              />
            </label>

            <label className="space-y-1.5 text-xs">
              <div className="flex justify-between text-zinc-300">
                <span>Voice Start Offset</span>
                <span className="font-mono-num">
                  {(project.voiceover.startOffsetSec || 0).toFixed(1)}s
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={Math.min(10, project.duration - 2)}
                step={0.1}
                value={project.voiceover.startOffsetSec || 0}
                onChange={(e) =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    voiceover: { ...prev.voiceover, startOffsetSec: Number(e.target.value) },
                  }))
                }
                className="w-full accent-amber-400"
              />
            </label>

            <label className="space-y-1.5 text-xs">
              <div className="flex justify-between text-zinc-300">
                <span>Music Volume</span>
                <span className="font-mono-num">{project.music.volume}%</span>
              </div>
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
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={project.music.autoDuckWhenVoicePlays}
              onChange={(e) =>
                onUpdateProject((prev) => ({
                  ...prev,
                  music: { ...prev.music, autoDuckWhenVoicePlays: e.target.checked },
                }))
              }
              className="accent-amber-500 rounded"
            />
            <span>Auto-duck background music softly when voice plays (recommended)</span>
          </label>
        </div>
      )}

      {/* Optional Browser Speech-to-Text + Line Sync */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#141418] border border-white/10 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-white flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>Transcript &amp; Spoken Line Timing Sync</span>
            </h2>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              {speechApiSupported
                ? 'Optional browser SpeechRecognition lets you dictate Hindi/Hinglish text live, or edit lines below.'
                : 'Type or edit your Shayari lines below, then sync or fine-tune every cue manually.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {speechApiSupported && (
              <>
                <select
                  value={speechLang}
                  onChange={(e) => setSpeechLang(e.target.value as 'hi-IN' | 'en-IN')}
                  aria-label="Dictation language"
                  className="min-h-[36px] px-2.5 rounded-lg bg-[#0c0c0f] border border-white/12 text-xs text-zinc-200"
                >
                  <option value="hi-IN">Hindi (hi-IN)</option>
                  <option value="en-IN">Hinglish / English (en-IN)</option>
                </select>
                <button
                  type="button"
                  onClick={handleToggleSpeechRecognition}
                  className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-medium cursor-pointer border ${
                    isListeningSpeech
                      ? 'bg-rose-600/25 border-rose-400/50 text-rose-100'
                      : 'bg-[#0c0c0f] border-white/12 text-zinc-200 hover:border-amber-400/40'
                  }`}
                >
                  {isListeningSpeech ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                  <span>{isListeningSpeech ? 'Stop Dictation' : 'Dictate'}</span>
                </button>
              </>
            )}
          </div>
        </div>

        <textarea
          rows={4}
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          placeholder="Type or dictate your Shayari lines here (one line per cue)..."
          className="w-full rounded-xl bg-[#0c0c0f] border border-white/12 p-3 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-amber-400/60 leading-relaxed"
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleSyncLinesToVoice}
            className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-xs font-bold text-zinc-950 cursor-pointer"
          >
            <Wand2 className="w-4 h-4" />
            <span>Sync Shayari Lines After Spoken Onset</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (!transcript.trim()) return;
              onUpdateProject((prev) => ({
                ...prev,
                shayariText: transcript.trim(),
                voiceover: { ...prev.voiceover, transcript: transcript.trim() },
              }));
              setNotice('Copied transcript text into Shayari editor.');
            }}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-white/12 bg-[#0c0c0f] hover:border-amber-400/40 text-xs font-medium text-zinc-200 cursor-pointer"
          >
            Use as Shayari Text
          </button>
        </div>

        {/* Interactive Manual Line Timing Editor */}
        {project.subtitles.length > 0 && (
          <div className="pt-3 border-t border-white/10 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-amber-300">
                Manual Line Timing Adjustment (Text never starts before voice onset)
              </h3>
              <span className="text-[11px] text-zinc-400">
                {activeSegments.length > 0
                  ? `Locked minimum onset from ${activeSegments.length} spoken phrase(s)`
                  : 'Edit start/end seconds per line'}
              </span>
            </div>
            <div className="space-y-2">
              {project.subtitles.map((cue, idx) => {
                const seg = activeSegments[idx];
                const minStart = seg ? Number((seg.startSec + voiceOffset).toFixed(2)) : 0;
                return (
                  <div
                    key={cue.id}
                    className="rounded-xl bg-[#0c0c0f] border border-white/10 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] text-amber-300 font-mono-num">
                        Line {idx + 1}
                        {seg
                          ? ` · Voice spoken ${minStart.toFixed(1)}s–${(seg.endSec + voiceOffset).toFixed(1)}s`
                          : ''}
                      </div>
                      <p className="text-xs text-white truncate">{cue.text}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 text-xs">
                      <label className="inline-flex items-center gap-1 text-zinc-400">
                        <span>In</span>
                        <input
                          type="number"
                          step={0.1}
                          min={minStart}
                          max={project.duration - 0.5}
                          value={cue.startTime}
                          onChange={(e) =>
                            handleManualCueTimingChange(idx, 'startTime', Number(e.target.value) || 0)
                          }
                          className="w-16 min-h-[32px] rounded-lg bg-[#141418] border border-white/12 px-2 text-white font-mono-num"
                        />
                      </label>
                      <label className="inline-flex items-center gap-1 text-zinc-400">
                        <span>Out</span>
                        <input
                          type="number"
                          step={0.1}
                          min={cue.startTime + 0.4}
                          max={project.duration}
                          value={cue.endTime}
                          onChange={(e) =>
                            handleManualCueTimingChange(idx, 'endTime', Number(e.target.value) || 1)
                          }
                          className="w-16 min-h-[32px] rounded-lg bg-[#141418] border border-white/12 px-2 text-white font-mono-num"
                        />
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
