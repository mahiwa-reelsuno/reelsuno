import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  CheckCircle2,
  Download,
  Film,
  Music2,
  Play,
  RefreshCw,
  Scissors,
  Sparkles,
  Square,
  Upload,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import type {
  DesignedVoicePersona,
  NarrationProjectItem,
  SavedAudioItem,
  ServerCapabilityStatus,
  TtsModelId,
  VerifiedGeminiVoice,
  VideoAnalysisResult,
  VoiceGender,
  VoicePresetId,
  VoiceStyle,
} from '../../types/reel';
import {
  FEMALE_VOICE_PRESETS,
  MALE_VOICE_PRESETS,
  STUDIO_SPEECH_STYLES,
  TTS_MODEL_OPTIONS,
  getVoicePresetById,
  parseApiJsonSafe,
} from '../../lib/voiceCatalog';
import {
  ROYALTY_FREE_LIBRARY,
  audioBufferToWavBytes,
  synthesizeLibraryMusicBuffer,
} from '../../lib/musicEngine';
import { measureAudioDurationSec } from '../../lib/audioMixer';
import { formatBytes } from '../../lib/storageDb';
import { VideoTimelineEditor } from '../video/VideoTimelineEditor';

interface VideoToVoicePanelProps {
  serverStatus: ServerCapabilityStatus;
  showHindiTips: boolean;
  savedPersonas: DesignedVoicePersona[];
  initialProject?: NarrationProjectItem | null;
  onSaveAudioToLibrary: (item: SavedAudioItem) => Promise<void>;
  onSaveNarrationProject: (item: NarrationProjectItem) => Promise<void>;
}

interface RenderedVideoResponse {
  renderId: string;
  videoUrl: string;
  downloadUrl: string;
  filename: string;
  fileSizeBytes: number;
  durationSec: number;
  width: number;
  height: number;
  fps: number;
  videoCodec: string;
  audioCodec: string;
  appliedSpeed: number;
  originalAudioRemoved: boolean;
  voiceStartSec: number;
  effectiveVoiceDurationSec: number;
  expiresInMinutes: number;
}

function dataUrlToBlob(dataUrl: string): Blob {
  const commaIdx = dataUrl.indexOf(',');
  const header = commaIdx >= 0 ? dataUrl.slice(0, commaIdx) : '';
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const mimeMatch = header.match(/data:([^;]+)/);
  const mime = mimeMatch ? mimeMatch[1] : 'audio/wav';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export const VideoToVoicePanel: React.FC<VideoToVoicePanelProps> = ({
  serverStatus,
  showHindiTips,
  savedPersonas,
  initialProject,
  onSaveAudioToLibrary,
  onSaveNarrationProject,
}) => {
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const musicInputRef = useRef<HTMLInputElement | null>(null);
  const sourceVideoRef = useRef<HTMLVideoElement | null>(null);
  const mixVoiceAudioRef = useRef<HTMLAudioElement | null>(null);
  const mixMusicAudioRef = useRef<HTMLAudioElement | null>(null);
  const sampleAudioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string>('');
  const musicUrlRef = useRef<string>('');

  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string>('');
  const [videoDurationSec, setVideoDurationSec] = useState<number>(0);
  const [videoDims, setVideoDims] = useState<{ width: number; height: number } | null>(null);
  const [videoCurrentTime, setVideoCurrentTime] = useState<number>(0);

  const [title, setTitle] = useState<string>(initialProject?.title || '');
  const [userHint, setUserHint] = useState<string>('');
  const [scriptLanguage, setScriptLanguage] = useState<'hindi' | 'hinglish' | 'english'>(
    initialProject?.language || 'hindi'
  );
  const [scriptText, setScriptText] = useState<string>(initialProject?.scriptText || '');
  const [keepManualScript, setKeepManualScript] = useState<boolean>(false);

  const [analysis, setAnalysis] = useState<VideoAnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isGeneratingScript, setIsGeneratingScript] = useState(false);

  // Voice settings
  const [selectedGender, setSelectedGender] = useState<VoiceGender>(
    initialProject?.gender || 'Male'
  );
  const [selectedVoiceId, setSelectedVoiceId] = useState<VoicePresetId>(
    initialProject?.voiceId && initialProject.voiceId !== 'custom-design'
      ? initialProject.voiceId
      : 'male-storytelling'
  );
  const [activePersonaId, setActivePersonaId] = useState<string>('');
  const [selectedStyle, setSelectedStyle] = useState<VoiceStyle>(
    initialProject?.style || 'Natural'
  );
  const [ttsModel, setTtsModel] = useState<TtsModelId>(
    initialProject?.ttsModel || 'gemini-3.8-flash-lite-tts'
  );
  const [voiceSpeed, setVoiceSpeed] = useState<number>(initialProject?.speed || 1);
  const [voicePitch, setVoicePitch] = useState<number>(initialProject?.pitch || 0);

  // Generated voice state
  const [voiceDataUrl, setVoiceDataUrl] = useState<string>('');
  const [voiceDurationSec, setVoiceDurationSec] = useState<number>(0);
  const [voiceLabelUsed, setVoiceLabelUsed] = useState<string>('');
  const [isGeneratingVoice, setIsGeneratingVoice] = useState(false);
  const [previewingVoiceId, setPreviewingVoiceId] = useState<string | null>(null);
  const [samplePlayingId, setSamplePlayingId] = useState<string | null>(null);

  // Audio replacement & mix controls (original audio REMOVED by default!)
  const [removeOriginalAudio, setRemoveOriginalAudio] = useState<boolean>(
    initialProject?.removeOriginalAudio !== false
  );
  const [voiceVolume, setVoiceVolume] = useState<number>(initialProject?.voiceVolume ?? 100);
  const [musicEnabled, setMusicEnabled] = useState<boolean>(initialProject?.musicEnabled ?? false);
  const [musicSourceMode, setMusicSourceMode] = useState<'library' | 'upload'>('library');
  const [selectedMusicTrackId, setSelectedMusicTrackId] = useState<string>(
    initialProject?.musicTrackId || ROYALTY_FREE_LIBRARY[0].id
  );
  const [uploadedMusicFile, setUploadedMusicFile] = useState<File | null>(null);
  const [uploadedMusicPreviewUrl, setUploadedMusicPreviewUrl] = useState<string>('');
  const [musicVolume, setMusicVolume] = useState<number>(initialProject?.musicVolume ?? 22);
  const [voiceStartSec, setVoiceStartSec] = useState<number>(initialProject?.voiceStartSec ?? 0);
  const [fadeInSec, setFadeInSec] = useState<number>(initialProject?.fadeInSec ?? 0.25);
  const [fadeOutSec, setFadeOutSec] = useState<number>(initialProject?.fadeOutSec ?? 0.5);
  const [autoFitSpeed, setAutoFitSpeed] = useState<boolean>(true);

  const [isPreviewingMix, setIsPreviewingMix] = useState<boolean>(false);
  const [isRendering, setIsRendering] = useState<boolean>(false);
  const [renderedVideo, setRenderedVideo] = useState<RenderedVideoResponse | null>(null);

  const [statusMsg, setStatusMsg] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [quotaError, setQuotaError] = useState<boolean>(false);

  // Restore saved metadata when user reopens a narration project
  useEffect(() => {
    if (!initialProject || initialProject.mode !== 'video') return;
    setTitle(initialProject.title);
    setScriptText(initialProject.scriptText);
    setScriptLanguage(initialProject.language);
    setSelectedGender(initialProject.gender);
    if (initialProject.voiceId !== 'custom-design') {
      setSelectedVoiceId(initialProject.voiceId);
    }
    setSelectedStyle(initialProject.style);
    setTtsModel(initialProject.ttsModel);
    setVoiceSpeed(initialProject.speed);
    setVoicePitch(initialProject.pitch);
    setRemoveOriginalAudio(initialProject.removeOriginalAudio);
    setVoiceVolume(initialProject.voiceVolume);
    setMusicEnabled(initialProject.musicEnabled);
    setMusicVolume(initialProject.musicVolume);
    if (initialProject.musicTrackId) setSelectedMusicTrackId(initialProject.musicTrackId);
    setVoiceStartSec(initialProject.voiceStartSec);
    setFadeInSec(initialProject.fadeInSec);
    setFadeOutSec(initialProject.fadeOutSec);
    setStatusMsg('Restored saved script and audio settings. Re-upload the video file to render.');
  }, [initialProject?.id]);

  // Revoke object URLs on unmount
  useEffect(() => {
    return () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      if (musicUrlRef.current) URL.revokeObjectURL(musicUrlRef.current);
    };
  }, []);

  const voiceList = selectedGender === 'Male' ? MALE_VOICE_PRESETS : FEMALE_VOICE_PRESETS;
  const activePreset = getVoicePresetById(selectedVoiceId);
  const activePersona = savedPersonas.find((p) => p.id === activePersonaId) || null;
  const activeMusicTrack =
    ROYALTY_FREE_LIBRARY.find((t) => t.id === selectedMusicTrackId) || ROYALTY_FREE_LIBRARY[0];

  const maxUploadMb = serverStatus.maxVideoUploadMb || 80;
  const scriptWordCount = scriptText.trim()
    ? scriptText.trim().split(/\s+/).filter(Boolean).length
    : 0;
  const estimatedScriptSec = scriptWordCount > 0 ? scriptWordCount / 2.2 : 0;
  const availableDuration = Math.max(0.5, videoDurationSec - voiceStartSec);
  const effectiveVoiceDur = voiceDurationSec > 0 ? voiceDurationSec / voiceSpeed : 0;
  const voiceOverflows =
    videoDurationSec > 0 && voiceDurationSec > 0 && effectiveVoiceDur > availableDuration + 0.15;

  const stopMixPreview = () => {
    setIsPreviewingMix(false);
    if (sourceVideoRef.current && !sourceVideoRef.current.paused) {
      sourceVideoRef.current.pause();
    }
    if (mixVoiceAudioRef.current && !mixVoiceAudioRef.current.paused) {
      mixVoiceAudioRef.current.pause();
    }
    if (mixMusicAudioRef.current && !mixMusicAudioRef.current.paused) {
      mixMusicAudioRef.current.pause();
    }
  };

  const handleVideoFileSelected = (file: File | undefined) => {
    if (!file) return;
    stopMixPreview();
    setErrorMsg('');
    setQuotaError(false);
    setStatusMsg('');
    setRenderedVideo(null);
    setAnalysis(null);

    const lower = file.name.toLowerCase();
    const okExt = lower.endsWith('.mp4') || lower.endsWith('.mov') || lower.endsWith('.webm');
    if (!okExt && !file.type.startsWith('video/')) {
      setErrorMsg('Please select a valid MP4, MOV, or WebM video file.');
      return;
    }
    if (file.size > maxUploadMb * 1024 * 1024) {
      setErrorMsg(`Video exceeds the ${maxUploadMb} MB upload limit (${formatBytes(file.size)}).`);
      return;
    }

    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    const nextUrl = URL.createObjectURL(file);
    objectUrlRef.current = nextUrl;

    setVideoFile(file);
    setVideoPreviewUrl(nextUrl);
    setVideoCurrentTime(0);
    setVoiceStartSec(0);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, ''));
    }
    setStatusMsg(`Loaded "${file.name}" (${formatBytes(file.size)}). Ready to analyze or replace audio.`);
  };

  const handleMusicUpload = (file: File | undefined) => {
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.mp3') && !lower.endsWith('.wav') && !file.type.startsWith('audio/')) {
      setErrorMsg('Background music must be an MP3 or WAV audio file.');
      return;
    }
    if (musicUrlRef.current) URL.revokeObjectURL(musicUrlRef.current);
    const url = URL.createObjectURL(file);
    musicUrlRef.current = url;
    setUploadedMusicFile(file);
    setUploadedMusicPreviewUrl(url);
    setMusicSourceMode('upload');
    setMusicEnabled(true);
    setStatusMsg(`Background music selected: ${file.name}`);
  };

  const handleAnalyzeVideo = async () => {
    if (!videoFile) {
      setErrorMsg('Please upload a video first.');
      return;
    }
    setErrorMsg('');
    setQuotaError(false);
    setStatusMsg('');
    setIsAnalyzing(true);
    try {
      const formData = new FormData();
      formData.append('video', videoFile);
      if (userHint.trim()) {
        formData.append('userHint', userHint.trim());
      }

      const res = await fetch('/api/video/analyze', {
        method: 'POST',
        body: formData,
      });
      const data = await parseApiJsonSafe<VideoAnalysisResult & { error?: string }>(
        res,
        'Video Analysis'
      );

      if (!res.ok) {
        if (res.status === 429) setQuotaError(true);
        setErrorMsg(data.error || 'Video analysis failed.');
        return;
      }

      setAnalysis(data);
      setVideoDurationSec(data.durationSec);
      setVideoDims({ width: data.width, height: data.height });
      setSelectedGender(data.recommendedVoiceGender);
      const list = data.recommendedVoiceGender === 'Male' ? MALE_VOICE_PRESETS : FEMALE_VOICE_PRESETS;
      setSelectedVoiceId(list[0].id);
      setSelectedStyle(data.recommendedStyle);
      setStatusMsg(
        `Analyzed ${data.durationSec}s video (${data.scenes.length} scenes detected, original audio ${data.hasAudio ? 'found — set to remove' : 'silent'}).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Network error analyzing video.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleGenerateScript = async () => {
    setErrorMsg('');
    setQuotaError(false);
    setStatusMsg('');

    if (keepManualScript && scriptText.trim()) {
      setStatusMsg('Kept your manual script unchanged (uncheck "Keep my own text" to overwrite).');
      return;
    }

    setIsGeneratingScript(true);
    try {
      const res = await fetch('/api/video/generate-script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          analysis,
          language: scriptLanguage,
          targetDurationSec: videoDurationSec || 15,
          style: selectedStyle,
          customTopic: userHint.trim(),
          userDraftOverride: keepManualScript ? scriptText : '',
        }),
      });
      const data = await parseApiJsonSafe<{
        scriptText?: string;
        hookTitle?: string;
        wordCount?: number;
        estimatedSeconds?: number;
        error?: string;
      }>(res, 'Script Generator');

      if (!res.ok || !data.scriptText) {
        if (res.status === 429) setQuotaError(true);
        setErrorMsg(data.error || 'Could not generate narration script.');
        return;
      }

      setScriptText(data.scriptText);
      if (data.hookTitle && !title.trim()) setTitle(data.hookTitle);
      setStatusMsg(
        `Generated ${data.wordCount || 0}-word ${scriptLanguage} script (~${data.estimatedSeconds || 0}s narration). Edit freely below.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not reach script generator API.');
    } finally {
      setIsGeneratingScript(false);
    }
  };

  const handlePreviewVoice = async (voiceId: VoicePresetId) => {
    const preset = getVoicePresetById(voiceId);
    setErrorMsg('');
    setQuotaError(false);

    if (samplePlayingId === voiceId) {
      sampleAudioRef.current?.pause();
      setSamplePlayingId(null);
      return;
    }

    stopMixPreview();
    sampleAudioRef.current?.pause();
    setPreviewingVoiceId(voiceId);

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
        setErrorMsg(data.error || 'Voice preview failed.');
        return;
      }

      const dataUrl = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
      if (sampleAudioRef.current) {
        sampleAudioRef.current.src = dataUrl;
        sampleAudioRef.current.volume = Math.min(1, voiceVolume / 100);
        await sampleAudioRef.current.play();
        setSamplePlayingId(voiceId);
        setStatusMsg(
          `Playing ${preset.label} preview${data.cached ? ' (cached — 0 quota used)' : ''}.`
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to preview voice.');
    } finally {
      setPreviewingVoiceId(null);
    }
  };

  const handleGenerateAiVoice = async () => {
    setErrorMsg('');
    setQuotaError(false);
    setStatusMsg('');
    stopMixPreview();

    const trimmedScript = scriptText.trim();
    if (!trimmedScript) {
      setErrorMsg('Please generate or write your narration script first.');
      return;
    }

    setIsGeneratingVoice(true);
    try {
      const payload: {
        text: string;
        model: TtsModelId;
        languageHint: 'hi-IN' | 'en-IN';
        style: VoiceStyle;
        speed: number;
        pitch: number;
        voiceId: VoicePresetId;
        gender: VoiceGender;
        customVoicePrompt?: string;
        baseGeminiVoice?: VerifiedGeminiVoice;
      } = {
        text: trimmedScript,
        model: ttsModel,
        languageHint: scriptLanguage === 'english' ? 'en-IN' : 'hi-IN',
        style: selectedStyle,
        speed: Math.min(1.4, Math.max(0.75, voiceSpeed)),
        pitch: voicePitch,
        voiceId: selectedVoiceId,
        gender: activePersona ? activePersona.gender : activePreset.gender,
      };

      if (activePersona) {
        payload.customVoicePrompt = activePersona.styleDescription;
        payload.baseGeminiVoice = activePersona.baseGeminiVoice;
      }

      const res = await fetch('/api/ai/voiceover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await parseApiJsonSafe<{
        audioBase64?: string;
        mimeType?: string;
        voiceLabel?: string;
        durationSec?: number;
        modelUsed?: string;
        error?: string;
      }>(res, 'AI Voice Generation');

      if (!res.ok || !data.audioBase64) {
        if (res.status === 429) setQuotaError(true);
        setErrorMsg(data.error || 'Voice generation failed.');
        return;
      }

      const dataUrl = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
      const dur = await measureAudioDurationSec(dataUrl).catch(() => data.durationSec || 0);
      if (dur < 0.2) {
        setErrorMsg('Generated audio track was empty. Please retry.');
        return;
      }

      setVoiceDataUrl(dataUrl);
      setVoiceDurationSec(dur);
      setVoiceLabelUsed(data.voiceLabel || activePreset.label);
      setRenderedVideo(null);
      setStatusMsg(
        `Generated ${dur}s AI narration (${data.voiceLabel || activePreset.label} via ${data.modelUsed || ttsModel}).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Network error generating voice.');
    } finally {
      setIsGeneratingVoice(false);
    }
  };

  const handleToggleMixPreview = async () => {
    const vid = sourceVideoRef.current;
    const vAud = mixVoiceAudioRef.current;
    if (!vid || !vAud || !voiceDataUrl) return;

    if (isPreviewingMix) {
      stopMixPreview();
      return;
    }

    setErrorMsg('');
    vid.muted = removeOriginalAudio;
    vid.volume = removeOriginalAudio ? 0 : 0.35;
    vid.currentTime = 0;
    setVideoCurrentTime(0);

    vAud.src = voiceDataUrl;
    vAud.playbackRate = Math.max(0.5, Math.min(2, voiceSpeed));
    vAud.volume = Math.min(1, voiceVolume / 100);
    vAud.currentTime = 0;

    if (musicEnabled && musicSourceMode === 'upload' && uploadedMusicPreviewUrl && mixMusicAudioRef.current) {
      mixMusicAudioRef.current.src = uploadedMusicPreviewUrl;
      mixMusicAudioRef.current.volume = Math.min(1, musicVolume / 100);
      mixMusicAudioRef.current.currentTime = 0;
    }

    setIsPreviewingMix(true);
    try {
      await vid.play();
      if (voiceStartSec <= 0.05) {
        await vAud.play();
      } else {
        window.setTimeout(() => {
          if (sourceVideoRef.current && !sourceVideoRef.current.paused && mixVoiceAudioRef.current) {
            mixVoiceAudioRef.current.play().catch(() => undefined);
          }
        }, Math.round(voiceStartSec * 1000));
      }
      if (musicEnabled && musicSourceMode === 'upload' && uploadedMusicPreviewUrl && mixMusicAudioRef.current) {
        mixMusicAudioRef.current.play().catch(() => undefined);
      }
    } catch {
      setIsPreviewingMix(false);
      setErrorMsg('Browser blocked synchronized playback. Click the video play button first.');
    }
  };

  const handleRenderFinalVideo = async () => {
    if (!videoFile) {
      setErrorMsg('Please upload a video file first.');
      return;
    }
    if (!voiceDataUrl) {
      setErrorMsg('Please generate an AI voiceover before rendering the final video.');
      return;
    }

    stopMixPreview();
    setErrorMsg('');
    setQuotaError(false);
    setStatusMsg('Preparing audio mix and rendering final MP4 with FFmpeg...');
    setIsRendering(true);

    try {
      const formData = new FormData();
      formData.append('video', videoFile);
      formData.append('voiceAudio', dataUrlToBlob(voiceDataUrl), 'ai-voice.wav');

      if (musicEnabled) {
        if (musicSourceMode === 'upload' && uploadedMusicFile) {
          formData.append('musicAudio', uploadedMusicFile);
        } else {
          // Synthesize selected royalty-free ambient track cleanly to WAV
          const musicDur = Math.max(4, Math.min(180, videoDurationSec || 15));
          const musicBuffer = await synthesizeLibraryMusicBuffer(activeMusicTrack, musicDur);
          const musicWavBytes = audioBufferToWavBytes(musicBuffer);
          formData.append(
            'musicAudio',
            new Blob([musicWavBytes.buffer as ArrayBuffer], { type: 'audio/wav' }),
            'bg-music.wav'
          );
        }
      }

      formData.append('removeOriginalAudio', String(removeOriginalAudio));
      formData.append('voiceVolume', String(voiceVolume));
      formData.append('musicEnabled', String(musicEnabled));
      formData.append('musicVolume', String(musicVolume));
      formData.append('voiceStartSec', String(voiceStartSec));
      formData.append('voiceSpeed', String(voiceSpeed));
      formData.append('fadeInSec', String(fadeInSec));
      formData.append('fadeOutSec', String(fadeOutSec));
      formData.append('autoFitSpeed', String(autoFitSpeed));
      formData.append('outputTitle', title.trim() || 'reelsuno-ai-voice');

      const res = await fetch('/api/video/voiceover-render', {
        method: 'POST',
        body: formData,
      });

      const data = await parseApiJsonSafe<
        RenderedVideoResponse & { error?: string; narrationTooLong?: boolean }
      >(res, 'Video Render');

      if (!res.ok || !data.videoUrl) {
        setErrorMsg(
          data.error || 'FFmpeg could not render the final video. Verify audio length and retry.'
        );
        return;
      }

      setRenderedVideo(data);
      setStatusMsg(
        `Rendered MP4 (${formatBytes(data.fileSizeBytes)}, ${data.durationSec}s, ${data.videoCodec}/${data.audioCodec}${data.originalAudioRemoved ? ' · original audio removed' : ''}).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Video rendering failed.');
    } finally {
      setIsRendering(false);
    }
  };

  const handleSaveProject = async () => {
    const item: NarrationProjectItem = {
      id: initialProject?.id || crypto.randomUUID(),
      mode: 'video',
      title: title.trim() || videoFile?.name || 'Video Voiceover Project',
      scriptText: scriptText.trim(),
      language: scriptLanguage,
      voiceId: activePersona ? 'custom-design' : selectedVoiceId,
      voiceLabel: activePersona ? activePersona.name : activePreset.label,
      customVoicePrompt: activePersona?.styleDescription,
      baseGeminiVoice: activePersona?.baseGeminiVoice,
      gender: activePersona ? activePersona.gender : activePreset.gender,
      style: selectedStyle,
      ttsModel,
      speed: voiceSpeed,
      pitch: voicePitch,
      videoFilename: videoFile?.name,
      videoDurationSec,
      analysisSummary: analysis?.summary,
      removeOriginalAudio,
      voiceVolume,
      musicEnabled,
      musicVolume,
      musicTrackId: selectedMusicTrackId,
      voiceStartSec,
      fadeInSec,
      fadeOutSec,
      createdAt: initialProject?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await onSaveNarrationProject(item);
    setStatusMsg('Saved narration script and audio settings (video files stay local/temp).');
  };

  const handleSaveVoiceAudio = async () => {
    if (!voiceDataUrl) return;
    await onSaveAudioToLibrary({
      id: crypto.randomUUID(),
      title: `${title.trim() || 'Video Narration'} (${voiceLabelUsed})`,
      shayariText: scriptText.trim(),
      voiceId: activePersona ? 'custom-design' : selectedVoiceId,
      voiceLabel: voiceLabelUsed || activePreset.label,
      gender: activePersona ? activePersona.gender : activePreset.gender,
      style: selectedStyle,
      speed: voiceSpeed,
      pitch: voicePitch,
      durationSec: voiceDurationSec,
      mimeType: 'audio/wav',
      audioDataUrl: voiceDataUrl,
      createdAt: new Date().toISOString(),
    });
    setStatusMsg('Saved AI narration audio to My Audio.');
  };

  return (
    <div className="space-y-6 min-w-0">
      {/* Honest Server Capability Bar */}
      <div className="p-3.5 rounded-xl bg-[#161024] border border-violet-300/14 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="text-zinc-300 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>
            <strong className="text-white">FFmpeg Video Engine:</strong>{' '}
            <span className={serverStatus.ffmpegVideoAvailable ? 'text-emerald-300' : 'text-amber-300'}>
              {serverStatus.ffmpegVideoAvailable ? 'H.264 + AAC Ready' : 'Unavailable on server'}
            </span>
          </span>
          <span>
            <strong className="text-white">Multimodal Video AI:</strong>{' '}
            <span className={serverStatus.geminiConfigured ? 'text-emerald-300' : 'text-amber-300'}>
              {serverStatus.geminiConfigured ? 'Ready' : 'Needs GEMINI_API_KEY'}
            </span>
          </span>
        </div>
        <span className="text-zinc-500">Max upload: {maxUploadMb} MB · MP4 / MOV / WebM</span>
      </div>

      {/* Step 1: Video Upload & Inspection */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-4 min-w-0">
          <div className="p-4 rounded-xl bg-[#150f23] border border-violet-300/15 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">
                1. Upload Video · वीडियो अपलोड करें
              </h3>
              <input
                ref={videoInputRef}
                type="file"
                accept=".mp4,.mov,.webm,video/mp4,video/quicktime,video/webm"
                onChange={(e) => handleVideoFileSelected(e.target.files?.[0])}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => videoInputRef.current?.click()}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{videoFile ? 'Change Video' : 'Select MP4 / MOV / WebM'}</span>
              </button>
            </div>

            {videoFile ? (
              <div className="p-3 rounded-lg bg-[#0d0915] border border-violet-300/12 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-white truncate">{videoFile.name}</div>
                  <div className="text-zinc-400 font-mono-num mt-0.5">
                    {formatBytes(videoFile.size)}
                    {videoDurationSec > 0 ? ` · ${videoDurationSec.toFixed(1)}s` : ''}
                    {videoDims ? ` · ${videoDims.width}×${videoDims.height}` : ''}
                  </div>
                </div>
                {analysis && (
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                      analysis.hasAudio ? 'text-amber-300' : 'text-emerald-300'
                    }`}
                  >
                    {analysis.hasAudio ? (
                      <>
                        <VolumeX className="w-3.5 h-3.5" /> Original audio detected (will remove)
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" /> Silent video
                      </>
                    )}
                  </span>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => videoInputRef.current?.click()}
                className="w-full py-10 px-4 rounded-xl border-2 border-dashed border-violet-300/25 hover:border-amber-300/45 bg-[#0e0a17] text-center space-y-2 transition-colors cursor-pointer"
              >
                <Film className="w-7 h-7 text-amber-300/80 mx-auto" />
                <div className="text-xs sm:text-sm font-medium text-zinc-200">
                  Upload any MP4, MOV, or WebM video to replace its voice
                </div>
                <div className="text-[11px] text-zinc-500">
                  Up to {maxUploadMb} MB · Original audio is muted/removed cleanly by default
                </div>
              </button>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                  Project Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="My AI Narration Reel"
                  className="w-full min-h-[38px] px-3 rounded-lg bg-[#0d0915] border border-violet-300/15 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                  Optional Context / Topic Hint
                </label>
                <input
                  type="text"
                  value={userHint}
                  onChange={(e) => setUserHint(e.target.value)}
                  placeholder="e.g., Monsoon evening chai vlog..."
                  className="w-full min-h-[38px] px-3 rounded-lg bg-[#0d0915] border border-violet-300/15 text-xs text-white"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleAnalyzeVideo}
                disabled={!videoFile || isAnalyzing}
                className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                <Sparkles className={`w-4 h-4 ${isAnalyzing ? 'animate-spin' : ''}`} />
                <span>{isAnalyzing ? 'Analyzing Video...' : 'Analyze Video'}</span>
              </button>
              <button
                type="button"
                onClick={handleGenerateScript}
                disabled={isGeneratingScript}
                className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-amber-300/35 bg-amber-500/12 hover:bg-amber-500/20 disabled:opacity-50 text-amber-100 text-xs font-semibold cursor-pointer"
              >
                <Wand2 className={`w-4 h-4 ${isGeneratingScript ? 'animate-spin' : ''}`} />
                <span>{isGeneratingScript ? 'Writing Script...' : 'Generate Script'}</span>
              </button>
            </div>

            {analysis && (
              <div className="p-3.5 rounded-xl bg-[#0d0915] border border-violet-300/14 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-amber-200 capitalize">
                    {analysis.contentType} · {analysis.visualMood}
                  </span>
                  <span className="text-[11px] text-zinc-400 font-mono-num">
                    {analysis.width}×{analysis.height} · {analysis.fps} fps · {analysis.durationSec}s
                  </span>
                </div>
                <p className="text-zinc-300 leading-relaxed">{analysis.summary}</p>
                <p className="text-[11px] text-zinc-400">
                  <strong className="text-zinc-300">Visible subjects:</strong>{' '}
                  {analysis.subjectsAndActions}
                </p>
                {analysis.scenes.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {analysis.scenes.map((sc, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          if (sourceVideoRef.current) {
                            sourceVideoRef.current.currentTime = sc.startSec;
                            setVideoCurrentTime(sc.startSec);
                          }
                        }}
                        className="px-2.5 py-1 rounded-md bg-violet-500/15 hover:bg-violet-500/25 border border-violet-300/20 text-[11px] text-violet-200 cursor-pointer"
                      >
                        {sc.startSec}s · {sc.label}
                      </button>
                    ))}
                  </div>
                )}
                {analysis.safetyNote && (
                  <p className="text-[10px] text-zinc-500">{analysis.safetyNote}</p>
                )}
              </div>
            )}
          </div>

          {/* Step 2: Narration Script Editor */}
          <div className="p-4 rounded-xl bg-[#150f23] border border-violet-300/15 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">
                2. Narration Script · स्क्रिप्ट लिखें या एडिट करें
              </h3>
              <div className="flex items-center gap-1 bg-[#0d0915] p-1 rounded-lg border border-violet-300/12">
                {(['hindi', 'hinglish', 'english'] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setScriptLanguage(lang)}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium capitalize cursor-pointer ${
                      scriptLanguage === lang
                        ? 'bg-violet-600 text-white'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              value={scriptText}
              onChange={(e) => setScriptText(e.target.value)}
              rows={5}
              placeholder="Write your exact Hindi, Hinglish, or English narration here — or click Generate Script after analyzing the video..."
              className="w-full p-3.5 rounded-xl bg-[#0d0915] border border-violet-300/18 text-sm text-zinc-100 leading-relaxed focus:outline-none focus:border-amber-300/60"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <label className="inline-flex items-center gap-2 text-zinc-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={keepManualScript}
                  onChange={(e) => setKeepManualScript(e.target.checked)}
                  className="accent-amber-400 w-3.5 h-3.5"
                />
                <span>Keep my own text (do not overwrite)</span>
              </label>

              <span
                className={`font-mono-num ${
                  videoDurationSec > 0 && estimatedScriptSec > availableDuration + 1
                    ? 'text-amber-300'
                    : 'text-zinc-400'
                }`}
              >
                {scriptWordCount} words · ~{estimatedScriptSec.toFixed(1)}s
                {videoDurationSec > 0 ? ` / ${availableDuration.toFixed(1)}s available` : ''}
              </span>
            </div>
          </div>
        </div>

        {/* Right Preview Column */}
        <div className="lg:col-span-5 space-y-4 min-w-0">
          <div className="p-4 rounded-xl bg-[#150f23] border border-violet-300/15 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-white">Source Video Preview</span>
              {videoDurationSec > 0 && (
                <span className="font-mono-num text-violet-300">
                  {videoCurrentTime.toFixed(1)}s / {videoDurationSec.toFixed(1)}s
                </span>
              )}
            </div>
            {videoPreviewUrl ? (
              <video
                ref={sourceVideoRef}
                src={videoPreviewUrl}
                controls
                muted={removeOriginalAudio && isPreviewingMix}
                onLoadedMetadata={(e) => {
                  const v = e.currentTarget;
                  if (Number.isFinite(v.duration)) setVideoDurationSec(Number(v.duration.toFixed(2)));
                  if (v.videoWidth > 0 && v.videoHeight > 0) {
                    setVideoDims({ width: v.videoWidth, height: v.videoHeight });
                  }
                }}
                onTimeUpdate={(e) => setVideoCurrentTime(e.currentTarget.currentTime)}
                onEnded={() => stopMixPreview()}
                className="w-full max-h-[340px] rounded-xl bg-black object-contain"
              />
            ) : (
              <div className="aspect-[9/12] max-h-[300px] rounded-xl bg-[#0d0915] border border-violet-300/10 flex items-center justify-center text-xs text-zinc-500">
                Upload a video to preview
              </div>
            )}
          </div>

          {renderedVideo && (
            <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-950/35 to-[#150f23] border border-emerald-400/35 space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-200">
                  <CheckCircle2 className="w-4 h-4" /> Final Rendered MP4
                </span>
                <span className="font-mono-num text-[11px] text-zinc-300">
                  {formatBytes(renderedVideo.fileSizeBytes)} · {renderedVideo.durationSec}s
                </span>
              </div>
              <video
                src={renderedVideo.videoUrl}
                controls
                className="w-full max-h-[340px] rounded-xl bg-black object-contain"
              />
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={renderedVideo.downloadUrl}
                  download={renderedVideo.filename}
                  className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-semibold"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Video (MP4)</span>
                </a>
              </div>
              <p className="text-[10px] text-zinc-400">
                Stored temporarily on server for ~{renderedVideo.expiresInMinutes} minutes.
                {renderedVideo.originalAudioRemoved
                  ? ' Original speech was completely removed.'
                  : ' Original audio kept softly beneath narration.'}
                {renderedVideo.appliedSpeed !== voiceSpeed
                  ? ` Auto-fitted speech speed to ${renderedVideo.appliedSpeed.toFixed(2)}x.`
                  : ''}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Step 3: Voice Selection + TTS Model */}
      <div className="p-4 sm:p-5 rounded-xl bg-[#150f23] border border-violet-300/15 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h3 className="text-sm font-semibold text-white">
            3. Choose AI Voice & Style · आवाज़ और अंदाज़ चुनें
          </h3>
          <div className="grid grid-cols-2 gap-1 bg-[#0d0915] p-1 rounded-xl border border-violet-300/12">
            {(['Male', 'Female'] as VoiceGender[]).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => {
                  setActivePersonaId('');
                  setSelectedGender(g);
                  const list = g === 'Male' ? MALE_VOICE_PRESETS : FEMALE_VOICE_PRESETS;
                  if (!list.some((v) => v.id === selectedVoiceId)) {
                    setSelectedVoiceId(list[0].id);
                  }
                }}
                className={`min-h-[36px] px-4 rounded-lg text-xs font-semibold cursor-pointer ${
                  !activePersonaId && selectedGender === g
                    ? 'bg-gradient-to-r from-violet-600 to-pink-600 text-white'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {g === 'Male' ? 'Male (7)' : 'Female (7)'}
              </button>
            ))}
          </div>
        </div>

        {/* Optional saved custom Voice Design personas */}
        {savedPersonas.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-amber-300 font-medium mr-1">My Voice Personas:</span>
            {savedPersonas.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setActivePersonaId(p.id);
                  setSelectedStyle(p.defaultStyle);
                }}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer ${
                  activePersonaId === p.id
                    ? 'bg-amber-500/20 border-amber-300/60 text-amber-100'
                    : 'bg-[#0e0a17] border-violet-300/15 text-zinc-300'
                }`}
              >
                {p.name} ({p.baseGeminiVoice})
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
          {voiceList.map((preset) => {
            const active = !activePersonaId && selectedVoiceId === preset.id;
            const isPrevLoading = previewingVoiceId === preset.id;
            const isPrevPlaying = samplePlayingId === preset.id;
            return (
              <div
                key={preset.id}
                onClick={() => {
                  setActivePersonaId('');
                  setSelectedVoiceId(preset.id);
                  setSelectedStyle(preset.defaultStyle);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActivePersonaId('');
                    setSelectedVoiceId(preset.id);
                  }
                }}
                className={`p-3 rounded-xl border flex items-start justify-between gap-2 cursor-pointer transition-colors ${
                  active
                    ? 'bg-violet-600/20 border-amber-300/60'
                    : 'bg-[#0e0a17] border-violet-300/12 hover:border-violet-300/30'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">{preset.label}</div>
                  <div className="text-[10px] text-violet-300 truncate">{preset.labelHindi}</div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handlePreviewVoice(preset.id);
                  }}
                  disabled={isPrevLoading}
                  title={`Preview ${preset.label}`}
                  className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg border border-violet-300/20 bg-[#181228] hover:bg-violet-500/25 text-zinc-200 cursor-pointer shrink-0 disabled:opacity-50"
                >
                  {isPrevLoading ? (
                    <RefreshCw className="w-3 h-3 animate-spin" />
                  ) : isPrevPlaying ? (
                    <Square className="w-3 h-3" />
                  ) : (
                    <Play className="w-3 h-3" />
                  )}
                </button>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-violet-300/10">
          <div>
            <label className="block text-[11px] font-medium text-zinc-300 mb-1.5">
              Speech Style / Emotion · भावना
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
              Gemini TTS Model · मॉडल चुनें
            </label>
            <select
              value={ttsModel}
              onChange={(e) => setTtsModel(e.target.value as TtsModelId)}
              className="w-full min-h-[40px] px-3 rounded-lg bg-[#0d0915] border border-violet-300/18 text-xs text-white"
            >
              {TTS_MODEL_OPTIONS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label} · {m.labelHindi}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleGenerateAiVoice}
            disabled={isGeneratingVoice || !scriptText.trim()}
            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isGeneratingVoice ? 'animate-spin' : ''}`} />
            <span>
              {isGeneratingVoice
                ? 'Generating AI Narration...'
                : voiceDataUrl
                  ? 'Regenerate AI Voice'
                  : 'Generate AI Voice'}
            </span>
          </button>

          {voiceDataUrl && (
            <button
              type="button"
              onClick={handleSaveVoiceAudio}
              className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-emerald-400/25 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-200 text-xs font-medium cursor-pointer"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              <span>Save Audio</span>
            </button>
          )}

          {voiceDurationSec > 0 && (
            <span className="text-xs font-mono-num text-emerald-300">
              Ready: {voiceDurationSec}s ({voiceLabelUsed})
            </span>
          )}
        </div>

        {voiceOverflows && (
          <div className="p-3 rounded-lg bg-amber-950/35 border border-amber-400/35 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200">
            <span className="inline-flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              Narration ({effectiveVoiceDur.toFixed(1)}s) is longer than available video (
              {availableDuration.toFixed(1)}s). Shorten script or let auto-speed fit up to 1.45x.
            </span>
          </div>
        )}
      </div>

      {/* Step 4: Replace Original Audio Controls + Music + Timeline */}
      <div className="p-4 sm:p-5 rounded-xl bg-[#150f23] border border-violet-300/15 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-white">
            4. Replace Original Audio & Mix · ऑडियो बदलें और मिक्स करें
          </h3>
          <label className="inline-flex items-center gap-2.5 text-xs font-medium text-amber-200 bg-amber-500/10 border border-amber-400/30 rounded-lg px-3 py-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={removeOriginalAudio}
              onChange={(e) => setRemoveOriginalAudio(e.target.checked)}
              className="accent-amber-400 w-4 h-4"
            />
            <span>Replace Original Voice (Remove original audio)</span>
          </label>
        </div>

        {showHindiTips && (
          <p className="text-[11px] text-zinc-400">
            डिफ़ॉल्ट रूप से वीडियो की पुरानी आवाज़ पूरी तरह हटा दी जाती है और सिर्फ़ आपकी नई AI आवाज़ + वैकल्पिक बैकग्राउंड म्यूज़िक जुड़ता है।
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <div className="flex justify-between text-xs text-zinc-300 mb-1">
              <span className="inline-flex items-center gap-1">
                <Volume2 className="w-3.5 h-3.5 text-violet-400" /> AI Voice Volume
              </span>
              <span className="font-mono-num text-violet-300">{voiceVolume}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={150}
              step={5}
              value={voiceVolume}
              onChange={(e) => setVoiceVolume(Number(e.target.value))}
              className="w-full accent-violet-500"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs text-zinc-300 mb-1">
              <span>Voice Speed</span>
              <span className="font-mono-num text-violet-300">{voiceSpeed.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={0.75}
              max={1.45}
              step={0.05}
              value={voiceSpeed}
              onChange={(e) => setVoiceSpeed(Number(e.target.value))}
              className="w-full accent-pink-500"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs text-zinc-300 mb-1">
              <span>Fade In</span>
              <span className="font-mono-num text-zinc-300">{fadeInSec.toFixed(2)}s</span>
            </div>
            <input
              type="range"
              min={0}
              max={2}
              step={0.05}
              value={fadeInSec}
              onChange={(e) => setFadeInSec(Number(e.target.value))}
              className="w-full accent-violet-500"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs text-zinc-300 mb-1">
              <span>Fade Out</span>
              <span className="font-mono-num text-zinc-300">{fadeOutSec.toFixed(2)}s</span>
            </div>
            <input
              type="range"
              min={0}
              max={2.5}
              step={0.05}
              value={fadeOutSec}
              onChange={(e) => setFadeOutSec(Number(e.target.value))}
              className="w-full accent-violet-500"
            />
          </div>
        </div>

        {/* Background Music Controls */}
        <div className="p-3.5 rounded-xl bg-[#0e0a17] border border-violet-300/12 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-white cursor-pointer select-none">
              <input
                type="checkbox"
                checked={musicEnabled}
                onChange={(e) => setMusicEnabled(e.target.checked)}
                className="accent-amber-400 w-4 h-4"
              />
              <Music2 className="w-3.5 h-3.5 text-amber-300" />
              <span>Include Background Music</span>
            </label>
            {musicEnabled && (
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-zinc-400">Music Volume</span>
                <input
                  type="range"
                  min={0}
                  max={80}
                  step={2}
                  value={musicVolume}
                  onChange={(e) => setMusicVolume(Number(e.target.value))}
                  className="w-24 accent-amber-400"
                />
                <span className="text-[11px] font-mono-num text-amber-300 w-8">
                  {musicVolume}%
                </span>
              </div>
            )}
          </div>

          {musicEnabled && (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
              <select
                value={selectedMusicTrackId}
                onChange={(e) => {
                  setSelectedMusicTrackId(e.target.value);
                  setMusicSourceMode('library');
                }}
                className="sm:col-span-8 min-h-[38px] px-3 rounded-lg bg-[#150f23] border border-violet-300/18 text-xs text-white"
              >
                {ROYALTY_FREE_LIBRARY.map((tr) => (
                  <option key={tr.id} value={tr.id}>
                    {tr.category}: {tr.title} · {tr.titleHindi}
                  </option>
                ))}
              </select>

              <input
                ref={musicInputRef}
                type="file"
                accept=".mp3,.wav,audio/mpeg,audio/wav"
                onChange={(e) => handleMusicUpload(e.target.files?.[0])}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => musicInputRef.current?.click()}
                className="sm:col-span-4 min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 rounded-lg border border-violet-300/20 bg-[#150f23] hover:bg-violet-500/15 text-xs text-zinc-200 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span className="truncate">
                  {musicSourceMode === 'upload' && uploadedMusicFile
                    ? uploadedMusicFile.name
                    : 'Upload MP3/WAV'}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Multi-Track Video Timeline Editor */}
        <VideoTimelineEditor
          videoDurationSec={videoDurationSec || 15}
          currentTimeSec={videoCurrentTime}
          voiceStartSec={voiceStartSec}
          voiceDurationSec={voiceDurationSec}
          voiceSpeed={voiceSpeed}
          musicEnabled={musicEnabled}
          musicLabel={
            musicSourceMode === 'upload' && uploadedMusicFile
              ? uploadedMusicFile.name
              : `${activeMusicTrack.title} (${activeMusicTrack.category})`
          }
          removeOriginalAudio={removeOriginalAudio}
          scenes={analysis?.scenes || []}
          isPreviewingMix={isPreviewingMix}
          canPreviewMix={Boolean(videoPreviewUrl && voiceDataUrl)}
          onSeek={(t) => {
            setVideoCurrentTime(t);
            if (sourceVideoRef.current) sourceVideoRef.current.currentTime = t;
          }}
          onVoiceStartChange={(t) => setVoiceStartSec(t)}
          onToggleMixPreview={handleToggleMixPreview}
        />

        <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={autoFitSpeed}
            onChange={(e) => setAutoFitSpeed(e.target.checked)}
            className="accent-violet-500 w-3.5 h-3.5"
          />
          <span>Auto-adjust speaking speed (up to 1.45x) if narration slightly exceeds video</span>
        </label>

        {/* Render Final Action Bar */}
        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-violet-300/10">
          <button
            type="button"
            onClick={handleRenderFinalVideo}
            disabled={isRendering || !videoFile || !voiceDataUrl}
            className="min-h-[46px] inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 via-pink-600 to-amber-500 hover:brightness-110 disabled:opacity-45 text-white text-sm font-semibold cursor-pointer"
          >
            <Scissors className={`w-4 h-4 ${isRendering ? 'animate-spin' : ''}`} />
            <span>
              {isRendering
                ? 'Rendering Final MP4...'
                : removeOriginalAudio
                  ? 'Replace Original Audio & Render Final Reel'
                  : 'Render Final Reel'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleSaveProject}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-violet-300/20 bg-[#0e0a17] hover:bg-violet-500/15 text-zinc-200 text-xs font-medium cursor-pointer"
          >
            <BookmarkPlus className="w-4 h-4" />
            <span>Save Project</span>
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
        {statusMsg && !errorMsg && (
          <p className="text-xs text-emerald-300">{statusMsg}</p>
        )}
      </div>

      {/* Hidden synchronized audio elements */}
      <audio ref={mixVoiceAudioRef} className="hidden" />
      <audio ref={mixMusicAudioRef} loop className="hidden" />
      <audio ref={sampleAudioRef} onEnded={() => setSamplePlayingId(null)} className="hidden" />
    </div>
  );
};
