import React, { useEffect, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Download,
  Film,
  FolderOpen,
  Mic2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  Wand2,
} from 'lucide-react';
import type {
  AiProviderId,
  DesignedVoicePersona,
  NarrationProjectItem,
  SavedAudioItem,
  ServerCapabilityStatus,
  TtsModelId,
  VerifiedGeminiVoice,
  VoiceFeedbackTag,
  VoiceGender,
  VoicePresetId,
  VoiceStyle,
} from '../../types/reel';
import {
  FEMALE_VOICE_PRESETS,
  MALE_VOICE_PRESETS,
  STUDIO_SPEECH_STYLES,
  TTS_MODEL_OPTIONS,
  VERIFIED_GEMINI_VOICES,
  getVoicePresetById,
  parseApiJsonSafe,
} from '../../lib/voiceCatalog';
import { measureAudioDurationSec } from '../../lib/audioMixer';
import { downloadDataUrlAsMp3, downloadDataUrlAsWav } from '../../lib/audioDownload';
import { VoiceFeedbackBar } from '../voice/VoiceFeedbackBar';
import { VideoToVoicePanel } from './VideoToVoicePanel';

interface AiVoiceStudioSectionProps {
  serverStatus: ServerCapabilityStatus;
  showHindiTips: boolean;
  savedPersonas: DesignedVoicePersona[];
  narrationProjects: NarrationProjectItem[];
  onSavePersona: (persona: DesignedVoicePersona) => Promise<void>;
  onDeletePersona: (id: string) => Promise<void>;
  onSaveNarrationProject: (item: NarrationProjectItem) => Promise<void>;
  onDeleteNarrationProject: (id: string) => Promise<void>;
  onSaveAudioToLibrary: (item: SavedAudioItem) => Promise<void>;
  onSendAudioToReelCreator: (payload: {
    title: string;
    scriptText: string;
    audioDataUrl: string;
    voiceLabel: string;
    voiceId?: VoicePresetId;
    gender: VoiceGender;
    style: VoiceStyle;
    speed: number;
    pitch: number;
    durationSec: number;
  }) => void;
  learningEnabled?: boolean;
  onVoiceFeedback?: (
    tag: VoiceFeedbackTag,
    meta: {
      note?: string;
      providerUsed?: AiProviderId;
      voiceId?: string;
      emotionId?: string;
      contextLabel?: string;
    }
  ) => void;
}

const WAVEFORM_BARS = [
  28, 46, 32, 68, 84, 52, 92, 64, 38, 76, 88, 56, 42, 72, 95, 60, 34, 78, 62, 44,
  86, 58, 36, 70, 82, 48, 90, 54, 40, 66, 74, 30, 50, 80, 45, 62,
];

function fmtTime(sec: number): string {
  const safe = Math.max(0, Number.isFinite(sec) ? sec : 0);
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const AiVoiceStudioSection: React.FC<AiVoiceStudioSectionProps> = ({
  serverStatus,
  showHindiTips,
  savedPersonas,
  narrationProjects,
  onSavePersona,
  onDeletePersona,
  onSaveNarrationProject,
  onDeleteNarrationProject,
  onSaveAudioToLibrary,
  onSendAudioToReelCreator,
  learningEnabled = true,
  onVoiceFeedback,
}) => {
  const mainAudioRef = useRef<HTMLAudioElement | null>(null);
  const sampleAudioRef = useRef<HTMLAudioElement | null>(null);

  const [mode, setMode] = useState<'text' | 'video'>('text');
  const [reopenedVideoProject, setReopenedVideoProject] = useState<NarrationProjectItem | null>(
    null
  );

  // Text-to-Voice State
  const [title, setTitle] = useState('');
  const [scriptText, setScriptText] = useState('');
  const [language, setLanguage] = useState<'hindi' | 'hinglish' | 'english'>('hindi');
  const [selectedGender, setSelectedGender] = useState<VoiceGender>('Male');
  const [selectedVoiceId, setSelectedVoiceId] = useState<VoicePresetId>('male-deep');
  const [selectedStyle, setSelectedStyle] = useState<VoiceStyle>('Romantic');
  const [ttsModel, setTtsModel] = useState<TtsModelId>('gemini-3.8-flash-lite-tts');
  const [speed, setSpeed] = useState<number>(1);
  const [pitch, setPitch] = useState<number>(0);

  // Voice Design Persona State
  const [showVoiceDesigner, setShowVoiceDesigner] = useState(false);
  const [useCustomPersona, setUseCustomPersona] = useState(false);
  const [activePersonaId, setActivePersonaId] = useState<string>('');
  const [designName, setDesignName] = useState('');
  const [designGender, setDesignGender] = useState<VoiceGender>('Male');
  const [designBaseVoice, setDesignBaseVoice] = useState<VerifiedGeminiVoice>('Orus');
  const [designPrompt, setDesignPrompt] = useState('');

  // Generation & Player State
  const [audioDataUrl, setAudioDataUrl] = useState('');
  const [audioLabel, setAudioLabel] = useState('');
  const [audioDurationSec, setAudioDurationSec] = useState(0);
  const [modelUsedLabel, setModelUsedLabel] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const [samplePlayingId, setSamplePlayingId] = useState<string | null>(null);
  const [isPlayingMain, setIsPlayingMain] = useState(false);
  const [mainCurrentTime, setMainCurrentTime] = useState(0);
  const [isDownloadingMp3, setIsDownloadingMp3] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [quotaError, setQuotaError] = useState(false);

  useEffect(() => {
    if (mainAudioRef.current) {
      mainAudioRef.current.playbackRate = speed;
    }
  }, [speed]);

  const voiceList = selectedGender === 'Male' ? MALE_VOICE_PRESETS : FEMALE_VOICE_PRESETS;
  const activePreset = getVoicePresetById(selectedVoiceId);
  const wordCount = scriptText.trim() ? scriptText.trim().split(/\s+/).filter(Boolean).length : 0;
  const estimatedDurSec = wordCount > 0 ? Number((wordCount / 2.2).toFixed(1)) : 0;
  const progressRatio =
    audioDurationSec > 0 ? Math.max(0, Math.min(1, mainCurrentTime / audioDurationSec)) : 0;

  const stopAll = () => {
    if (mainAudioRef.current && !mainAudioRef.current.paused) mainAudioRef.current.pause();
    if (sampleAudioRef.current && !sampleAudioRef.current.paused) sampleAudioRef.current.pause();
    setIsPlayingMain(false);
    setSamplePlayingId(null);
  };

  const handleSelectGender = (gender: VoiceGender) => {
    setUseCustomPersona(false);
    setActivePersonaId('');
    setSelectedGender(gender);
    const list = gender === 'Male' ? MALE_VOICE_PRESETS : FEMALE_VOICE_PRESETS;
    if (!list.some((v) => v.id === selectedVoiceId)) {
      setSelectedVoiceId(list[0].id);
      setSelectedStyle(list[0].defaultStyle);
    }
  };

  const handlePreviewPreset = async (voiceId: VoicePresetId) => {
    const preset = getVoicePresetById(voiceId);
    setErrorMsg('');
    setQuotaError(false);

    if (samplePlayingId === voiceId) {
      stopAll();
      return;
    }
    stopAll();
    setPreviewingId(voiceId);
    try {
      const res = await fetch('/api/ai/voice-preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          voiceId: preset.id,
          gender: preset.gender,
          style: selectedStyle,
          model: ttsModel,
        }),
      });
      const data = await parseApiJsonSafe<{
        audioBase64?: string;
        mimeType?: string;
        cached?: boolean;
        error?: string;
      }>(res, 'Voice Preview');

      if (!res.ok || !data.audioBase64) {
        if (res.status === 429) setQuotaError(true);
        setErrorMsg(data.error || 'Could not preview voice.');
        return;
      }

      const dataUrl = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
      if (sampleAudioRef.current) {
        sampleAudioRef.current.src = dataUrl;
        await sampleAudioRef.current.play();
        setSamplePlayingId(voiceId);
        setStatusMsg(
          `Playing ${preset.label} preview${data.cached ? ' (cached — 0 quota used)' : ''}.`
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Preview request failed.');
    } finally {
      setPreviewingId(null);
    }
  };

  const handlePreviewCustomPersona = async () => {
    if (!designPrompt.trim()) {
      setErrorMsg('Describe the voice style you want to design first.');
      return;
    }
    setErrorMsg('');
    setQuotaError(false);
    stopAll();
    setPreviewingId('custom-design');
    try {
      const res = await fetch('/api/ai/voice-preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gender: designGender,
          style: selectedStyle,
          model: ttsModel,
          baseGeminiVoice: designBaseVoice,
          customVoicePrompt: designPrompt.trim(),
        }),
      });
      const data = await parseApiJsonSafe<{
        audioBase64?: string;
        mimeType?: string;
        cached?: boolean;
        error?: string;
      }>(res, 'Voice Design Preview');

      if (!res.ok || !data.audioBase64) {
        if (res.status === 429) setQuotaError(true);
        setErrorMsg(data.error || 'Could not preview designed voice.');
        return;
      }

      const dataUrl = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
      if (sampleAudioRef.current) {
        sampleAudioRef.current.src = dataUrl;
        await sampleAudioRef.current.play();
        setSamplePlayingId('custom-design');
        setStatusMsg(
          `Playing custom persona preview on base voice ${designBaseVoice}${data.cached ? ' (cached)' : ''}.`
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Custom voice preview failed.');
    } finally {
      setPreviewingId(null);
    }
  };

  const handleSaveCustomPersona = async () => {
    if (!designName.trim() || !designPrompt.trim()) {
      setErrorMsg('Enter both a persona name and a natural-language voice description to save.');
      return;
    }
    const persona: DesignedVoicePersona = {
      id: crypto.randomUUID(),
      name: designName.trim().slice(0, 80),
      gender: designGender,
      baseGeminiVoice: designBaseVoice,
      styleDescription: designPrompt.trim().slice(0, 420),
      defaultStyle: selectedStyle,
      createdAt: new Date().toISOString(),
    };
    await onSavePersona(persona);
    setUseCustomPersona(true);
    setActivePersonaId(persona.id);
    setStatusMsg(`Saved custom voice persona "${persona.name}" (base: ${persona.baseGeminiVoice}).`);
  };

  const handleCreateVoice = async () => {
    setErrorMsg('');
    setQuotaError(false);
    setStatusMsg('');
    stopAll();

    const trimmed = scriptText.trim();
    if (!trimmed) {
      setErrorMsg('Please enter Hindi, Hinglish, or English text to generate speech.');
      return;
    }

    setIsGenerating(true);
    try {
      const activeCustomPrompt =
        useCustomPersona && designPrompt.trim().length > 0 ? designPrompt.trim() : '';

      const res = await fetch('/api/ai/voiceover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: trimmed,
          model: ttsModel,
          languageHint: language === 'english' ? 'en-IN' : 'hi-IN',
          voiceId: activeCustomPrompt ? undefined : selectedVoiceId,
          gender: activeCustomPrompt ? designGender : activePreset.gender,
          style: selectedStyle,
          speed: Math.min(1.4, Math.max(0.75, speed)),
          pitch,
          customVoicePrompt: activeCustomPrompt || undefined,
          baseGeminiVoice: activeCustomPrompt ? designBaseVoice : undefined,
        }),
      });

      const data = await parseApiJsonSafe<{
        audioBase64?: string;
        mimeType?: string;
        voiceLabel?: string;
        modelUsed?: string;
        durationSec?: number;
        error?: string;
      }>(res, 'AI Voice Studio');

      if (!res.ok || !data.audioBase64) {
        if (res.status === 429) setQuotaError(true);
        setErrorMsg(data.error || 'Voice generation failed.');
        return;
      }

      const dataUrl = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
      const dur = await measureAudioDurationSec(dataUrl).catch(() => data.durationSec || 0);
      if (dur < 0.2) {
        setErrorMsg('Returned audio track was empty. Please retry.');
        return;
      }

      setAudioDataUrl(dataUrl);
      setAudioLabel(data.voiceLabel || activePreset.label);
      setAudioDurationSec(dur);
      setModelUsedLabel(data.modelUsed || ttsModel);
      setMainCurrentTime(0);
      setStatusMsg(
        `Generated ${dur}s audio using ${data.voiceLabel || activePreset.label} (${data.modelUsed || ttsModel}).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Network error while generating voice.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePlayPauseMain = async () => {
    const audio = mainAudioRef.current;
    if (!audio || !audioDataUrl) return;
    if (isPlayingMain) {
      audio.pause();
      setIsPlayingMain(false);
    } else {
      sampleAudioRef.current?.pause();
      setSamplePlayingId(null);
      audio.playbackRate = speed;
      await audio.play().catch(() => setErrorMsg('Browser could not play this audio.'));
      setIsPlayingMain(true);
    }
  };

  const handleDownloadMp3 = async () => {
    if (!audioDataUrl) return;
    setIsDownloadingMp3(true);
    setErrorMsg('');
    try {
      const res = await downloadDataUrlAsMp3(
        audioDataUrl,
        title.trim() || `reelsuno-${activePreset.id}`,
        speed
      );
      setStatusMsg(`Downloaded MP3 (${Math.round(res.sizeBytes / 1024)} KB).`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `${err.message} You can download WAV instead.`
          : 'MP3 conversion failed.'
      );
    } finally {
      setIsDownloadingMp3(false);
    }
  };

  const handleDownloadWav = () => {
    if (!audioDataUrl) return;
    downloadDataUrlAsWav(audioDataUrl, title.trim() || `reelsuno-${activePreset.id}`);
    setStatusMsg('Downloaded lossless WAV audio.');
  };

  const handleSaveCurrentTextProject = async () => {
    if (!scriptText.trim()) {
      setErrorMsg('Enter text before saving a Voice Studio project.');
      return;
    }
    const item: NarrationProjectItem = {
      id: crypto.randomUUID(),
      mode: 'text',
      title: title.trim() || `${activePreset.label} Script`,
      scriptText: scriptText.trim(),
      language,
      voiceId: useCustomPersona ? 'custom-design' : selectedVoiceId,
      voiceLabel: useCustomPersona ? designName || 'Custom Persona' : activePreset.label,
      customVoicePrompt: useCustomPersona ? designPrompt : undefined,
      baseGeminiVoice: useCustomPersona ? designBaseVoice : activePreset.geminiVoice,
      gender: useCustomPersona ? designGender : activePreset.gender,
      style: selectedStyle,
      ttsModel,
      speed,
      pitch,
      removeOriginalAudio: true,
      voiceVolume: 100,
      musicEnabled: false,
      musicVolume: 20,
      voiceStartSec: 0,
      fadeInSec: 0.2,
      fadeOutSec: 0.4,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await onSaveNarrationProject(item);
    setStatusMsg('Saved script and voice settings to your projects.');
  };

  const handleReopenProject = (proj: NarrationProjectItem) => {
    if (proj.mode === 'video') {
      setReopenedVideoProject(proj);
      setMode('video');
      return;
    }
    setMode('text');
    setTitle(proj.title);
    setScriptText(proj.scriptText);
    setLanguage(proj.language);
    setSelectedGender(proj.gender);
    if (proj.voiceId !== 'custom-design') {
      setUseCustomPersona(false);
      setSelectedVoiceId(proj.voiceId);
    } else if (proj.customVoicePrompt) {
      setUseCustomPersona(true);
      setShowVoiceDesigner(true);
      setDesignName(proj.voiceLabel);
      setDesignPrompt(proj.customVoicePrompt);
      if (proj.baseGeminiVoice) setDesignBaseVoice(proj.baseGeminiVoice);
      setDesignGender(proj.gender);
    }
    setSelectedStyle(proj.style);
    setTtsModel(proj.ttsModel);
    setSpeed(proj.speed);
    setPitch(proj.pitch);
    setStatusMsg(`Loaded saved project "${proj.title}".`);
  };

  return (
    <div className="space-y-6 min-w-0">
      {/* Studio Header & Mode Switcher */}
      <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-[#19112b] via-[#120d1d] to-[#1a131c] border border-amber-300/20 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="text-[11px] font-semibold tracking-wide text-amber-300 uppercase">
            ReelSuno · AI Voice & Video Narration Studio
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-white font-display">
            AI Voice Studio · असली आवाज़ स्टूडियो
          </h1>
          {showHindiTips && (
            <p className="text-xs sm:text-sm text-zinc-400">
              7 पुरुष और 7 महिला आवाज़ों में Hindi, Hinglish या English वॉइसओवर बनाएँ — या किसी वीडियो की पुरानी आवाज़ हटाकर नई AI आवाज़ जोड़ें।
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5 bg-[#0c0814] p-1.5 rounded-xl border border-violet-300/18 shrink-0">
          <button
            type="button"
            onClick={() => setMode('text')}
            className={`min-h-[42px] px-4 py-2 rounded-lg inline-flex items-center justify-center gap-2 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              mode === 'text'
                ? 'bg-gradient-to-r from-violet-600 to-pink-600 text-white'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Mic2 className="w-4 h-4" />
            <span>Text to Voice</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('video')}
            className={`min-h-[42px] px-4 py-2 rounded-lg inline-flex items-center justify-center gap-2 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              mode === 'video'
                ? 'bg-gradient-to-r from-violet-600 via-pink-600 to-amber-500 text-white'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Film className="w-4 h-4" />
            <span>Video to AI Voice</span>
          </button>
        </div>
      </div>

      {mode === 'video' ? (
        <VideoToVoicePanel
          serverStatus={serverStatus}
          showHindiTips={showHindiTips}
          savedPersonas={savedPersonas}
          initialProject={reopenedVideoProject}
          onSaveAudioToLibrary={onSaveAudioToLibrary}
          onSaveNarrationProject={onSaveNarrationProject}
        />
      ) : (
        <div className="space-y-6 min-w-0">
          {/* Free-Tier & Server Status Bar */}
          <div className="p-3.5 rounded-xl bg-[#161024] border border-violet-300/14 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="text-zinc-300">
              <strong className="text-white">Gemini TTS Status:</strong>{' '}
              <span className={serverStatus.ttsConfigured ? 'text-emerald-300' : 'text-amber-300'}>
                {serverStatus.ttsConfigured
                  ? 'Active (14 Studio Voices + Voice Design · hi-IN / en-IN)'
                  : 'GEMINI_API_KEY missing on server'}
              </span>
            </div>
            <span className="text-zinc-500">
              Free-tier previews are cached to save quota ·{' '}
              {serverStatus.mp3EncoderAvailable ? 'MP3 + WAV Export' : 'WAV Export'}
            </span>
          </div>

          {/* 1. Text Editor */}
          <div className="p-4 sm:p-5 rounded-xl bg-[#150f23] border border-violet-300/15 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-white">
                1. Exact Spoken Script · अपना टेक्स्ट लिखें
              </h2>
              <div className="flex items-center gap-1 bg-[#0d0915] p-1 rounded-lg border border-violet-300/12">
                {(['hindi', 'hinglish', 'english'] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={`px-3 py-1 rounded text-[11px] font-medium capitalize cursor-pointer ${
                      language === lang
                        ? 'bg-violet-600 text-white'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>

            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title (optional, e.g., Midnight Shayari Voiceover)"
              className="w-full min-h-[40px] px-3.5 rounded-lg bg-[#0d0915] border border-violet-300/15 text-xs text-white"
            />

            <textarea
              value={scriptText}
              onChange={(e) => setScriptText(e.target.value)}
              rows={5}
              placeholder="यहाँ अपनी असली Hindi Shayari, Hinglish लाइनें, या English स्क्रिप्ट लिखें... जो आप लिखेंगे वही बिल्कुल हू-ब-हू बोला जाएगा।"
              className="w-full p-4 rounded-xl bg-[#0d0915] border border-violet-300/18 text-sm sm:text-base text-zinc-100 leading-relaxed focus:outline-none focus:border-amber-300/60"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400">
              <span>Your exact text is spoken verbatim (never silently rewritten).</span>
              <span className="font-mono-num">
                {scriptText.length} / 2800 chars · {wordCount} words · ~{estimatedDurSec}s
              </span>
            </div>
          </div>

          {/* 2. 7 Male + 7 Female Voices + Voice Design */}
          <div className="p-4 sm:p-5 rounded-xl bg-[#150f23] border border-violet-300/15 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  2. Select Voice · आवाज़ चुनें ({selectedGender === 'Male' ? '7 Male' : '7 Female'})
                </h2>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  All voices use verified Gemini TTS speaker IDs with cached previews.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="grid grid-cols-2 gap-1 bg-[#0d0915] p-1 rounded-xl border border-violet-300/12">
                  {(['Male', 'Female'] as VoiceGender[]).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => handleSelectGender(g)}
                      className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold cursor-pointer ${
                        !useCustomPersona && selectedGender === g
                          ? 'bg-gradient-to-r from-violet-600 to-pink-600 text-white'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {g === 'Male' ? 'Male (7)' : 'Female (7)'}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setShowVoiceDesigner((s) => !s)}
                  className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    showVoiceDesigner || useCustomPersona
                      ? 'bg-amber-500/18 border-amber-300/50 text-amber-100'
                      : 'bg-[#0d0915] border-violet-300/18 text-zinc-300 hover:text-white'
                  }`}
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>Voice Design</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
              {voiceList.map((preset) => {
                const isSelected = !useCustomPersona && selectedVoiceId === preset.id;
                const isPrevLoad = previewingId === preset.id;
                const isPrevPlay = samplePlayingId === preset.id;

                return (
                  <div
                    key={preset.id}
                    onClick={() => {
                      setUseCustomPersona(false);
                      setActivePersonaId('');
                      setSelectedVoiceId(preset.id);
                      setSelectedStyle(preset.defaultStyle);
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setUseCustomPersona(false);
                        setSelectedVoiceId(preset.id);
                      }
                    }}
                    className={`p-3.5 rounded-xl border flex items-start justify-between gap-2.5 cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-gradient-to-br from-violet-600/22 to-amber-500/10 border-amber-300/60'
                        : 'bg-[#0e0a17] border-violet-300/12 hover:border-violet-300/30'
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-xs font-semibold text-white truncate">
                        {preset.label}
                      </div>
                      <div className="text-[11px] text-violet-300 truncate">
                        {preset.labelHindi}
                      </div>
                      <div className="text-[10px] text-zinc-500 leading-snug line-clamp-2">
                        {preset.description}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handlePreviewPreset(preset.id);
                      }}
                      disabled={isPrevLoad}
                      title={`Preview Voice (${preset.label})`}
                      aria-label={`Preview ${preset.label}`}
                      className={`min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-lg border text-xs shrink-0 cursor-pointer ${
                        isPrevPlay
                          ? 'bg-pink-600 border-pink-400 text-white'
                          : 'bg-[#181229] border-violet-300/20 text-zinc-200 hover:bg-violet-500/25'
                      } disabled:opacity-50`}
                    >
                      {isPrevLoad ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : isPrevPlay ? (
                        <Square className="w-3 h-3" />
                      ) : (
                        <Play className="w-3 h-3" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Voice Design Panel (honest natural-language style persona on verified base voice) */}
            {showVoiceDesigner && (
              <div className="p-4 rounded-xl bg-[#0e0a17] border border-amber-300/30 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-amber-200 inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    Voice Design · Custom Voice Persona
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useCustomPersona}
                      onChange={(e) => setUseCustomPersona(e.target.checked)}
                      className="accent-amber-400 w-3.5 h-3.5"
                    />
                    <span>Use custom persona for generation</span>
                  </label>
                </div>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  Gemini TTS requires a verified base speaker ID in <code className="text-zinc-300">speech_config</code>. Describe your desired voice tone below — it combines your natural-language direction with the selected base voice and saves locally/in Firestore for reuse.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    value={designName}
                    onChange={(e) => setDesignName(e.target.value)}
                    placeholder="Persona name (e.g., Late-Night RJ)"
                    className="min-h-[38px] px-3 rounded-lg bg-[#150f23] border border-violet-300/18 text-xs text-white"
                  />
                  <select
                    value={designBaseVoice}
                    onChange={(e) => {
                      const v = e.target.value as VerifiedGeminiVoice;
                      setDesignBaseVoice(v);
                      const match = VERIFIED_GEMINI_VOICES.find((x) => x.voice === v);
                      if (match) setDesignGender(match.gender);
                    }}
                    className="min-h-[38px] px-3 rounded-lg bg-[#150f23] border border-violet-300/18 text-xs text-white"
                  >
                    {VERIFIED_GEMINI_VOICES.map((v) => (
                      <option key={v.voice} value={v.voice}>
                        {v.voice} ({v.gender} · {v.toneHint})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handlePreviewCustomPersona}
                    disabled={previewingId === 'custom-design'}
                    className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 rounded-lg border border-amber-300/35 bg-amber-500/12 hover:bg-amber-500/20 text-amber-100 text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Preview Persona</span>
                  </button>
                </div>

                <textarea
                  value={designPrompt}
                  onChange={(e) => setDesignPrompt(e.target.value)}
                  rows={2}
                  placeholder="Describe voice tone, age, warmth, pacing (e.g., Warm slightly husky Indian radio host speaking softly with poetic pauses)..."
                  className="w-full p-3 rounded-lg bg-[#150f23] border border-violet-300/18 text-xs text-zinc-100"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleSaveCustomPersona}
                    className="min-h-[36px] inline-flex items-center gap-1.5 px-3.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-300/40 text-amber-100 text-xs font-semibold cursor-pointer"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    <span>Save Persona</span>
                  </button>

                  {savedPersonas.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {savedPersonas.map((p) => (
                        <div
                          key={p.id}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] ${
                            activePersonaId === p.id && useCustomPersona
                              ? 'bg-amber-500/20 border-amber-300/50 text-amber-100'
                              : 'bg-[#150f23] border-violet-300/15 text-zinc-300'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setActivePersonaId(p.id);
                              setUseCustomPersona(true);
                              setDesignName(p.name);
                              setDesignGender(p.gender);
                              setDesignBaseVoice(p.baseGeminiVoice);
                              setDesignPrompt(p.styleDescription);
                              setSelectedStyle(p.defaultStyle);
                            }}
                            className="cursor-pointer hover:text-white"
                          >
                            {p.name}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeletePersona(p.id)}
                            aria-label={`Delete persona ${p.name}`}
                            className="text-zinc-500 hover:text-rose-400 cursor-pointer"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Speech Style, Model, Speed & Pitch Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-violet-300/10">
              <div>
                <label className="block text-[11px] font-medium text-zinc-300 mb-1.5">
                  Delivery Style · अंदाज़
                </label>
                <select
                  value={selectedStyle}
                  onChange={(e) => setSelectedStyle(e.target.value as VoiceStyle)}
                  className="w-full min-h-[40px] px-3 rounded-lg bg-[#0d0915] border border-violet-300/18 text-xs text-white"
                >
                  {STUDIO_SPEECH_STYLES.map((st) => (
                    <option key={st.style} value={st.style}>
                      {st.label} · {st.labelHindi}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-zinc-300 mb-1.5">
                  TTS Model · मॉडल
                </label>
                <select
                  value={ttsModel}
                  onChange={(e) => setTtsModel(e.target.value as TtsModelId)}
                  className="w-full min-h-[40px] px-3 rounded-lg bg-[#0d0915] border border-violet-300/18 text-xs text-white"
                >
                  {TTS_MODEL_OPTIONS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-zinc-300 mb-1.5">
                  <span>Speed · गति</span>
                  <span className="font-mono-num text-violet-300">{speed.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.75}
                  max={1.4}
                  step={0.05}
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                  className="w-full accent-violet-500 mt-1"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-zinc-300 mb-1.5">
                  <span>Pitch · सुर</span>
                  <span className="font-mono-num text-amber-300">
                    {pitch > 0 ? `+${pitch}` : pitch} st
                  </span>
                </div>
                <input
                  type="range"
                  min={-4}
                  max={4}
                  step={1}
                  value={pitch}
                  onChange={(e) => setPitch(Number(e.target.value))}
                  className="w-full accent-amber-400 mt-1"
                />
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleCreateVoice}
                disabled={isGenerating}
                className="min-h-[46px] inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 via-pink-600 to-amber-500 hover:brightness-110 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${isGenerating ? 'animate-spin' : ''}`} />
                <span>{isGenerating ? 'Generating Voice...' : 'Create Voice'}</span>
              </button>

              {!useCustomPersona && (
                <button
                  type="button"
                  onClick={() => handlePreviewPreset(selectedVoiceId)}
                  disabled={previewingId === selectedVoiceId}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-violet-300/20 bg-[#0d0915] hover:bg-violet-500/15 text-zinc-200 text-xs font-semibold cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Preview Voice</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleSaveCurrentTextProject}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-violet-300/20 bg-[#0d0915] hover:bg-violet-500/15 text-zinc-200 text-xs font-medium cursor-pointer"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                <span>Save Script</span>
              </button>
            </div>

            {errorMsg && (
              <div
                className={`p-3 rounded-xl border text-xs leading-relaxed ${
                  quotaError
                    ? 'bg-amber-950/40 border-amber-400/40 text-amber-200'
                    : 'bg-rose-950/40 border-rose-500/35 text-rose-200'
                }`}
              >
                {errorMsg}
              </div>
            )}
            {statusMsg && !errorMsg && <p className="text-xs text-emerald-300">{statusMsg}</p>}
          </div>

          {/* 3. Audio Player + Waveform Progress Indicator */}
          {audioDataUrl && (
            <div className="p-5 rounded-xl bg-gradient-to-br from-[#171128] to-[#120d1d] border border-amber-300/28 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="text-zinc-400">Generated Voice:</span>{' '}
                  <span className="font-semibold text-white">{audioLabel}</span>
                  <span className="ml-2 text-amber-300 font-mono-num">
                    ({audioDurationSec.toFixed(1)}s)
                  </span>
                </div>
                <span className="text-[11px] text-zinc-500 font-mono-num">{modelUsedLabel}</span>
              </div>

              {/* Waveform Visual Progress Bar */}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handlePlayPauseMain}
                  className="w-11 h-11 rounded-full bg-gradient-to-r from-violet-600 to-pink-600 hover:brightness-110 inline-flex items-center justify-center text-white shrink-0 cursor-pointer"
                  aria-label={isPlayingMain ? 'Pause voiceover' : 'Play voiceover'}
                >
                  {isPlayingMain ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (mainAudioRef.current) {
                      mainAudioRef.current.currentTime = 0;
                      setMainCurrentTime(0);
                      mainAudioRef.current.play().catch(() => undefined);
                      setIsPlayingMain(true);
                    }
                  }}
                  className="w-9 h-9 rounded-lg border border-violet-300/20 bg-[#0d0915] hover:bg-violet-500/15 inline-flex items-center justify-center text-zinc-200 shrink-0 cursor-pointer"
                  aria-label="Replay voiceover"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>

                <div
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                    const nextTime = ratio * audioDurationSec;
                    setMainCurrentTime(nextTime);
                    if (mainAudioRef.current) mainAudioRef.current.currentTime = nextTime;
                  }}
                  className="flex-1 h-12 flex items-center gap-1 cursor-pointer select-none px-1"
                >
                  {WAVEFORM_BARS.map((heightPct, idx) => {
                    const barRatio = (idx + 1) / WAVEFORM_BARS.length;
                    const played = barRatio <= progressRatio;
                    return (
                      <div
                        key={idx}
                        style={{ height: `${Math.max(18, heightPct)}%` }}
                        className={`flex-1 rounded-full transition-colors ${
                          played
                            ? 'bg-gradient-to-t from-violet-500 via-pink-500 to-amber-300'
                            : 'bg-violet-300/20 hover:bg-violet-300/35'
                        }`}
                      />
                    );
                  })}
                </div>

                <span className="text-[11px] font-mono-num text-zinc-300 whitespace-nowrap shrink-0">
                  {fmtTime(mainCurrentTime)} / {fmtTime(audioDurationSec)}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-violet-300/10">
                <button
                  type="button"
                  onClick={handleDownloadMp3}
                  disabled={isDownloadingMp3}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isDownloadingMp3 ? 'Converting...' : 'Download MP3'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadWav}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-violet-300/20 bg-[#0d0915] hover:bg-violet-500/15 text-zinc-200 text-xs font-medium cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download WAV</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await onSaveAudioToLibrary({
                      id: crypto.randomUUID(),
                      title: title.trim() || `${audioLabel} Voiceover`,
                      shayariText: scriptText.trim(),
                      voiceId: useCustomPersona ? 'custom-design' : selectedVoiceId,
                      voiceLabel: audioLabel,
                      gender: useCustomPersona ? designGender : activePreset.gender,
                      style: selectedStyle,
                      speed,
                      pitch,
                      durationSec: audioDurationSec,
                      mimeType: 'audio/wav',
                      audioDataUrl,
                      createdAt: new Date().toISOString(),
                    });
                    setStatusMsg('Saved voiceover to My Audio library.');
                  }}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-emerald-400/25 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-200 text-xs font-medium cursor-pointer"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>Save to My Audio</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSendAudioToReelCreator({
                      title: title.trim() || 'AI Voiceover Reel',
                      scriptText: scriptText.trim(),
                      audioDataUrl,
                      voiceLabel: audioLabel,
                      voiceId: useCustomPersona ? undefined : selectedVoiceId,
                      gender: useCustomPersona ? designGender : activePreset.gender,
                      style: selectedStyle,
                      speed,
                      pitch,
                      durationSec: audioDurationSec,
                    })
                  }
                  className="min-h-[38px] ml-auto inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-gradient-to-r from-amber-500/90 to-pink-600 text-white text-xs font-semibold cursor-pointer"
                >
                  <Film className="w-3.5 h-3.5" />
                  <span>Use in Reel Creator</span>
                </button>
              </div>
              {onVoiceFeedback && (
                <div className="pt-2">
                  <VoiceFeedbackBar
                    compact
                    onSubmitFeedback={onVoiceFeedback}
                    providerUsed="gemini"
                    voiceId={useCustomPersona ? designBaseVoice : selectedVoiceId}
                    emotionId={selectedStyle.toLowerCase()}
                    contextLabel={`AI Voice Studio: ${audioLabel || 'Generated voice'}`}
                    learningEnabled={learningEnabled}
                  />
                </div>
              )}
            </div>
          )}

          {/* Hidden Audio Elements */}
          <audio
            ref={mainAudioRef}
            src={audioDataUrl || undefined}
            onTimeUpdate={(e) => setMainCurrentTime(e.currentTarget.currentTime)}
            onEnded={() => setIsPlayingMain(false)}
            className="hidden"
          />
          <audio
            ref={sampleAudioRef}
            onEnded={() => setSamplePlayingId(null)}
            className="hidden"
          />
        </div>
      )}

      {/* Saved AI Voice Studio & Video Narration Projects */}
      {narrationProjects.length > 0 && (
        <div className="p-4 sm:p-5 rounded-xl bg-[#120d1d] border border-violet-300/14 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5">
              <FolderOpen className="w-4 h-4 text-amber-300" />
              Saved Voice Studio Projects ({narrationProjects.length})
            </h3>
            <span className="text-[10px] text-zinc-500">Scripts & settings only</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {narrationProjects.slice(0, 9).map((proj) => (
              <div
                key={proj.id}
                className="p-3 rounded-xl bg-[#161024] border border-violet-300/12 flex flex-col justify-between gap-2"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white truncate">{proj.title}</span>
                    <span className="text-[10px] uppercase text-amber-300 shrink-0">
                      {proj.mode}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 line-clamp-2">{proj.scriptText}</p>
                  <div className="text-[10px] text-zinc-500">
                    {proj.voiceLabel} · {proj.language}
                  </div>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleReopenProject(proj)}
                    className="flex-1 min-h-[32px] rounded-lg bg-violet-600/25 hover:bg-violet-600/40 text-violet-100 text-[11px] font-medium cursor-pointer"
                  >
                    Reopen
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteNarrationProject(proj.id)}
                    aria-label={`Delete ${proj.title}`}
                    className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg border border-rose-400/20 text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
