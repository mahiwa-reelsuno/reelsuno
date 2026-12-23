import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookmarkPlus,
  Check,
  Download,
  Mic,
  Music2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import type {
  ReelProject,
  ReelTemplateId,
  SavedAudioItem,
  ServerCapabilityStatus,
  VoiceGender,
  VoicePresetId,
  VoiceStyle,
} from '../../types/reel';
import {
  blobToDataUrl,
  decodeDataUrlToAudioBuffer,
  measureAudioDurationSec,
} from '../../lib/audioMixer';
import { audioBufferToWavBytes } from '../../lib/musicEngine';
import {
  FEMALE_VOICE_PRESETS,
  MALE_VOICE_PRESETS,
  getVoicePresetById,
  parseApiJsonSafe,
} from '../../lib/voiceCatalog';
import { downloadDataUrlAsMp3, downloadDataUrlAsWav } from '../../lib/audioDownload';

interface Step4VoiceStudioProps {
  project: ReelProject;
  serverStatus: ServerCapabilityStatus;
  showHindiTips: boolean;
  standaloneMode?: boolean;
  onChange: (updater: (prev: ReelProject) => ReelProject) => void;
  onPrevStep?: () => void;
  onNextStep?: () => void;
  onSaveAudioToLibrary?: (item: SavedAudioItem) => Promise<void>;
  onAutoMakeReel?: (templateId: ReelTemplateId) => void;
}

const VOICE_EMOTIONS: Array<{ style: VoiceStyle; hindi: string }> = [
  { style: 'Emotional', hindi: 'जज़्बाती' },
  { style: 'Romantic', hindi: 'रोमांटिक' },
  { style: 'Sad', hindi: 'दर्द भरा' },
  { style: 'Motivational', hindi: 'हौसला' },
  { style: 'Calm', hindi: 'शांत सुकून' },
];

function fmtTime(sec: number): string {
  const safe = Math.max(0, Number.isFinite(sec) ? sec : 0);
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const Step4VoiceStudio: React.FC<Step4VoiceStudioProps> = ({
  project,
  serverStatus,
  showHindiTips,
  standaloneMode = false,
  onChange,
  onPrevStep,
  onNextStep,
  onSaveAudioToLibrary,
  onAutoMakeReel,
}) => {
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const mainAudioRef = useRef<HTMLAudioElement | null>(null);
  const sampleAudioRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);

  const initialPreset = getVoicePresetById(project.voiceover.voiceId);
  const [selectedGender, setSelectedGender] = useState<VoiceGender>(
    project.voiceover.gender || initialPreset.gender
  );
  const [selectedVoiceId, setSelectedVoiceId] = useState<VoicePresetId>(initialPreset.id);
  const [selectedEmotion, setSelectedEmotion] = useState<VoiceStyle>(
    project.voiceover.style || initialPreset.defaultStyle
  );

  // Active generated / uploaded / recorded voice clip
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

  // Keep local state in sync when user switches project or attaches audio from My Audio
  useEffect(() => {
    setCandidateAudioUrl(project.voiceover.audioDataUrl);
    setCandidateLabel(project.voiceover.label);
    setCandidateDuration(project.voiceover.durationSec);
    if (project.voiceover.source !== 'none') {
      setCandidateSource(project.voiceover.source);
    }
    if (project.voiceover.voiceId) {
      const p = getVoicePresetById(project.voiceover.voiceId);
      setSelectedVoiceId(p.id);
      setSelectedGender(p.gender);
    }
  }, [project.id, project.voiceover.audioDataUrl, project.voiceover.label]);

  const [isGenerating, setIsGenerating] = useState(false);
  const [previewingVoiceId, setPreviewingVoiceId] = useState<string | null>(null);
  const [samplePlayingId, setSamplePlayingId] = useState<string | null>(null);
  const [isPlayingMain, setIsPlayingMain] = useState(false);
  const [mainCurrentTime, setMainCurrentTime] = useState(0);
  const [mainDuration, setMainDuration] = useState(project.voiceover.durationSec || 0);
  const [isDownloadingMp3, setIsDownloadingMp3] = useState(false);
  const [isSavingLibrary, setIsSavingLibrary] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const pitchValue = project.voiceover.pitch ?? 0;
  const voiceList = selectedGender === 'Male' ? MALE_VOICE_PRESETS : FEMALE_VOICE_PRESETS;
  const activePreset = getVoicePresetById(selectedVoiceId);

  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => setRecordingSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [isRecording]);

  useEffect(() => {
    if (mainAudioRef.current) {
      mainAudioRef.current.playbackRate = project.voiceover.speed;
      mainAudioRef.current.volume = Math.min(1, project.voiceover.volume / 100);
    }
  }, [project.voiceover.speed, project.voiceover.volume]);

  const handleSelectGender = (gender: VoiceGender) => {
    setSelectedGender(gender);
    const list = gender === 'Male' ? MALE_VOICE_PRESETS : FEMALE_VOICE_PRESETS;
    if (!list.some((v) => v.id === selectedVoiceId)) {
      setSelectedVoiceId(list[0].id);
      setSelectedEmotion(list[0].defaultStyle);
    }
  };

  const handleSelectVoiceCard = (voiceId: VoicePresetId) => {
    const preset = getVoicePresetById(voiceId);
    setSelectedGender(preset.gender);
    setSelectedVoiceId(preset.id);
    setSelectedEmotion(preset.defaultStyle);
    setErrorMsg('');
  };

  const stopAllAudio = () => {
    if (mainAudioRef.current && !mainAudioRef.current.paused) {
      mainAudioRef.current.pause();
    }
    if (sampleAudioRef.current && !sampleAudioRef.current.paused) {
      sampleAudioRef.current.pause();
    }
    setIsPlayingMain(false);
    setSamplePlayingId(null);
  };

  const handlePreviewVoiceSample = async (voiceId: VoicePresetId) => {
    const preset = getVoicePresetById(voiceId);
    setErrorMsg('');
    setInfoMsg('');

    if (samplePlayingId === voiceId) {
      stopAllAudio();
      return;
    }

    stopAllAudio();
    setPreviewingVoiceId(voiceId);
    try {
      const res = await fetch('/api/ai/voice-preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          voiceId: preset.id,
          gender: preset.gender,
          style: voiceId === selectedVoiceId ? selectedEmotion : preset.defaultStyle,
        }),
      });
      const data = await parseApiJsonSafe<{
        error?: string;
        audioBase64?: string;
        mimeType?: string;
        voiceLabel?: string;
      }>(res, 'Voice Preview');

      if (!res.ok || !data.audioBase64) {
        setErrorMsg(
          data.error ||
            'Could not generate AI voice preview. Verify GEMINI_API_KEY is configured on the server.'
        );
        return;
      }

      const dataUrl = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
      const sampleEl = sampleAudioRef.current;
      if (sampleEl) {
        sampleEl.src = dataUrl;
        sampleEl.volume = Math.min(1, project.voiceover.volume / 100);
        await sampleEl.play();
        setSamplePlayingId(voiceId);
        setInfoMsg(`Playing genuine Hindi AI preview for ${preset.label}.`);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Network error while generating voice preview.'
      );
    } finally {
      setPreviewingVoiceId(null);
    }
  };

  const handleGenerateHindiAiVoice = async () => {
    setErrorMsg('');
    setInfoMsg('');
    stopAllAudio();

    const script = project.shayariText.trim();
    if (!script) {
      setErrorMsg('Please enter or generate Hindi/Hinglish Shayari first before creating a voiceover.');
      return;
    }

    setIsGenerating(true);
    try {
      const res = await fetch('/api/ai/voiceover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: script,
          voiceId: selectedVoiceId,
          gender: activePreset.gender,
          style: selectedEmotion,
          speed: project.voiceover.speed,
          pitch: pitchValue,
        }),
      });

      const data = await parseApiJsonSafe<{
        error?: string;
        audioBase64?: string;
        mimeType?: string;
        voiceLabel?: string;
        voiceUsed?: string;
        durationSec?: number;
      }>(res, 'Hindi AI Voiceover');

      if (!res.ok || !data.audioBase64) {
        setErrorMsg(
          data.error ||
            'Hindi AI Voice generation failed. No audio was created — please retry or check server GEMINI_API_KEY.'
        );
        return;
      }

      const dataUrl = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
      const measuredDur = await measureAudioDurationSec(dataUrl).catch(
        () => data.durationSec || 0
      );
      if (measuredDur < 0.2) {
        setErrorMsg('Generated audio clip was unexpectedly empty. Please retry.');
        return;
      }

      const label = `${data.voiceLabel || activePreset.label} · ${selectedEmotion}`;
      setCandidateAudioUrl(dataUrl);
      setCandidateLabel(label);
      setCandidateSource('ai_tts');
      setCandidateDuration(measuredDur);
      setMainDuration(measuredDur);
      setMainCurrentTime(0);

      // Automatically attach freshly generated voiceover to the active Reel project
      onChange((prev) => ({
        ...prev,
        voiceover: {
          ...prev.voiceover,
          source: 'ai_tts',
          label,
          audioDataUrl: dataUrl,
          durationSec: measuredDur,
          voiceId: selectedVoiceId,
          voiceUsed: data.voiceUsed || activePreset.geminiVoice,
          gender: activePreset.gender,
          style: selectedEmotion,
          pitch: pitchValue,
        },
      }));

      setInfoMsg(
        `Real Hindi voice generated with ${activePreset.label} (${measuredDur}s) and attached to your Reel.`
      );
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not reach the Hindi TTS server endpoint.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleUploadAudioFile = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg('');
    setInfoMsg('');
    stopAllAudio();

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
      setMainDuration(dur);
      setMainCurrentTime(0);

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
      setInfoMsg(`Uploaded "${file.name}" (${dur}s) and attached to your Reel.`);
    } catch {
      setErrorMsg('Could not decode this audio file. Please verify it is a valid MP3 or WAV file.');
    } finally {
      if (uploadInputRef.current) uploadInputRef.current.value = '';
    }
  };

  const handleStartMicRecording = async () => {
    setErrorMsg('');
    setInfoMsg('');
    stopAllAudio();
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg('Microphone recording is not available in this browser. Upload an MP3/WAV file instead.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordedChunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) recordedChunksRef.current.push(ev.data);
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
          setMainDuration(dur);
          setMainCurrentTime(0);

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
          setInfoMsg(`Recorded ${dur}s voiceover (WAV) and attached to your Reel.`);
        } catch {
          setErrorMsg('Could not process recorded microphone audio.');
        }
      };

      setRecordingSec(0);
      setIsRecording(true);
      recorder.start();
    } catch {
      setErrorMsg('Microphone permission was denied. You can upload an MP3/WAV file instead.');
    }
  };

  const handleStopMicRecording = () => {
    setIsRecording(false);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const handlePlayPauseMain = async () => {
    const audio = mainAudioRef.current;
    if (!audio || !candidateAudioUrl) return;
    setErrorMsg('');

    if (isPlayingMain) {
      audio.pause();
      setIsPlayingMain(false);
    } else {
      if (sampleAudioRef.current && !sampleAudioRef.current.paused) {
        sampleAudioRef.current.pause();
        setSamplePlayingId(null);
      }
      audio.playbackRate = project.voiceover.speed;
      audio.volume = Math.min(1, project.voiceover.volume / 100);
      try {
        await audio.play();
        setIsPlayingMain(true);
      } catch {
        setErrorMsg('Browser could not play this audio track.');
        setIsPlayingMain(false);
      }
    }
  };

  const handleReplayMain = async () => {
    const audio = mainAudioRef.current;
    if (!audio || !candidateAudioUrl) return;
    audio.currentTime = 0;
    setMainCurrentTime(0);
    audio.playbackRate = project.voiceover.speed;
    audio.volume = Math.min(1, project.voiceover.volume / 100);
    try {
      await audio.play();
      setIsPlayingMain(true);
    } catch {
      setIsPlayingMain(false);
    }
  };

  const handleDownloadMp3 = async () => {
    if (!candidateAudioUrl) return;
    setErrorMsg('');
    setIsDownloadingMp3(true);
    try {
      const result = await downloadDataUrlAsMp3(
        candidateAudioUrl,
        `${project.title || 'reelsuno'}-${activePreset.id}`,
        project.voiceover.speed
      );
      setInfoMsg(`Downloaded MP3 (${Math.round(result.sizeBytes / 1024)} KB).`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `${err.message} You can still download lossless WAV below.`
          : 'MP3 conversion failed. Try downloading lossless WAV.'
      );
    } finally {
      setIsDownloadingMp3(false);
    }
  };

  const handleDownloadWav = () => {
    if (!candidateAudioUrl) return;
    setErrorMsg('');
    try {
      downloadDataUrlAsWav(
        candidateAudioUrl,
        `${project.title || 'reelsuno'}-${activePreset.id}`
      );
      setInfoMsg('Downloaded lossless WAV audio.');
    } catch {
      setErrorMsg('Could not prepare WAV download.');
    }
  };

  const handleSaveAudio = async () => {
    if (!candidateAudioUrl || !onSaveAudioToLibrary) return;
    setIsSavingLibrary(true);
    setErrorMsg('');
    try {
      const item: SavedAudioItem = {
        id: crypto.randomUUID(),
        title: project.title.trim() || `${activePreset.label} Shayari`,
        shayariText: project.shayariText.trim(),
        voiceId: candidateSource === 'ai_tts' ? selectedVoiceId : candidateSource,
        voiceLabel: candidateLabel || activePreset.label,
        gender: activePreset.gender,
        style: selectedEmotion,
        speed: project.voiceover.speed,
        pitch: pitchValue,
        durationSec: candidateDuration || mainDuration,
        mimeType: 'audio/wav',
        audioDataUrl: candidateAudioUrl,
        createdAt: new Date().toISOString(),
        projectId: project.id,
      };
      await onSaveAudioToLibrary(item);
      setInfoMsg('Saved voiceover to My Audio library.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save audio.');
    } finally {
      setIsSavingLibrary(false);
    }
  };

  const handleRemoveVoiceover = () => {
    stopAllAudio();
    setCandidateAudioUrl('');
    setCandidateLabel('No voiceover selected');
    setCandidateDuration(0);
    setMainCurrentTime(0);
    setMainDuration(0);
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
          {standaloneMode
            ? 'AI Voice Studio · हिंदी आवाज़ स्टूडियो'
            : '04. Hindi AI Voice Studio · हिंदी आवाज़ जोड़ें'}
        </h2>
        {showHindiTips && (
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            7 पुरुष और 7 महिला प्रीमियम हिंदी आवाज़ों में से चुनें, पहले सैंपल सुनें, फिर असली हिंदी/Hinglish वॉइसओवर जनरेट और MP3/WAV में डाउनलोड करें।
          </p>
        )}
      </div>

      {/* Honest Server TTS Status Banner */}
      <div className="p-3.5 sm:p-4 rounded-xl bg-[#161024] border border-violet-300/12 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="text-zinc-300">
          <span className="font-semibold text-white">AI TTS Engine:</span>{' '}
          {serverStatus.ttsConfigured ? (
            <span className="text-emerald-300">
              Gemini Hindi TTS Active (hi-IN · 14 Voices Ready)
            </span>
          ) : (
            <span className="text-amber-300">
              Server GEMINI_API_KEY Required · Upload MP3/WAV or record with mic
            </span>
          )}
        </div>
        <span className="text-zinc-500">
          {serverStatus.mp3EncoderAvailable
            ? 'MP3 (192kbps) + WAV Export Ready'
            : 'Lossless WAV Export Ready'}
        </span>
      </div>

      {/* Voice Gender Tabs + 10 Distinct Voice Preset Cards */}
      <div className="p-4 sm:p-5 rounded-xl bg-[#150f23] border border-violet-300/12 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="text-xs font-semibold text-zinc-200">
            1. Select Voice · आवाज़ चुनें ({selectedGender === 'Male' ? '7 Male' : '7 Female'})
          </div>
          <div className="grid grid-cols-2 gap-1.5 bg-[#0d0915] p-1 rounded-xl border border-violet-300/12 w-full sm:w-auto">
            {(['Male', 'Female'] as VoiceGender[]).map((gender) => (
              <button
                key={gender}
                type="button"
                onClick={() => handleSelectGender(gender)}
                className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  selectedGender === gender
                    ? 'bg-gradient-to-r from-violet-600 to-pink-600 text-white'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {gender === 'Male' ? 'Male · पुरुष (7)' : 'Female · महिला (7)'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {voiceList.map((preset) => {
            const isSelected = selectedVoiceId === preset.id;
            const isPreviewLoading = previewingVoiceId === preset.id;
            const isPreviewPlaying = samplePlayingId === preset.id;

            return (
              <div
                key={preset.id}
                onClick={() => handleSelectVoiceCard(preset.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleSelectVoiceCard(preset.id);
                  }
                }}
                className={`p-3.5 rounded-xl border transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                  isSelected
                    ? 'bg-gradient-to-br from-violet-600/20 to-pink-600/12 border-pink-400/50'
                    : 'bg-[#0e0a17] border-violet-300/12 hover:border-violet-300/30'
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-white">{preset.label}</span>
                    {isSelected && (
                      <span className="text-[10px] font-medium text-pink-300">Selected</span>
                    )}
                  </div>
                  <div className="text-[11px] text-violet-300">{preset.labelHindi}</div>
                  <p className="text-[11px] text-zinc-400 leading-snug">{preset.description}</p>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handlePreviewVoiceSample(preset.id);
                  }}
                  disabled={isPreviewLoading}
                  title={`Preview ${preset.label}`}
                  aria-label={`Preview ${preset.label}`}
                  className={`min-h-[38px] min-w-[38px] px-2.5 inline-flex items-center justify-center gap-1 rounded-lg border text-[11px] font-medium shrink-0 transition-colors cursor-pointer ${
                    isPreviewPlaying
                      ? 'bg-pink-600 text-white border-pink-400'
                      : 'bg-[#171126] hover:bg-violet-500/20 text-zinc-200 border-violet-300/18'
                  } disabled:opacity-50`}
                >
                  {isPreviewLoading ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : isPreviewPlaying ? (
                    <Square className="w-3 h-3" />
                  ) : (
                    <Play className="w-3 h-3" />
                  )}
                  <span className="hidden sm:inline">
                    {isPreviewLoading ? '...' : isPreviewPlaying ? 'Stop' : 'Preview'}
                  </span>
                </button>
              </div>
            );
          })}
        </div>

        {/* Emotion Selector */}
        <div className="space-y-2 pt-2 border-t border-violet-300/10">
          <label className="block text-xs font-medium text-zinc-300">
            2. Emotion & Expression · भावना चुनें
          </label>
          <div className="flex flex-wrap gap-1.5">
            {VOICE_EMOTIONS.map(({ style, hindi }) => (
              <button
                key={style}
                type="button"
                onClick={() => setSelectedEmotion(style)}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedEmotion === style
                    ? 'bg-violet-600 text-white border-violet-400'
                    : 'bg-[#0e0a17] border-violet-300/15 text-zinc-300 hover:text-white'
                }`}
              >
                {style} · {hindi}
              </button>
            ))}
          </div>
        </div>

        {/* Active Script Preview */}
        <div className="p-3 rounded-lg bg-[#0d0915] border border-violet-300/10 text-xs text-zinc-300">
          <div className="text-[11px] text-zinc-500 mb-1">
            Active Shayari Script ({project.shayariText.trim().split(/\n+/).filter(Boolean).length} lines):
          </div>
          <p className="whitespace-pre-line line-clamp-4 leading-relaxed">
            {project.shayariText.trim() ||
              'No Shayari entered yet. Write or generate Shayari in Create Shayari / Step 1 first.'}
          </p>
        </div>

        {/* Generate / Upload / Record Buttons */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
          <button
            type="button"
            disabled={isGenerating}
            onClick={handleGenerateHindiAiVoice}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isGenerating ? 'animate-spin' : ''}`} />
            <span>
              {isGenerating
                ? `Generating ${activePreset.label}...`
                : project.voiceover.source === 'ai_tts'
                  ? `Regenerate (${activePreset.label})`
                  : `Generate Hindi Voice (${activePreset.label})`}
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
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2.5 rounded-lg border border-violet-300/20 bg-[#0e0a17] hover:bg-violet-500/10 text-zinc-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload MP3 / WAV</span>
          </button>

          {!isRecording ? (
            <button
              type="button"
              onClick={handleStartMicRecording}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2.5 rounded-lg border border-violet-300/20 bg-[#0e0a17] hover:bg-violet-500/10 text-zinc-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5 text-pink-400" />
              <span>Record Own Voice</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleStopMicRecording}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" />
              <span className="font-mono-num">Stop Recording ({recordingSec}s)</span>
            </button>
          )}
        </div>

        {errorMsg && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-rose-300 bg-rose-950/40 border border-rose-500/30 rounded-lg px-3 py-2.5">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={handleGenerateHindiAiVoice}
              disabled={isGenerating}
              className="underline font-semibold hover:text-white cursor-pointer shrink-0"
            >
              Retry
            </button>
          </div>
        )}
        {infoMsg && !errorMsg && <p className="text-xs text-emerald-300">{infoMsg}</p>}
      </div>

      {/* Generated Voice Player (Play / Pause / Resume / Replay + Scrubber + Download MP3/WAV + Save) */}
      <div className="p-4 sm:p-5 rounded-xl bg-[#150f23] border border-violet-300/12 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs min-w-0">
            <span className="text-zinc-400">Active Voice Track:</span>{' '}
            <span className="font-semibold text-white">
              {candidateAudioUrl ? candidateLabel : 'No voiceover generated yet'}
            </span>
            {candidateDuration > 0 && (
              <span className="ml-2 text-violet-300 font-mono-num">({candidateDuration}s)</span>
            )}
          </div>
          {candidateAudioUrl && project.voiceover.audioDataUrl === candidateAudioUrl && (
            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300 shrink-0">
              <Check className="w-3.5 h-3.5" /> Attached to Reel
            </span>
          )}
        </div>

        {candidateAudioUrl && (
          <div className="p-3.5 rounded-xl bg-[#0d0915] border border-violet-300/12 space-y-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handlePlayPauseMain}
                className="min-h-[40px] px-4 inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                {isPlayingMain ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>
                  {isPlayingMain
                    ? 'Pause'
                    : mainCurrentTime > 0.2 && mainCurrentTime < (mainDuration || candidateDuration) - 0.2
                      ? 'Resume'
                      : 'Play'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleReplayMain}
                title="Replay from beginning"
                aria-label="Replay voiceover"
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-violet-300/18 text-zinc-200 hover:bg-violet-500/15 cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <div className="flex-1 min-w-0 flex items-center gap-2">
                <input
                  type="range"
                  min={0}
                  max={Math.max(0.5, mainDuration || candidateDuration)}
                  step={0.05}
                  value={Math.min(mainCurrentTime, mainDuration || candidateDuration)}
                  onChange={(e) => {
                    const t = Number(e.target.value);
                    setMainCurrentTime(t);
                    if (mainAudioRef.current) mainAudioRef.current.currentTime = t;
                  }}
                  aria-label="Seek voiceover playback"
                  className="w-full accent-pink-500"
                />
                <span className="text-[11px] font-mono-num text-zinc-400 whitespace-nowrap shrink-0">
                  {fmtTime(mainCurrentTime)} / {fmtTime(mainDuration || candidateDuration)}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-violet-300/8">
              <button
                type="button"
                onClick={handleDownloadMp3}
                disabled={isDownloadingMp3}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isDownloadingMp3 ? 'Converting MP3...' : 'Download MP3'}</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadWav}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-violet-300/20 bg-[#171126] hover:bg-violet-500/15 text-zinc-200 text-xs font-medium cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download WAV</span>
              </button>

              {onSaveAudioToLibrary && (
                <button
                  type="button"
                  onClick={handleSaveAudio}
                  disabled={isSavingLibrary}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-emerald-400/25 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-200 text-xs font-medium cursor-pointer disabled:opacity-50"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>{isSavingLibrary ? 'Saving...' : 'Save to My Audio'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleRemoveVoiceover}
                aria-label="Remove voiceover"
                className="min-w-[38px] min-h-[38px] ml-auto inline-flex items-center justify-center rounded-lg border border-rose-400/20 text-rose-400 hover:bg-rose-500/10 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Hidden audio elements for main track and voice sample preview */}
        <audio
          ref={mainAudioRef}
          src={candidateAudioUrl || undefined}
          onTimeUpdate={(e) => setMainCurrentTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => {
            if (Number.isFinite(e.currentTarget.duration)) {
              setMainDuration(e.currentTarget.duration);
            }
          }}
          onEnded={() => setIsPlayingMain(false)}
          className="hidden"
        />
        <audio
          ref={sampleAudioRef}
          onEnded={() => setSamplePlayingId(null)}
          className="hidden"
        />

        {/* Voice & Mixer Controls: Speed, Pitch, Voice Volume, Background Music Volume */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2 border-t border-violet-300/10">
          <div>
            <div className="flex items-center justify-between text-xs text-zinc-300 mb-1.5">
              <span>Speaking Speed · गति</span>
              <span className="font-mono-num text-violet-300">
                {project.voiceover.speed.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min={0.75}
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
              <span>Voice Pitch · सुर (applied on generate)</span>
              <span className="font-mono-num text-violet-300">
                {pitchValue > 0 ? `+${pitchValue}` : pitchValue} st
              </span>
            </div>
            <input
              type="range"
              min={-4}
              max={4}
              step={1}
              value={pitchValue}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  voiceover: { ...prev.voiceover, pitch: Number(e.target.value) },
                }))
              }
              className="w-full accent-pink-500"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs text-zinc-300 mb-1.5">
              <span className="inline-flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5 text-violet-400" />
                Shayari Voice Volume · आवाज़ वॉल्यूम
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

          <div>
            <div className="flex items-center justify-between text-xs text-zinc-300 mb-1.5">
              <span className="inline-flex items-center gap-1.5">
                <Music2 className="w-3.5 h-3.5 text-pink-400" />
                Background Music Volume · संगीत वॉल्यूम
              </span>
              <span className="font-mono-num text-pink-300">{project.music.volume}%</span>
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
              className="w-full accent-pink-500"
            />
          </div>
        </div>
      </div>

      {/* Footer / Next Actions */}
      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-3 border-t border-violet-300/10">
        {!standaloneMode && onPrevStep ? (
          <button
            type="button"
            onClick={onPrevStep}
            className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-lg border border-violet-300/20 text-zinc-300 hover:text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
        ) : (
          onAutoMakeReel && (
            <button
              type="button"
              onClick={() =>
                onAutoMakeReel(
                  selectedEmotion === 'Sad'
                    ? 'Sad'
                    : selectedEmotion === 'Motivational'
                      ? 'Cinematic'
                      : 'Romantic'
                )
              }
              className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-lg border border-pink-400/30 bg-pink-500/12 hover:bg-pink-500/20 text-pink-200 text-xs font-semibold cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Auto-Make Reel Now</span>
            </button>
          )
        )}

        {!standaloneMode && onNextStep && (
          <button
            type="button"
            onClick={onNextStep}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Next: Background Music · संगीत चुनें</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};
