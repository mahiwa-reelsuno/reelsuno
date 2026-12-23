import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Mic,
  Pause,
  Play,
  RefreshCw,
  Square,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import type {
  ReelProject,
  ServerCapabilityStatus,
  VoiceGender,
  VoiceStyle,
} from '../../types/reel';
import {
  blobToDataUrl,
  decodeDataUrlToAudioBuffer,
  measureAudioDurationSec,
} from '../../lib/audioMixer';
import { audioBufferToWavBytes } from '../../lib/musicEngine';

interface Step4VoiceStudioProps {
  project: ReelProject;
  serverStatus: ServerCapabilityStatus;
  showHindiTips: boolean;
  standaloneMode?: boolean;
  onChange: (updater: (prev: ReelProject) => ReelProject) => void;
  onPrevStep?: () => void;
  onNextStep?: () => void;
}

const VOICE_STYLES: Array<{ style: VoiceStyle; hindi: string }> = [
  { style: 'Emotional', hindi: 'जज़्बाती' },
  { style: 'Romantic', hindi: 'रोमांटिक' },
  { style: 'Sad', hindi: 'दर्द भरा' },
  { style: 'Motivational', hindi: 'हौसला' },
  { style: 'Calm', hindi: 'शांत सुकून' },
];

export const Step4VoiceStudio: React.FC<Step4VoiceStudioProps> = ({
  project,
  serverStatus,
  showHindiTips,
  standaloneMode = false,
  onChange,
  onPrevStep,
  onNextStep,
}) => {
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);

  const [selectedGender, setSelectedGender] = useState<VoiceGender>(project.voiceover.gender);
  const [selectedStyle, setSelectedStyle] = useState<VoiceStyle>(project.voiceover.style);

  const [candidateAudioUrl, setCandidateAudioUrl] = useState<string>(
    project.voiceover.audioDataUrl
  );
  const [candidateLabel, setCandidateLabel] = useState<string>(project.voiceover.label);
  const [candidateSource, setCandidateSource] = useState<'ai_tts' | 'uploaded' | 'recorded'>(
    project.voiceover.source === 'none' ? 'ai_tts' : project.voiceover.source
  );
  const [candidateDuration, setCandidateDuration] = useState<number>(
    project.voiceover.durationSec
  );

  const [isGenerating, setIsGenerating] = useState(false);
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => {
      setRecordingSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRecording]);

  useEffect(() => {
    if (previewAudioRef.current) {
      previewAudioRef.current.playbackRate = project.voiceover.speed;
      previewAudioRef.current.volume = Math.min(1, project.voiceover.volume / 100);
    }
  }, [project.voiceover.speed, project.voiceover.volume]);

  const handleGenerateHindiAiVoice = async () => {
    setErrorMsg('');
    setInfoMsg('');

    if (!project.shayariText.trim()) {
      setErrorMsg('Please enter Shayari text in Step 1 first before generating Hindi voiceover.');
      return;
    }

    setIsGenerating(true);
    try {
      const res = await fetch('/api/ai/voiceover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: project.shayariText.trim(),
          gender: selectedGender,
          style: selectedStyle,
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        audioBase64?: string;
        mimeType?: string;
      };

      if (!res.ok || !data.audioBase64) {
        setErrorMsg(
          data.error ||
            'AI Hindi Voice service is not configured. Upload a recorded MP3/WAV file or use microphone recording below.'
        );
        return;
      }

      const dataUrl = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
      const dur = await measureAudioDurationSec(dataUrl);
      const label = `Hindi AI (${selectedGender} · ${selectedStyle})`;

      setCandidateAudioUrl(dataUrl);
      setCandidateLabel(label);
      setCandidateSource('ai_tts');
      setCandidateDuration(dur);
      setInfoMsg(
        `Voiceover generated (${dur}s). Preview below and click "Apply Voiceover to Reel" to attach or replace.`
      );
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not reach the server TTS endpoint.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleApplyCandidateToReel = () => {
    if (!candidateAudioUrl) return;
    onChange((prev) => ({
      ...prev,
      voiceover: {
        ...prev.voiceover,
        source: candidateSource,
        label: candidateLabel,
        audioDataUrl: candidateAudioUrl,
        durationSec: candidateDuration,
        gender: selectedGender,
        style: selectedStyle,
      },
    }));
    setInfoMsg('Voiceover applied to your Reel timeline.');
  };

  const handleUploadAudioFile = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg('');
    setInfoMsg('');

    const nameLower = file.name.toLowerCase();
    const isValidExt =
      nameLower.endsWith('.mp3') ||
      nameLower.endsWith('.wav') ||
      file.type === 'audio/mpeg' ||
      file.type === 'audio/mp3' ||
      file.type === 'audio/wav' ||
      file.type === 'audio/x-wav';

    if (!isValidExt) {
      setErrorMsg('Please upload a recorded voiceover in MP3 or WAV format.');
      return;
    }

    try {
      const dataUrl = await blobToDataUrl(file);
      const dur = await measureAudioDurationSec(dataUrl);
      const label = `Uploaded: ${file.name}`;

      setCandidateAudioUrl(dataUrl);
      setCandidateLabel(label);
      setCandidateSource('uploaded');
      setCandidateDuration(dur);

      onChange((prev) => ({
        ...prev,
        voiceover: {
          ...prev.voiceover,
          source: 'uploaded',
          label,
          audioDataUrl: dataUrl,
          durationSec: dur,
        },
      }));
      setInfoMsg(`Uploaded "${file.name}" (${dur}s) and added to Reel.`);
    } catch {
      setErrorMsg('Could not decode this audio file. Please verify it is a valid MP3 or WAV file.');
    } finally {
      if (uploadInputRef.current) uploadInputRef.current.value = '';
    }
  };

  const handleStartMicRecording = async () => {
    setErrorMsg('');
    setInfoMsg('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg('Microphone recording is not available in this browser. Please upload an MP3/WAV file.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordedChunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        try {
          const rawBlob = new Blob(recordedChunksRef.current, {
            type: recorder.mimeType || 'audio/webm',
          });
          const rawDataUrl = await blobToDataUrl(rawBlob);
          const audioBuf = await decodeDataUrlToAudioBuffer(rawDataUrl);
          const wavBytes = audioBufferToWavBytes(audioBuf);
          const wavBlob = new Blob([wavBytes.buffer as ArrayBuffer], { type: 'audio/wav' });
          const wavDataUrl = await blobToDataUrl(wavBlob);
          const dur = Number(audioBuf.duration.toFixed(2));
          const label = `Mic Recording (${dur}s WAV)`;

          setCandidateAudioUrl(wavDataUrl);
          setCandidateLabel(label);
          setCandidateSource('recorded');
          setCandidateDuration(dur);

          onChange((prev) => ({
            ...prev,
            voiceover: {
              ...prev.voiceover,
              source: 'recorded',
              label,
              audioDataUrl: wavDataUrl,
              durationSec: dur,
            },
          }));
          setInfoMsg(`Recorded ${dur}s voiceover in WAV format and added to Reel.`);
        } catch {
          setErrorMsg('Could not process recorded microphone audio.');
        }
      };

      setRecordingSec(0);
      setIsRecording(true);
      recorder.start();
    } catch {
      setErrorMsg('Microphone permission was denied. You can upload a recorded MP3/WAV file instead.');
    }
  };

  const handleStopMicRecording = () => {
    setIsRecording(false);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const togglePreviewPlayback = () => {
    const audio = previewAudioRef.current;
    if (!audio || !candidateAudioUrl) return;
    if (isPlayingPreview) {
      audio.pause();
      setIsPlayingPreview(false);
    } else {
      audio.playbackRate = project.voiceover.speed;
      audio.volume = Math.min(1, project.voiceover.volume / 100);
      audio
        .play()
        .then(() => setIsPlayingPreview(true))
        .catch(() => setIsPlayingPreview(false));
    }
  };

  const handleRemoveVoiceover = () => {
    if (previewAudioRef.current) previewAudioRef.current.pause();
    setIsPlayingPreview(false);
    setCandidateAudioUrl('');
    setCandidateLabel('No voiceover selected');
    setCandidateDuration(0);
    onChange((prev) => ({
      ...prev,
      voiceover: {
        ...prev.voiceover,
        source: 'none',
        label: 'No voiceover selected',
        audioDataUrl: '',
        durationSec: 0,
      },
    }));
  };

  return (
    <div className="space-y-6 min-w-0">
      <div>
        <h2 className="text-lg sm:text-xl font-semibold text-white">
          {standaloneMode ? 'Hindi AI Voice Studio · आवाज़ स्टूडियो' : '04. Hindi AI Voice Studio · हिंदी आवाज़ जोड़ें'}
        </h2>
        {showHindiTips && (
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            शायरी से हिंदी AI आवाज़ बनाएँ, अपनी रिकॉर्ड की हुई MP3/WAV फाइल अपलोड करें, या सीधे माइक से अपनी आवाज़ रिकॉर्ड करें।
          </p>
        )}
      </div>

      <div className="p-4 rounded-xl bg-[#161024] border border-violet-300/12 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="text-zinc-300">
          <span className="font-semibold text-white">Hindi TTS Service Status:</span>{' '}
          {serverStatus.ttsConfigured ? (
            <span className="text-emerald-300">
              Configured on Server · Ready to generate Hindi voiceover
            </span>
          ) : (
            <span className="text-amber-300">
              Server GEMINI_API_KEY Required for AI TTS · MP3/WAV upload & mic recording active
            </span>
          )}
        </div>
        <span className="text-zinc-500">Secrets remain strictly on server</span>
      </div>

      <div className="p-4 sm:p-5 rounded-xl bg-[#150f23] border border-violet-300/12 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="block text-xs font-medium text-zinc-300">
              Voice Type · आवाज़ चुनें
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(['Male', 'Female'] as VoiceGender[]).map((gender) => (
                <button
                  key={gender}
                  type="button"
                  onClick={() => setSelectedGender(gender)}
                  className={`min-h-[42px] py-2 px-3 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedGender === gender
                      ? 'bg-gradient-to-r from-violet-600 to-pink-600 text-white border-transparent'
                      : 'bg-[#0e0a17] border-violet-300/15 text-zinc-300 hover:text-white'
                  }`}
                >
                  {gender === 'Male' ? 'Male · पुरुष' : 'Female · महिला'}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-zinc-300">
              Voice Style · बोलने का अंदाज़
            </label>
            <div className="flex flex-wrap gap-1.5">
              {VOICE_STYLES.map(({ style, hindi }) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => setSelectedStyle(style)}
                  className={`min-h-[38px] px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedStyle === style
                      ? 'bg-violet-600 text-white border-violet-400'
                      : 'bg-[#0e0a17] border-violet-300/15 text-zinc-300 hover:text-white'
                  }`}
                >
                  {style} · {hindi}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="p-3 rounded-lg bg-[#0d0915] border border-violet-300/10 text-xs text-zinc-300">
          <div className="text-[11px] text-zinc-500 mb-1">Active Shayari Script for Voiceover:</div>
          <p className="whitespace-pre-line line-clamp-3">
            {project.shayariText.trim() ||
              'No Shayari entered yet. Write or generate Shayari in Step 1 first.'}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
          <button
            type="button"
            disabled={isGenerating}
            onClick={handleGenerateHindiAiVoice}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
            <span>
              {isGenerating
                ? 'Generating Hindi Speech...'
                : project.voiceover.source === 'ai_tts'
                  ? 'Re-generate Hindi AI Voice'
                  : 'Generate Hindi AI Voiceover'}
            </span>
          </button>

          <input
            ref={uploadInputRef}
            type="file"
            accept=".mp3,.wav,audio/mpeg,audio/wav"
            onChange={(e) => handleUploadAudioFile(e.target.files?.[0])}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => uploadInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 py-2.5 rounded-lg border border-violet-300/20 bg-[#0e0a17] hover:bg-violet-500/10 text-zinc-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload MP3 / WAV</span>
          </button>

          {!isRecording ? (
            <button
              type="button"
              onClick={handleStartMicRecording}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 py-2.5 rounded-lg border border-violet-300/20 bg-[#0e0a17] hover:bg-violet-500/10 text-zinc-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5 text-pink-400" />
              <span>Record Own Voice</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleStopMicRecording}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" />
              <span className="font-mono-num">Stop Recording ({recordingSec}s)</span>
            </button>
          )}
        </div>

        {errorMsg && (
          <p className="text-xs text-rose-300 bg-rose-950/40 border border-rose-500/30 rounded-lg px-3 py-2">
            {errorMsg}
          </p>
        )}
        {infoMsg && !errorMsg && <p className="text-xs text-emerald-300">{infoMsg}</p>}
      </div>

      <div className="p-4 sm:p-5 rounded-xl bg-[#150f23] border border-violet-300/12 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs min-w-0">
            <span className="text-zinc-400">Active Voice Track:</span>{' '}
            <span className="font-semibold text-white">
              {candidateAudioUrl ? candidateLabel : 'No voiceover loaded'}
            </span>
            {candidateDuration > 0 && (
              <span className="ml-2 text-zinc-400 font-mono-num">({candidateDuration}s)</span>
            )}
          </div>

          {candidateAudioUrl && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={togglePreviewPlayback}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isPlayingPreview ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isPlayingPreview ? 'Stop Preview' : 'Preview Voice'}</span>
              </button>

              {candidateAudioUrl !== project.voiceover.audioDataUrl && (
                <button
                  type="button"
                  onClick={handleApplyCandidateToReel}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Apply to Reel</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleRemoveVoiceover}
                aria-label="Remove voiceover"
                className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-lg border border-violet-300/15 text-rose-400 hover:text-rose-300 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        <audio
          ref={previewAudioRef}
          src={candidateAudioUrl || undefined}
          onEnded={() => setIsPlayingPreview(false)}
          className="hidden"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2 border-t border-violet-300/10">
          <div>
            <div className="flex items-center justify-between text-xs text-zinc-300 mb-1.5">
              <span>Voice Speed · आवाज़ की गति</span>
              <span className="font-mono-num text-violet-300">
                {project.voiceover.speed.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min={0.8}
              max={1.25}
              step={0.05}
              value={project.voiceover.speed}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  voiceover: { ...prev.voiceover, speed: Number(e.target.value) },
                }))
              }
              className="w-full accent-violet-500"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs text-zinc-300 mb-1.5">
              <span className="inline-flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5 text-violet-400" />
                Voice Volume · आवाज़ वॉल्यूम
              </span>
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
      </div>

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
            <span>Next: Background Music · संगीत चुनें</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
