import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bookmark,
  BrainCircuit,
  CheckCircle2,
  Download,
  Film,
  Heart,
  Mic,
  MicOff,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  Wand2,
} from 'lucide-react';
import type {
  AiProviderId,
  DashboardSection,
  DesignedVoicePersona,
  DirectorAction,
  DirectorActionLog,
  DirectorChatMessage,
  EmotionProfile,
  EmotionProfileId,
  FavoriteVoiceEntry,
  LearningMemoryState,
  PitchDirection,
  ProviderSelectionMode,
  ReelProject,
  ReelTemplateId,
  SceneNarrationItem,
  ServerCapabilityStatus,
  TtsModelId,
  VerifiedGeminiVoice,
  VideoAnalysisResult,
  VoiceCharacteristics,
  VoiceComparisonSlot,
  VoiceFeedbackTag,
  VoiceGender,
  VoicePresetId,
} from '../../types/reel';
import {
  DEFAULT_VOICE_CHARACTERISTICS,
  EMOTION_PROFILES,
  buildEmotionDirectorPrompt,
  getEmotionProfileById,
  varySentenceIntensity,
} from '../../lib/emotionDirector';
import {
  applyPronunciationDictionary,
  parseLocalDirectorCommand,
  speakTextWithLocalBrowserVoice,
} from '../../lib/localAssistant';
import {
  FEMALE_VOICE_PRESETS,
  MALE_VOICE_PRESETS,
  VERIFIED_GEMINI_VOICES,
  getVoicePresetById,
  parseApiJsonSafe,
} from '../../lib/voiceCatalog';
import { VoiceFeedbackBar } from '../voice/VoiceFeedbackBar';

interface VoiceDirectorSectionProps {
  project: ReelProject;
  serverStatus: ServerCapabilityStatus;
  showHindiTips: boolean;
  learningMemory: LearningMemoryState;
  customEmotions: EmotionProfile[];
  favoriteVoices: FavoriteVoiceEntry[];
  savedPersonas: DesignedVoicePersona[];
  directorHistory: DirectorChatMessage[];
  onUpdateProject: (updater: (prev: ReelProject) => ReelProject) => void;
  onUpdateLearningMemory: (updater: (prev: LearningMemoryState) => LearningMemoryState) => Promise<void>;
  onResetLearningMemory: () => Promise<void>;
  onExportLearningJson: () => Promise<void>;
  onSaveCustomEmotion: (profile: EmotionProfile) => Promise<void>;
  onDeleteCustomEmotion: (id: string) => Promise<void>;
  onSaveFavoriteVoice: (entry: FavoriteVoiceEntry) => Promise<void>;
  onDeleteFavoriteVoice: (id: string) => Promise<void>;
  onSavePersona: (persona: DesignedVoicePersona) => Promise<void>;
  onSaveDirectorHistory: (messages: DirectorChatMessage[]) => Promise<void>;
  onVoiceFeedback: (
    tag: VoiceFeedbackTag,
    meta: {
      note?: string;
      providerUsed?: AiProviderId;
      voiceId?: string;
      emotionId?: string;
      contextLabel?: string;
    }
  ) => void;
  onNavigateSection: (section: DashboardSection) => void;
  onApplyTemplate: (templateId: ReelTemplateId) => void;
  onRefreshServerStatus: () => void;
}

type DirectorTab = 'chat' | 'emotion' | 'design' | 'video' | 'learning';

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
}

const QUICK_COMMANDS = [
  'Emotional female voice banao, thodi soft aur sweet',
  'Original video audio hata do aur music voice ke neeche kam karo',
  'Sad emotion lagao, thodi slow aur pauses ke saath',
  'Reel 60 sec Royal template par set karo',
  'Meri pichli voice dobara lagao',
  'Is awaaz ko favourites me save karo',
];

export const VoiceDirectorSection: React.FC<VoiceDirectorSectionProps> = ({
  project,
  serverStatus,
  showHindiTips,
  learningMemory,
  customEmotions,
  favoriteVoices,
  savedPersonas,
  directorHistory,
  onUpdateProject,
  onUpdateLearningMemory,
  onResetLearningMemory,
  onExportLearningJson,
  onSaveCustomEmotion,
  onDeleteCustomEmotion,
  onSaveFavoriteVoice,
  onDeleteFavoriteVoice,
  onSavePersona,
  onSaveDirectorHistory,
  onVoiceFeedback,
  onNavigateSection,
  onApplyTemplate,
  onRefreshServerStatus,
}) => {
  const [activeTab, setActiveTab] = useState<DirectorTab>('chat');
  const [providerMode, setProviderMode] = useState<ProviderSelectionMode>('auto');
  const [ttsModel, setTtsModel] = useState<TtsModelId>('gemini-3.8-flash-tts');

  // Shared live Director voice settings
  const [activeEmotionId, setActiveEmotionId] = useState<string>(
    learningMemory.preferredEmotionId || 'emotional-storytelling'
  );
  const [activeVoiceId, setActiveVoiceId] = useState<VoicePresetId>(
    learningMemory.lastUsedVoiceId || learningMemory.preferredVoiceId || 'male-emotional'
  );
  const [activeGender, setActiveGender] = useState<VoiceGender>(
    project.voiceover.gender || 'Male'
  );
  const [characteristics, setCharacteristics] = useState<VoiceCharacteristics>({
    ...DEFAULT_VOICE_CHARACTERISTICS,
  });
  const [speed, setSpeed] = useState<number>(
    Math.max(0.75, Math.min(1.35, Number((1 + (learningMemory.preferredSpeedOffset || 0)).toFixed(2))))
  );
  const [pitch, setPitch] = useState<number>(project.voiceover.pitch ?? 0);
  const [removeOriginalAudio, setRemoveOriginalAudio] = useState<boolean>(true);
  const [varyIntensityArc, setVaryIntensityArc] = useState<boolean>(true);

  // Director Chat State
  const [commandInput, setCommandInput] = useState('');
  const [isSendingCmd, setIsSendingCmd] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [micLang, setMicLang] = useState<'hi-IN' | 'en-IN'>('hi-IN');
  const [micNotice, setMicNotice] = useState('');
  const [chatError, setChatError] = useState('');
  const [actionLogs, setActionLogs] = useState<DirectorActionLog[]>([]);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  // Emotion Editor State
  const allEmotions = [...EMOTION_PROFILES, ...customEmotions];
  const selectedEmotion = getEmotionProfileById(activeEmotionId, customEmotions);
  const [editingEmotion, setEditingEmotion] = useState<EmotionProfile>(selectedEmotion);
  const [customEmotionName, setCustomEmotionName] = useState('');
  const [emotionSampleText, setEmotionSampleText] = useState(
    project.shayariText ||
      'कुछ ख़ामोशियाँ बहुत कुछ कह जाती हैं। वक्त गुजर जाता है, पर दिल के एहसास वहीं ठहर जाते हैं। आज फिर वही शाम लौट आई है।'
  );
  const [emotionAudioUrl, setEmotionAudioUrl] = useState('');
  const [isGenEmotionAudio, setIsGenEmotionAudio] = useState(false);
  const [emotionMsg, setEmotionMsg] = useState('');

  // Voice Design Lab & Comparison State
  const [designQuery, setDesignQuery] = useState('');
  const [designedName, setDesignedName] = useState('Madhur Emotional Voice');
  const [designedBaseVoice, setDesignedBaseVoice] = useState<VerifiedGeminiVoice>('Aoede');
  const [designedPrompt, setDesignedPrompt] = useState('');
  const [designStatus, setDesignStatus] = useState('');
  const [designHonestyNote, setDesignHonestyNote] = useState(
    'Verified base-voice reusable profile (no remote voice-creation or remix API is available on this Gemini key).'
  );
  const [isDesigning, setIsDesigning] = useState(false);
  const [compareText, setCompareText] = useState(
    'तेरी एक मुस्कान में ठहर जाती है शाम मेरी, बिना कहे समझ लेती हैं आँखें बात तेरी।'
  );
  const [slotA, setSlotA] = useState<VoiceComparisonSlot | null>(null);
  const [slotB, setSlotB] = useState<VoiceComparisonSlot | null>(null);
  const [isGenSlot, setIsGenSlot] = useState<'A' | 'B' | null>(null);
  const [playingSlot, setPlayingSlot] = useState<'A' | 'B' | null>(null);
  const audioRefA = useRef<HTMLAudioElement | null>(null);
  const audioRefB = useRef<HTMLAudioElement | null>(null);

  // Scene & Video Director State
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState('');
  const [externalConsent, setExternalConsent] = useState(false);
  const [isAnalyzingVideo, setIsAnalyzingVideo] = useState(false);
  const [videoAnalysis, setVideoAnalysis] = useState<VideoAnalysisResult | null>(null);
  const [videoError, setVideoError] = useState('');
  const [sceneLanguage, setSceneLanguage] = useState<'hindi' | 'hinglish' | 'english'>('hindi');
  const [sceneUserIdea, setSceneUserIdea] = useState('');
  const [sceneItems, setSceneItems] = useState<SceneNarrationItem[]>([]);
  const [isGeneratingScenes, setIsGeneratingScenes] = useState(false);
  const [confirmBatchOpen, setConfirmBatchOpen] = useState(false);
  const [isSynthesizingBatch, setIsSynthesizingBatch] = useState(false);
  const [isRenderingSceneVideo, setIsRenderingSceneVideo] = useState(false);
  const [renderedSceneResult, setRenderedSceneResult] = useState<{
    previewUrl: string;
    downloadUrl: string;
    filename: string;
    scenesMixed: number;
    originalAudioRemoved: boolean;
  } | null>(null);

  // Learning Library Editor State
  const [newPronTerm, setNewPronTerm] = useState('');
  const [newPronSpoken, setNewPronSpoken] = useState('');
  const [newVocabWord, setNewVocabWord] = useState('');
  const [newVocabHint, setNewVocabHint] = useState('');
  const [newRuleKeyword, setNewRuleKeyword] = useState('');
  const [newRuleEmotion, setNewRuleEmotion] = useState<EmotionProfileId>('deep-sadness');
  const [learningNotice, setLearningNotice] = useState('');

  useEffect(() => {
    setEditingEmotion(getEmotionProfileById(activeEmotionId, customEmotions));
  }, [activeEmotionId, customEmotions]);

  useEffect(() => {
    return () => {
      if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
    };
  }, [videoPreviewUrl]);

  const appendLog = (log: Omit<DirectorActionLog, 'id' | 'timestamp'>) => {
    const entry: DirectorActionLog = {
      ...log,
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toLocaleTimeString(),
    };
    setActionLogs((prev) => [entry, ...prev].slice(0, 24));
    return entry;
  };

  // Actually execute allowlisted actions on live ReelSuno app state!
  const applyDirectorActions = async (actions: DirectorAction[]): Promise<DirectorActionLog[]> => {
    const executed: DirectorActionLog[] = [];

    for (const action of actions) {
      const p = action.params || {};
      switch (action.type) {
        case 'set_voice_gender': {
          const g: VoiceGender = p.gender === 'Female' ? 'Female' : 'Male';
          const before = activeGender;
          setActiveGender(g);
          const list = g === 'Female' ? FEMALE_VOICE_PRESETS : MALE_VOICE_PRESETS;
          setActiveVoiceId((prev) => (list.some((v) => v.id === prev) ? prev : list[0].id));
          onUpdateProject((prev) => ({
            ...prev,
            voiceover: { ...prev.voiceover, gender: g },
          }));
          executed.push(
            appendLog({
              actionType: action.type,
              description: `Voice gender changed`,
              beforeValue: before,
              afterValue: g,
              applied: true,
            })
          );
          break;
        }
        case 'select_voice': {
          const vid = String(p.voiceId || '') as VoicePresetId;
          const preset = getVoicePresetById(vid);
          const before = activeVoiceId;
          setActiveVoiceId(preset.id);
          setActiveGender(preset.gender);
          onUpdateProject((prev) => ({
            ...prev,
            voiceover: {
              ...prev.voiceover,
              voiceId: preset.id,
              gender: preset.gender,
              style: preset.defaultStyle,
              label: preset.label,
            },
          }));
          await onUpdateLearningMemory((prev) => ({
            ...prev,
            lastUsedVoiceId: preset.id,
            lastUsedGender: preset.gender,
          }));
          executed.push(
            appendLog({
              actionType: action.type,
              description: `Selected preset voice`,
              beforeValue: before,
              afterValue: `${preset.label} (${preset.geminiVoice})`,
              applied: true,
            })
          );
          break;
        }
        case 'set_emotion': {
          const emId = String(p.emotionId || 'emotional-storytelling');
          const profile = getEmotionProfileById(emId, customEmotions);
          const before = activeEmotionId;
          setActiveEmotionId(profile.id);
          setSpeed(profile.speed);
          onUpdateProject((prev) => ({
            ...prev,
            voiceover: {
              ...prev.voiceover,
              style: profile.mappedVoiceStyle,
              speed: profile.speed,
            },
          }));
          await onUpdateLearningMemory((prev) => ({
            ...prev,
            lastUsedEmotionId: (profile.baseId || profile.id) as EmotionProfileId,
          }));
          executed.push(
            appendLog({
              actionType: action.type,
              description: `Applied Emotion Profile`,
              beforeValue: before,
              afterValue: `${profile.name} (${profile.speed}x)`,
              applied: true,
            })
          );
          break;
        }
        case 'adjust_voice_trait': {
          const trait = String(p.trait || 'warmth');
          const delta = Math.max(-35, Math.min(35, Number(p.delta ?? 12)));
          if (trait === 'pauseTiming' || trait === 'intensity') {
            setEditingEmotion((prev) => {
              const nextVal = Math.max(0, Math.min(100, Math.round(prev[trait] + delta)));
              executed.push(
                appendLog({
                  actionType: action.type,
                  description: `Adjusted ${trait}`,
                  beforeValue: String(prev[trait]),
                  afterValue: String(nextVal),
                  applied: true,
                })
              );
              return { ...prev, [trait]: nextVal };
            });
          } else if (trait in characteristics) {
            const k = trait as keyof Pick<
              VoiceCharacteristics,
              'sweetness' | 'warmth' | 'depth' | 'naturalness' | 'clarity' | 'softness' | 'expressiveness' | 'emotionalActing'
            >;
            setCharacteristics((prev) => {
              const nextVal = Math.max(0, Math.min(100, Math.round(Number(prev[k]) + delta)));
              return { ...prev, [k]: nextVal };
            });
            executed.push(
              appendLog({
                actionType: action.type,
                description: `Adjusted voice ${trait}`,
                beforeValue: String(characteristics[k]),
                afterValue: String(Math.max(0, Math.min(100, Math.round(Number(characteristics[k]) + delta)))),
                applied: true,
              })
            );
          }
          break;
        }
        case 'set_speed': {
          const nextSpeed = Math.max(0.75, Math.min(1.35, Number(p.speed ?? 1)));
          const before = speed;
          setSpeed(nextSpeed);
          onUpdateProject((prev) => ({
            ...prev,
            voiceover: { ...prev.voiceover, speed: nextSpeed },
          }));
          executed.push(
            appendLog({
              actionType: action.type,
              description: `Updated speaking speed`,
              beforeValue: `${before}x`,
              afterValue: `${nextSpeed}x`,
              applied: true,
            })
          );
          break;
        }
        case 'set_pitch': {
          const nextPitch = Math.max(-4, Math.min(4, Number(p.pitch ?? 0)));
          const before = pitch;
          setPitch(nextPitch);
          onUpdateProject((prev) => ({
            ...prev,
            voiceover: { ...prev.voiceover, pitch: nextPitch },
          }));
          executed.push(
            appendLog({
              actionType: action.type,
              description: `Updated voice pitch`,
              beforeValue: `${before}`,
              afterValue: `${nextPitch}`,
              applied: true,
            })
          );
          break;
        }
        case 'toggle_remove_original_audio': {
          const next = p.remove !== false;
          setRemoveOriginalAudio(next);
          executed.push(
            appendLog({
              actionType: action.type,
              description: `Original video audio removal`,
              beforeValue: removeOriginalAudio ? 'Remove' : 'Keep',
              afterValue: next ? 'Remove (Silent original)' : 'Keep soft mix',
              applied: true,
            })
          );
          break;
        }
        case 'set_music_below_voice': {
          const vol = Math.max(5, Math.min(60, Number(p.volume ?? 18)));
          const before = Math.round(project.music.volume * 100);
          onUpdateProject((prev) => ({
            ...prev,
            music: { ...prev.music, volume: vol / 100, autoDuckWhenVoicePlays: true },
          }));
          executed.push(
            appendLog({
              actionType: action.type,
              description: `Lowered music under voice & enabled auto-duck`,
              beforeValue: `${before}%`,
              afterValue: `${vol}% (duck ON)`,
              applied: true,
            })
          );
          break;
        }
        case 'apply_reel_template': {
          const t = String(p.templateId || 'Romantic') as ReelTemplateId;
          onApplyTemplate(t);
          executed.push(
            appendLog({
              actionType: action.type,
              description: `Applied Reel template`,
              beforeValue: project.reelTemplate || 'Romantic',
              afterValue: t,
              applied: true,
            })
          );
          break;
        }
        case 'set_reel_duration': {
          const d = Number(p.duration) === 45 ? 45 : Number(p.duration) === 60 ? 60 : 30;
          onUpdateProject((prev) => ({ ...prev, duration: d }));
          executed.push(
            appendLog({
              actionType: action.type,
              description: `Changed Reel duration`,
              beforeValue: `${project.duration}s`,
              afterValue: `${d}s`,
              applied: true,
            })
          );
          break;
        }
        case 'update_shayari_text': {
          const nextText = String(p.text || '').trim();
          if (nextText) {
            onUpdateProject((prev) => ({ ...prev, shayariText: nextText }));
            setEmotionSampleText(nextText);
            executed.push(
              appendLog({
                actionType: action.type,
                description: `Updated Shayari / script text`,
                afterValue: `${nextText.slice(0, 48)}...`,
                applied: true,
              })
            );
          }
          break;
        }
        case 'save_favorite_voice': {
          const preset = getVoicePresetById(activeVoiceId);
          await onSaveFavoriteVoice({
            id: `fav-voice-${Date.now()}`,
            name: `${preset.label} · ${selectedEmotion.name}`,
            voiceId: preset.id,
            baseGeminiVoice: preset.geminiVoice,
            gender: preset.gender,
            style: selectedEmotion.mappedVoiceStyle,
            emotionId: selectedEmotion.id,
            speed,
            pitch,
            customPrompt: designedPrompt || undefined,
            characteristics: { ...characteristics },
            createdAt: new Date().toISOString(),
          });
          executed.push(
            appendLog({
              actionType: action.type,
              description: `Saved voice to Favourites`,
              afterValue: `${preset.label} · ${selectedEmotion.name}`,
              applied: true,
            })
          );
          break;
        }
        case 'reuse_last_voice': {
          const targetId = learningMemory.lastUsedVoiceId || learningMemory.preferredVoiceId || 'male-romantic';
          const preset = getVoicePresetById(targetId);
          setActiveVoiceId(preset.id);
          setActiveGender(preset.gender);
          if (learningMemory.lastUsedEmotionId) setActiveEmotionId(learningMemory.lastUsedEmotionId);
          executed.push(
            appendLog({
              actionType: action.type,
              description: `Reused previous saved voice`,
              afterValue: `${preset.label} (${preset.geminiVoice})`,
              applied: true,
            })
          );
          break;
        }
        case 'trigger_video_analysis': {
          setActiveTab('video');
          executed.push(
            appendLog({
              actionType: action.type,
              description: `Opened Scene & Video Director tab`,
              afterValue: 'Ready for video analysis',
              applied: true,
            })
          );
          break;
        }
        case 'trigger_scene_narration': {
          setActiveTab('video');
          executed.push(
            appendLog({
              actionType: action.type,
              description: `Opened Scene Narration workflow`,
              applied: true,
            })
          );
          break;
        }
        case 'read_local_tts': {
          const prep = applyPronunciationDictionary(
            emotionSampleText || project.shayariText || 'नमस्ते, मैं रील सुनो वॉयस डायरेक्टर हूँ।',
            learningMemory.pronunciationDictionary
          );
          const sp = speakTextWithLocalBrowserVoice(prep.preparedText, { rate: speed });
          executed.push(
            appendLog({
              actionType: action.type,
              description: sp.started
                ? `Read text via browser voice (${sp.voiceName})`
                : sp.reason || 'Browser speech unavailable',
              applied: sp.started,
            })
          );
          break;
        }
        case 'navigate_section': {
          const sec = String(p.section || 'create') as DashboardSection;
          onNavigateSection(sec);
          executed.push(
            appendLog({
              actionType: action.type,
              description: `Navigated to section`,
              afterValue: sec,
              applied: true,
            })
          );
          break;
        }
      }
    }
    return executed;
  };

  const handleToggleMic = () => {
    setMicNotice('');
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      setMicNotice(
        'Voice mic input (Web Speech API) is not supported in this browser. Type your Hindi/Hinglish command below instead.'
      );
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = micLang;
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript || '';
        if (transcript) {
          setCommandInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
          setMicNotice(`Heard: "${transcript}"`);
        }
      };
      rec.onerror = (ev) => {
        setMicNotice(`Mic notice: ${ev.error}. You can type your command directly.`);
        setIsListening(false);
      };
      rec.onend = () => setIsListening(false);
      recognitionRef.current = rec;
      setIsListening(true);
      rec.start();
    } catch {
      setIsListening(false);
      setMicNotice('Could not start microphone permission. Please type your command.');
    }
  };

  const handleSendCommand = async (overrideText?: string) => {
    const text = (overrideText ?? commandInput).trim();
    if (!text) return;
    setChatError('');
    setIsSendingCmd(true);
    if (!overrideText) setCommandInput('');

    const userMsg: DirectorChatMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      text,
      createdAt: new Date().toISOString(),
    };

    try {
      // Pure local zero-cloud mode runs entirely inside the browser!
      if (providerMode === 'local') {
        const localRes = parseLocalDirectorCommand(text, learningMemory);
        const appliedLogs = await applyDirectorActions(localRes.actions);
        const assistantMsg: DirectorChatMessage = {
          id: `msg-a-${Date.now() + 1}`,
          role: 'assistant',
          text: localRes.reply,
          providerUsed: 'local',
          modelUsed: 'browser-local-parser',
          actionsApplied: appliedLogs,
          createdAt: new Date().toISOString(),
        };
        await onUpdateLearningMemory((prev) => ({
          ...prev,
          providerStats: {
            ...prev.providerStats,
            local: {
              ...prev.providerStats.local,
              successCount: prev.providerStats.local.successCount + 1,
              lastUsedAt: new Date().toISOString(),
              lastSuccessAt: new Date().toISOString(),
            },
          },
        }));
        await onSaveDirectorHistory([...directorHistory, userMsg, assistantMsg]);
        return;
      }

      const stateSummary = `Active voice: ${activeVoiceId} (${activeGender}), emotion: ${activeEmotionId}, speed: ${speed}x, pitch: ${pitch}, removeOriginalAudio: ${removeOriginalAudio}, reelDuration: ${project.duration}s, template: ${project.reelTemplate || 'Romantic'}, musicVol: ${Math.round(project.music.volume * 100)}%.`;

      const res = await fetch('/api/director/command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          providerMode,
          currentStateSummary: stateSummary,
          learningHints: learningMemory.learningEnabled ? learningMemory.preferredStyleHints : [],
        }),
      });
      const data = await parseApiJsonSafe<{
        error?: string;
        providerUsed?: AiProviderId;
        modelUsed?: string;
        reply?: string;
        actions?: DirectorAction[];
        scriptSuggestion?: string;
        fallbackReason?: string;
        quotaWarning?: string;
      }>(res, 'Director');

      if (!res.ok) {
        throw new Error(data.error || `Director error (HTTP ${res.status})`);
      }

      const appliedLogs = await applyDirectorActions(data.actions || []);
      const pUsed: AiProviderId = data.providerUsed || 'local';
      await onUpdateLearningMemory((prev) => ({
        ...prev,
        providerStats: {
          ...prev.providerStats,
          [pUsed]: {
            ...prev.providerStats[pUsed],
            successCount: prev.providerStats[pUsed].successCount + 1,
            quotaHitCount:
              prev.providerStats[pUsed].quotaHitCount + (data.quotaWarning ? 1 : 0),
            lastUsedAt: new Date().toISOString(),
            lastSuccessAt: new Date().toISOString(),
          },
        },
      }));

      const assistantText = data.scriptSuggestion
        ? `${data.reply || 'Prepared updates.'}\n\nSuggested Script:\n${data.scriptSuggestion}`
        : data.reply || 'Director updates applied.';

      const assistantMsg: DirectorChatMessage = {
        id: `msg-a-${Date.now() + 1}`,
        role: 'assistant',
        text: assistantText,
        providerUsed: pUsed,
        modelUsed: data.modelUsed,
        fallbackReason: data.fallbackReason,
        quotaWarning: data.quotaWarning,
        actionsApplied: appliedLogs,
        createdAt: new Date().toISOString(),
      };
      await onSaveDirectorHistory([...directorHistory, userMsg, assistantMsg]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Director command failed.';
      setChatError(msg);
    } finally {
      setIsSendingCmd(false);
    }
  };

  // Generate voice sample for Emotion tab or Comparison Slot A / B
  const synthesizePreviewSample = async (
    textToSpeak: string,
    options: {
      voiceId: VoicePresetId;
      baseGeminiVoice?: VerifiedGeminiVoice;
      customPrompt?: string;
      emotion: EmotionProfile;
      spd: number;
      ptch: number;
    }
  ) => {
    const prep = applyPronunciationDictionary(
      textToSpeak,
      learningMemory.pronunciationDictionary
    );
    const direction = buildEmotionDirectorPrompt(
      options.emotion,
      characteristics,
      learningMemory.learningEnabled ? learningMemory.preferredStyleHints : [],
      varyIntensityArc
    );
    const fullPrompt = options.customPrompt
      ? `${options.customPrompt} ${direction}`
      : direction;

    const res = await fetch('/api/ai/voiceover', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: prep.preparedText,
        voiceId: options.voiceId,
        gender: getVoicePresetById(options.voiceId).gender,
        style: options.emotion.mappedVoiceStyle,
        model: ttsModel,
        speed: options.spd,
        pitch: options.ptch,
        languageHint: 'hi-IN',
        customVoicePrompt: fullPrompt.slice(0, 400),
        baseGeminiVoice: options.baseGeminiVoice,
      }),
    });
    const data = await parseApiJsonSafe<{
      error?: string;
      audioDataUrl?: string;
      durationSec?: number;
      voiceUsed?: string;
      modelUsed?: string;
    }>(res, 'TTS');
    if (!res.ok || !data.audioDataUrl) {
      throw new Error(data.error || 'Voice generation failed.');
    }
    return { ...data, replacements: prep.replacements };
  };

  const handleGenerateEmotionSample = async () => {
    setEmotionMsg('');
    setIsGenEmotionAudio(true);
    try {
      const out = await synthesizePreviewSample(emotionSampleText, {
        voiceId: activeVoiceId,
        emotion: editingEmotion,
        spd: editingEmotion.speed,
        ptch: pitch,
      });
      setEmotionAudioUrl(out.audioDataUrl || '');
      setEmotionMsg(
        `Generated with ${out.voiceUsed} (${out.modelUsed})${out.replacements.length ? ` · Pronunciation applied: ${out.replacements.map((r) => `${r.from}→${r.to}`).join(', ')}` : ''}`
      );
    } catch (err) {
      setEmotionMsg(err instanceof Error ? err.message : 'Generation failed.');
    } finally {
      setIsGenEmotionAudio(false);
    }
  };

  const handleSaveCustomEmotionProfile = async () => {
    const nm = customEmotionName.trim() || `${editingEmotion.name} Custom`;
    const newProf: EmotionProfile = {
      ...editingEmotion,
      id: `custom-em-${Date.now()}`,
      name: nm,
      nameHindi: editingEmotion.nameHindi || nm,
      isCustom: true,
      updatedAt: new Date().toISOString(),
    };
    await onSaveCustomEmotion(newProf);
    setActiveEmotionId(newProf.id);
    setCustomEmotionName('');
    setEmotionMsg(`Saved custom profile "${nm}" locally.`);
  };

  const handleAiDesignVoice = async () => {
    if (!designQuery.trim()) return;
    setIsDesigning(true);
    setDesignStatus('');
    try {
      const res = await fetch('/api/director/design-voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: designQuery.trim(),
          providerMode,
        }),
      });
      const data = await parseApiJsonSafe<{
        error?: string;
        name: string;
        gender: VoiceGender;
        baseGeminiVoice: VerifiedGeminiVoice;
        recommendedEmotionId: string;
        styleDescription: string;
        characteristics: VoiceCharacteristics;
        providerUsed: AiProviderId;
        honestyNote?: string;
        fallbackReason?: string;
      }>(res, 'Voice Design');
      if (!res.ok) throw new Error(data.error || 'Voice design failed.');

      setDesignedName(data.name);
      setActiveGender(data.gender);
      setDesignedBaseVoice(data.baseGeminiVoice);
      setDesignedPrompt(data.styleDescription);
      setCharacteristics(data.characteristics);
      setActiveEmotionId(data.recommendedEmotionId);
      setDesignHonestyNote(data.honestyNote || 'Reusable profile on verified base voice.');
      setDesignStatus(
        `Designed via ${data.providerUsed}${data.fallbackReason ? ` (${data.fallbackReason})` : ''}. Base voice: ${data.baseGeminiVoice}.`
      );
    } catch (err) {
      setDesignStatus(err instanceof Error ? err.message : 'Design failed.');
    } finally {
      setIsDesigning(false);
    }
  };

  const handleGenerateComparisonSlot = async (slot: 'A' | 'B') => {
    setIsGenSlot(slot);
    setDesignStatus('');
    try {
      const isB = slot === 'B';
      const voiceId: VoicePresetId = isB
        ? activeGender === 'Female'
          ? 'female-sweet'
          : 'male-deep'
        : activeVoiceId;
      const out = await synthesizePreviewSample(compareText, {
        voiceId,
        baseGeminiVoice: isB ? designedBaseVoice : getVoicePresetById(voiceId).geminiVoice,
        customPrompt: isB ? designedPrompt || designQuery : undefined,
        emotion: editingEmotion,
        spd: speed,
        ptch: pitch,
      });
      const entry: VoiceComparisonSlot = {
        label: isB ? `Slot B: ${designedName}` : `Slot A: ${getVoicePresetById(voiceId).label}`,
        voiceId: isB && designedPrompt ? 'custom-design' : voiceId,
        voiceLabel: `${out.voiceUsed || designedBaseVoice} (${out.modelUsed || ttsModel})`,
        emotionId: editingEmotion.id,
        styleNote: isB ? designedPrompt || 'Designed profile' : `Preset ${getVoicePresetById(voiceId).label}`,
        providerUsed: 'gemini',
        audioDataUrl: out.audioDataUrl || '',
        durationSec: out.durationSec || 0,
        createdAt: new Date().toISOString(),
      };
      if (isB) setSlotB(entry);
      else setSlotA(entry);
    } catch (err) {
      setDesignStatus(err instanceof Error ? err.message : 'Sample generation failed.');
    } finally {
      setIsGenSlot(null);
    }
  };

  const handleVideoFileSelect = (file: File | null) => {
    setVideoError('');
    setVideoAnalysis(null);
    setSceneItems([]);
    setRenderedSceneResult(null);
    if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
    setVideoFile(file);
    if (file) {
      setVideoPreviewUrl(URL.createObjectURL(file));
    } else {
      setVideoPreviewUrl('');
    }
  };

  const handleAnalyzeVideo = async () => {
    if (!videoFile) return;
    if (!externalConsent) {
      setVideoError('Please check the consent box before sending your uploaded video to Gemini.');
      return;
    }
    setVideoError('');
    setIsAnalyzingVideo(true);
    try {
      const form = new FormData();
      form.append('video', videoFile);
      const res = await fetch('/api/video/analyze', { method: 'POST', body: form });
      const data = await parseApiJsonSafe<{ error?: string; analysis?: VideoAnalysisResult }>(
        res,
        'Video Analysis'
      );
      if (!res.ok || !data.analysis) throw new Error(data.error || 'Video analysis failed.');
      setVideoAnalysis(data.analysis);
      setActiveGender(data.analysis.recommendedVoiceGender);

      // Apply learned scene-to-emotion rules if present
      const lowerSummary = `${data.analysis.summary} ${data.analysis.visualMood}`.toLowerCase();
      const matchedRule = learningMemory.sceneEmotionRules.find((r) =>
        lowerSummary.includes(r.sceneKeyword.toLowerCase())
      );
      const seedEmotion: EmotionProfileId = matchedRule
        ? matchedRule.emotionId
        : 'emotional-storytelling';

      setSceneItems(
        (data.analysis.scenes || []).map((s, idx) => ({
          id: `scene-${idx + 1}`,
          startSec: s.startSec,
          endSec: s.endSec,
          sceneLabel: s.label,
          visualContext: s.description,
          narrationText: '',
          emotionId: seedEmotion,
          intensity: 65 + (idx % 2 === 1 ? 15 : 0),
          deliveryInstruction: 'Grounded expressive tone matching the visual scene.',
          approved: true,
        }))
      );
    } catch (err) {
      setVideoError(err instanceof Error ? err.message : 'Video analysis failed.');
    } finally {
      setIsAnalyzingVideo(false);
    }
  };

  const handleGenerateSceneScript = async () => {
    if (!videoAnalysis || sceneItems.length === 0) return;
    setVideoError('');
    setIsGeneratingScenes(true);
    try {
      const res = await fetch('/api/director/scene-script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenes: sceneItems.map((s) => ({
            startSec: s.startSec,
            endSec: s.endSec,
            label: s.sceneLabel,
            description: s.visualContext,
          })),
          analysisSummary: videoAnalysis.summary,
          language: sceneLanguage,
          userIdea: sceneUserIdea,
          learningHints: learningMemory.learningEnabled ? learningMemory.preferredStyleHints : [],
          providerMode: providerMode === 'local' ? 'auto' : providerMode,
        }),
      });
      const data = await parseApiJsonSafe<{
        error?: string;
        scenes?: SceneNarrationItem[];
        recommendedVoiceId?: VoicePresetId;
        recommendedGender?: VoiceGender;
      }>(res, 'Scene Script');
      if (!res.ok || !data.scenes) throw new Error(data.error || 'Scene script generation failed.');
      setSceneItems(data.scenes);
      if (data.recommendedVoiceId) setActiveVoiceId(getVoicePresetById(data.recommendedVoiceId).id);
      if (data.recommendedGender) setActiveGender(data.recommendedGender);
    } catch (err) {
      setVideoError(err instanceof Error ? err.message : 'Could not generate scene scripts.');
    } finally {
      setIsGeneratingScenes(false);
    }
  };

  const handleRunMultiSceneTts = async () => {
    setConfirmBatchOpen(false);
    setVideoError('');
    setIsSynthesizingBatch(true);
    try {
      const scenesPayload = sceneItems
        .filter((s) => s.approved && s.narrationText.trim())
        .map((s) => ({
          ...s,
          narrationText: applyPronunciationDictionary(
            s.narrationText,
            learningMemory.pronunciationDictionary
          ).preparedText,
        }));

      const res = await fetch('/api/ai/tts-multi-scene', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenes: scenesPayload,
          voiceId: activeVoiceId,
          gender: activeGender,
          style: editingEmotion.mappedVoiceStyle,
          model: ttsModel,
          languageHint: sceneLanguage === 'english' ? 'en-IN' : 'hi-IN',
          customVoicePrompt: designedPrompt || undefined,
          baseGeminiVoice: designedPrompt ? designedBaseVoice : undefined,
        }),
      });
      const data = await parseApiJsonSafe<{
        error?: string;
        clips?: Array<{
          id: string;
          audioDataUrl: string;
          durationSec: number;
          voiceUsed: string;
        }>;
      }>(res, 'Multi-Scene TTS');

      if (!res.ok || !data.clips) throw new Error(data.error || 'Batch scene TTS failed.');

      setSceneItems((prev) =>
        prev.map((item) => {
          const hit = data.clips?.find((c) => c.id === item.id);
          return hit
            ? {
                ...item,
                audioDataUrl: hit.audioDataUrl,
                audioDurationSec: hit.durationSec,
                voiceUsed: hit.voiceUsed,
              }
            : item;
        })
      );
    } catch (err) {
      setVideoError(err instanceof Error ? err.message : 'Multi-scene voiceover failed.');
    } finally {
      setIsSynthesizingBatch(false);
    }
  };

  const handleRenderSceneVideo = async () => {
    if (!videoFile) return;
    const readyClips = sceneItems.filter((s) => s.audioDataUrl);
    if (readyClips.length === 0) {
      setVideoError('Generate voiceover for at least one scene before rendering.');
      return;
    }
    setVideoError('');
    setIsRenderingSceneVideo(true);
    try {
      const form = new FormData();
      form.append('video', videoFile);
      form.append('removeOriginalAudio', String(removeOriginalAudio));
      form.append('voiceVolume', '1.0');
      form.append('musicVolume', String(project.music.volume || 0.18));
      form.append(
        'sceneClipsJson',
        JSON.stringify(
          readyClips.map((c) => ({
            startSec: c.startSec,
            audioDataUrl: c.audioDataUrl,
          }))
        )
      );
      const res = await fetch('/api/video/scene-voiceover-render', {
        method: 'POST',
        body: form,
      });
      const data = await parseApiJsonSafe<{
        error?: string;
        previewUrl: string;
        downloadUrl: string;
        filename: string;
        scenesMixed: number;
        originalAudioRemoved: boolean;
      }>(res, 'Scene Render');
      if (!res.ok) throw new Error(data.error || 'Render failed.');
      setRenderedSceneResult(data);
    } catch (err) {
      setVideoError(err instanceof Error ? err.message : 'Scene video render failed.');
    } finally {
      setIsRenderingSceneVideo(false);
    }
  };

  const sentenceArc = varySentenceIntensity(emotionSampleText, editingEmotion);
  const voiceOptions = activeGender === 'Female' ? FEMALE_VOICE_PRESETS : MALE_VOICE_PRESETS;
  const approvedScenesCount = sceneItems.filter((s) => s.approved && s.narrationText.trim()).length;

  return (
    <div className="space-y-5 max-w-6xl mx-auto">
      {/* Header & Provider Router Bar */}
      <div className="rounded-2xl border border-violet-300/15 bg-gradient-to-br from-[#160f26] via-[#120d1d] to-[#1a1026] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2 font-display">
              <BrainCircuit className="w-6 h-6 text-pink-400 shrink-0" />
              <span>ReelSuno AI Voice Director</span>
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400">
              {showHindiTips
                ? 'हिंदी/Hinglish में बोलें या लिखें — यह असिस्टेंट आपके असली वॉइस, इमोशन और रील सेटिंग्स बदलता है।'
                : 'Speak or type Hindi/Hinglish creative commands that directly update ReelSuno settings, emotions & scenes.'}
            </p>
          </div>

          {/* Intelligent Provider Selector */}
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'auto', label: 'Automatic' },
                { id: 'gemini', label: 'Gemini Only' },
                { id: 'openai', label: 'GPT Only' },
                { id: 'local', label: 'Local Only' },
              ] as Array<{ id: ProviderSelectionMode; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setProviderMode(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  providerMode === opt.id
                    ? 'bg-gradient-to-r from-violet-600 to-pink-600 text-white border-transparent'
                    : 'bg-[#0e0a17] text-zinc-300 border-violet-300/15 hover:border-violet-400/40'
                }`}
              >
                {opt.label}
              </button>
            ))}
            <button
              type="button"
              onClick={onRefreshServerStatus}
              title="Refresh provider health"
              className="p-2 rounded-lg bg-[#0e0a17] border border-violet-300/15 text-zinc-300 hover:text-white cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Provider Health Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {(serverStatus.providers || []).map((prov) => (
            <div
              key={prov.id}
              className="rounded-xl border border-violet-300/12 bg-[#0d0915]/80 p-3 flex items-start gap-2.5"
            >
              <Activity
                className={`w-4 h-4 shrink-0 mt-0.5 ${
                  prov.available
                    ? 'text-emerald-400'
                    : prov.configured
                      ? 'text-amber-400'
                      : 'text-zinc-500'
                }`}
              />
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-zinc-100 truncate">{prov.label}</span>
                  <span
                    className={`text-[10px] font-semibold uppercase ${
                      prov.available
                        ? 'text-emerald-300'
                        : prov.configured
                          ? 'text-amber-300'
                          : 'text-zinc-500'
                    }`}
                  >
                    {prov.available ? 'Ready' : prov.configured ? 'Limited' : 'Not set'}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 leading-snug">{prov.statusMessage}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Sub-navigation Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-1">
          {(
            [
              { id: 'chat', label: 'Director Commands', icon: Sparkles },
              { id: 'emotion', label: 'Emotion Engine (20)', icon: SlidersHorizontal },
              { id: 'design', label: 'Voice Design & Compare', icon: Wand2 },
              { id: 'video', label: 'Scene & Video Director', icon: Film },
              { id: 'learning', label: 'Learning & Privacy', icon: ShieldCheck },
            ] as Array<{ id: DirectorTab; label: string; icon: React.ComponentType<{ className?: string }> }>
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                  active
                    ? 'bg-violet-600/25 border-pink-400/40 text-white'
                    : 'bg-[#0d0915] border-violet-300/12 text-zinc-400 hover:text-zinc-100'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-pink-400' : ''}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ══ TAB 1: DIRECTOR CHAT & NATURAL VOICE COMMANDS ══ */}
      {activeTab === 'chat' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 rounded-2xl border border-violet-300/15 bg-[#120d1d] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-semibold text-white">
                Natural Hindi / Hinglish Command Studio
              </div>
              <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                <select
                  value={micLang}
                  onChange={(e) => setMicLang(e.target.value as 'hi-IN' | 'en-IN')}
                  className="px-2 py-1 rounded-md bg-[#0d0915] border border-violet-300/15 text-zinc-200"
                >
                  <option value="hi-IN">Mic: Hindi / Hinglish (hi-IN)</option>
                  <option value="en-IN">Mic: Indian English (en-IN)</option>
                </select>
                {directorHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onSaveDirectorHistory([])}
                    className="text-zinc-500 hover:text-pink-300 cursor-pointer"
                  >
                    Clear chat
                  </button>
                )}
              </div>
            </div>

            {/* Quick Example Chips */}
            <div className="flex flex-wrap gap-1.5">
              {QUICK_COMMANDS.map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  onClick={() => handleSendCommand(cmd)}
                  disabled={isSendingCmd}
                  className="px-2.5 py-1.5 rounded-lg bg-[#1a122a] hover:bg-violet-500/20 border border-violet-300/15 text-[11px] text-violet-200 cursor-pointer disabled:opacity-50"
                >
                  {cmd}
                </button>
              ))}
            </div>

            {/* Chat Conversation Feed */}
            <div className="max-h-[380px] overflow-y-auto space-y-3 pr-1">
              {directorHistory.length === 0 && (
                <div className="rounded-xl border border-dashed border-violet-300/20 p-6 text-center text-xs text-zinc-400">
                  Koi bhi command bolein ya likhein — jaise &ldquo;Emotional female voice banao, thodi soft aur sweet&rdquo; ya &ldquo;Original video audio hata do&rdquo;.
                </div>
              )}
              {directorHistory.map((msg) => (
                <div
                  key={msg.id}
                  className={`rounded-xl p-3.5 text-xs space-y-2 ${
                    msg.role === 'user'
                      ? 'bg-violet-600/20 border border-violet-400/25 text-white ml-6'
                      : 'bg-[#0d0915] border border-violet-300/12 text-zinc-200 mr-4'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[10px] text-zinc-400">
                    <span className="font-semibold uppercase tracking-wider">
                      {msg.role === 'user'
                        ? 'You'
                        : `Director · ${msg.providerUsed || 'local'}${msg.modelUsed ? ` (${msg.modelUsed})` : ''}`}
                    </span>
                  </div>
                  <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                  {msg.fallbackReason && (
                    <div className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-400/20 rounded-lg px-2.5 py-1.5">
                      {msg.fallbackReason}
                    </div>
                  )}
                  {msg.actionsApplied && msg.actionsApplied.length > 0 && (
                    <div className="pt-1 space-y-1">
                      {msg.actionsApplied.map((act) => (
                        <div
                          key={act.id}
                          className="flex items-center gap-1.5 text-[11px] text-emerald-300"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {act.description}
                            {act.afterValue ? `: ${act.afterValue}` : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {micNotice && (
              <p className="text-[11px] text-violet-300 bg-violet-500/10 border border-violet-400/20 rounded-lg px-3 py-2">
                {micNotice}
              </p>
            )}
            {chatError && (
              <p className="text-[11px] text-rose-300 bg-rose-500/10 border border-rose-400/25 rounded-lg px-3 py-2">
                {chatError}
              </p>
            )}

            {/* Input Row */}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleToggleMic}
                title="Voice command input"
                className={`min-h-[44px] px-3.5 rounded-xl border flex items-center justify-center shrink-0 cursor-pointer ${
                  isListening
                    ? 'bg-rose-600/30 border-rose-400 text-rose-200'
                    : 'bg-[#0d0915] border-violet-300/20 text-zinc-200 hover:border-pink-400/40'
                }`}
              >
                {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
              <input
                type="text"
                value={commandInput}
                onChange={(e) => setCommandInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendCommand();
                  }
                }}
                placeholder="Type Hindi/Hinglish command... (e.g., 'Sad female voice aur music kam karo')"
                className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#0d0915] border border-violet-300/20 text-xs sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-pink-400/60"
              />
              <button
                type="button"
                onClick={() => handleSendCommand()}
                disabled={isSendingCmd || !commandInput.trim()}
                className="min-h-[44px] px-4 rounded-xl bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isSendingCmd ? 'Thinking...' : 'Run'}</span>
              </button>
            </div>
          </div>

          {/* Right Panel: Live State & Exact Changes Diff */}
          <div className="space-y-4">
            <div className="rounded-2xl border border-violet-300/15 bg-[#120d1d] p-4 space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-violet-300">
                Active Studio Settings
              </h2>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-zinc-400">Voice</span>
                  <span className="text-white font-medium">
                    {getVoicePresetById(activeVoiceId).label} ({activeGender})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Emotion</span>
                  <span className="text-pink-300 font-medium">{selectedEmotion.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Speed / Pitch</span>
                  <span className="text-white">
                    {speed}x · {pitch >= 0 ? `+${pitch}` : pitch}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Original video audio</span>
                  <span className={removeOriginalAudio ? 'text-emerald-300' : 'text-amber-300'}>
                    {removeOriginalAudio ? 'Removed (Clean dub)' : 'Kept soft'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Reel template / length</span>
                  <span className="text-white">
                    {project.reelTemplate || 'Romantic'} · {project.duration}s
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">TTS Model</span>
                  <select
                    value={ttsModel}
                    onChange={(e) => setTtsModel(e.target.value as TtsModelId)}
                    className="bg-[#0d0915] border border-violet-300/15 rounded px-1.5 py-0.5 text-[11px] text-white"
                  >
                    <option value="gemini-3.8-flash-tts">Flash TTS (HQ)</option>
                    <option value="gemini-3.8-flash-lite-tts">Flash Lite (Quota cap)</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-violet-300/15 bg-[#120d1d] p-4 space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-violet-300">
                Exact Changes Log
              </h2>
              <div className="max-h-56 overflow-y-auto space-y-2">
                {actionLogs.length === 0 ? (
                  <p className="text-[11px] text-zinc-500">
                    Run a Director command to see exact live before/after state changes.
                  </p>
                ) : (
                  actionLogs.map((l) => (
                    <div
                      key={l.id}
                      className="rounded-lg bg-[#0d0915] border border-violet-300/10 p-2 text-[11px]"
                    >
                      <div className="flex justify-between text-zinc-300 font-medium">
                        <span>{l.description}</span>
                        <span className="text-zinc-500">{l.timestamp}</span>
                      </div>
                      {(l.beforeValue || l.afterValue) && (
                        <div className="text-emerald-300 mt-0.5">
                          {l.beforeValue ? `${l.beforeValue} → ` : ''}
                          {l.afterValue}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══ TAB 2: 20-PROFILE EMOTION ENGINE ══ */}
      {activeTab === 'emotion' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 rounded-2xl border border-violet-300/15 bg-[#120d1d] p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-white">
                20 Emotion Profiles · भावुक इंजन ({allEmotions.length})
              </h2>
              <label className="flex items-center gap-1.5 text-[11px] text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={varyIntensityArc}
                  onChange={(e) => setVaryIntensityArc(e.target.checked)}
                />
                Vary intensity per sentence
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {allEmotions.map((em) => {
                const active = activeEmotionId === em.id;
                return (
                  <button
                    key={em.id}
                    type="button"
                    onClick={() => {
                      setActiveEmotionId(em.id);
                      setSpeed(em.speed);
                    }}
                    className={`rounded-xl p-2.5 text-left border transition-colors cursor-pointer ${
                      active
                        ? 'bg-gradient-to-br from-violet-600/30 to-pink-600/20 border-pink-400/50 text-white'
                        : 'bg-[#0d0915] border-violet-300/12 text-zinc-300 hover:border-violet-400/35'
                    }`}
                  >
                    <div className="text-xs font-semibold truncate">{em.name}</div>
                    <div className="text-[10px] text-zinc-500 truncate">{em.nameHindi}</div>
                  </button>
                );
              })}
            </div>

            {/* Editable Parameter Sliders */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-violet-300/10">
              {(
                [
                  { key: 'intensity', label: 'Intensity' },
                  { key: 'pauseTiming', label: 'Pause Timing' },
                  { key: 'vocalEnergy', label: 'Vocal Energy' },
                  { key: 'warmth', label: 'Warmth' },
                  { key: 'clarity', label: 'Clarity' },
                ] as const
              ).map(({ key, label }) => (
                <label key={key} className="space-y-1 text-xs">
                  <div className="flex justify-between text-zinc-300">
                    <span>{label}</span>
                    <span className="text-pink-300 font-semibold">{editingEmotion[key]}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={editingEmotion[key]}
                    onChange={(e) =>
                      setEditingEmotion((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                    }
                    className="w-full accent-pink-500"
                  />
                </label>
              ))}

              <label className="space-y-1 text-xs">
                <div className="flex justify-between text-zinc-300">
                  <span>Speed</span>
                  <span className="text-pink-300 font-semibold">{editingEmotion.speed}x</span>
                </div>
                <input
                  type="range"
                  min={0.75}
                  max={1.35}
                  step={0.01}
                  value={editingEmotion.speed}
                  onChange={(e) =>
                    setEditingEmotion((prev) => ({ ...prev, speed: Number(e.target.value) }))
                  }
                  className="w-full accent-violet-500"
                />
              </label>

              <label className="space-y-1 text-xs sm:col-span-2">
                <span className="text-zinc-300">Pitch Direction</span>
                <select
                  value={editingEmotion.pitchDirection}
                  onChange={(e) =>
                    setEditingEmotion((prev) => ({
                      ...prev,
                      pitchDirection: e.target.value as PitchDirection,
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#0d0915] border border-violet-300/15 text-xs text-white"
                >
                  <option value="lower">Lower / Deep</option>
                  <option value="steady">Steady / Balanced</option>
                  <option value="slightly-higher">Slightly Higher / Bright</option>
                  <option value="rising-emotional">Rising Emotional Arc</option>
                  <option value="falling-soft">Falling Soft Ending</option>
                </select>
              </label>

              <label className="space-y-1 text-xs sm:col-span-2">
                <span className="text-zinc-300">Acting / Delivery Instruction</span>
                <textarea
                  rows={2}
                  value={editingEmotion.deliveryInstructions}
                  onChange={(e) =>
                    setEditingEmotion((prev) => ({
                      ...prev,
                      deliveryInstructions: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#0d0915] border border-violet-300/15 text-xs text-white"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={customEmotionName}
                onChange={(e) => setCustomEmotionName(e.target.value)}
                placeholder="Save as custom profile name..."
                className="flex-1 min-w-[180px] px-3 py-2 rounded-lg bg-[#0d0915] border border-violet-300/15 text-xs text-white"
              />
              <button
                type="button"
                onClick={handleSaveCustomEmotionProfile}
                className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Bookmark className="w-3.5 h-3.5" />
                Save Profile
              </button>
              {editingEmotion.isCustom && (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteCustomEmotion(editingEmotion.id);
                    setActiveEmotionId('emotional-storytelling');
                  }}
                  className="px-3 py-2 rounded-lg border border-rose-400/30 text-rose-300 text-xs cursor-pointer"
                >
                  Delete
                </button>
              )}
            </div>
          </div>

          {/* Right Panel: Sentence Intensity Arc + Test Audio */}
          <div className="space-y-4">
            <div className="rounded-2xl border border-violet-300/15 bg-[#120d1d] p-4 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-violet-300">
                Test Emotion & Sentence Arc
              </h3>
              <select
                value={activeVoiceId}
                onChange={(e) => setActiveVoiceId(e.target.value as VoicePresetId)}
                className="w-full px-3 py-2 rounded-lg bg-[#0d0915] border border-violet-300/15 text-xs text-white"
              >
                {[...MALE_VOICE_PRESETS, ...FEMALE_VOICE_PRESETS].map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.gender}: {v.label} ({v.geminiVoice})
                  </option>
                ))}
              </select>
              <textarea
                rows={3}
                value={emotionSampleText}
                onChange={(e) => setEmotionSampleText(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0d0915] border border-violet-300/15 text-xs text-white"
              />

              {varyIntensityArc && sentenceArc.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] text-zinc-400">Sentence-by-sentence intensity:</div>
                  {sentenceArc.map((s) => (
                    <div key={s.index} className="rounded-lg bg-[#0d0915] p-2 text-[11px] space-y-1">
                      <div className="flex justify-between text-zinc-300">
                        <span className="truncate pr-2">L{s.index}: {s.cue}</span>
                        <span className="text-pink-300 font-semibold">{s.intensity}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-violet-950 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-violet-500 to-pink-500"
                          style={{ width: `${s.intensity}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={handleGenerateEmotionSample}
                disabled={isGenEmotionAudio}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-pink-600 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
              >
                {isGenEmotionAudio ? 'Generating Hindi Sample...' : 'Generate Emotion Sample (Gemini TTS)'}
              </button>

              {emotionMsg && <p className="text-[11px] text-emerald-300">{emotionMsg}</p>}
              {emotionAudioUrl && (
                <audio controls src={emotionAudioUrl} className="w-full h-9" />
              )}
            </div>

            <VoiceFeedbackBar
              compact
              onSubmitFeedback={onVoiceFeedback}
              providerUsed="gemini"
              voiceId={activeVoiceId}
              emotionId={editingEmotion.id}
              contextLabel={`Emotion Lab: ${editingEmotion.name}`}
              learningEnabled={learningMemory.learningEnabled}
            />
          </div>
        </div>
      )}

      {/* ══ TAB 3: VOICE DESIGN LAB & COMPARISON ══ */}
      {activeTab === 'design' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-2xl border border-violet-300/15 bg-[#120d1d] p-4 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-white">Voice Design Lab</h2>
                  <p className="text-[11px] text-zinc-400">
                    Describe your dream Hindi voice in natural Hindi or Hinglish.
                  </p>
                </div>
                <span className="text-[10px] px-2 py-1 rounded bg-amber-500/12 border border-amber-400/25 text-amber-200">
                  Reusable Profile
                </span>
              </div>

              <div className="rounded-xl bg-amber-500/8 border border-amber-400/20 p-3 text-[11px] text-amber-200/90 flex gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
                <span>{designHonestyNote}</span>
              </div>

              <textarea
                rows={2}
                value={designQuery}
                onChange={(e) => setDesignQuery(e.target.value)}
                placeholder='e.g. "Ek aisi female voice banao jo bahut madhur, soft aur emotional ho, Lucknowi andaaz me."'
                className="w-full px-3 py-2 rounded-xl bg-[#0d0915] border border-violet-300/20 text-xs text-white"
              />
              <button
                type="button"
                onClick={handleAiDesignVoice}
                disabled={isDesigning || !designQuery.trim()}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-pink-600 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
              >
                {isDesigning ? 'Designing Voice Profile...' : 'Design Voice Profile from Description'}
              </button>
              {designStatus && <p className="text-[11px] text-violet-300">{designStatus}</p>}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-violet-300/10">
                <label className="text-xs space-y-1">
                  <span className="text-zinc-400">Profile Name</span>
                  <input
                    type="text"
                    value={designedName}
                    onChange={(e) => setDesignedName(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg bg-[#0d0915] border border-violet-300/15 text-xs text-white"
                  />
                </label>
                <label className="text-xs space-y-1">
                  <span className="text-zinc-400">Verified Base Voice</span>
                  <select
                    value={designedBaseVoice}
                    onChange={(e) => setDesignedBaseVoice(e.target.value as VerifiedGeminiVoice)}
                    className="w-full px-3 py-1.5 rounded-lg bg-[#0d0915] border border-violet-300/15 text-xs text-white"
                  >
                    {VERIFIED_GEMINI_VOICES.map((v) => (
                      <option key={v.voice} value={v.voice}>
                        {v.gender} · {v.voice} ({v.toneHint})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs space-y-1 sm:col-span-2">
                  <span className="text-zinc-400">Regional Pronunciation Target</span>
                  <select
                    value={characteristics.regionalPronunciation}
                    onChange={(e) =>
                      setCharacteristics((prev) => ({
                        ...prev,
                        regionalPronunciation: e.target.value as VoiceCharacteristics['regionalPronunciation'],
                      }))
                    }
                    className="w-full px-3 py-1.5 rounded-lg bg-[#0d0915] border border-violet-300/15 text-xs text-white"
                  >
                    <option value="standard-hindi">Standard Hindi (शुद्ध हिंदी)</option>
                    <option value="lucknow-urdu">Lucknowi / Urdu Shayari Nuqta</option>
                    <option value="hinglish-urban">Modern Hinglish Urban</option>
                    <option value="soft-north-indian">Soft North Indian</option>
                    <option value="english-indian">Natural Indian English</option>
                  </select>
                </label>
              </div>

              {/* 8 Numeric Voice Characteristics Sliders */}
              <div className="grid grid-cols-2 gap-3">
                {(
                  [
                    ['sweetness', 'Sweetness'],
                    ['warmth', 'Warmth'],
                    ['depth', 'Depth'],
                    ['naturalness', 'Naturalness'],
                    ['clarity', 'Clarity'],
                    ['softness', 'Softness'],
                    ['expressiveness', 'Expressiveness'],
                    ['emotionalActing', 'Emotional Acting'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="text-[11px] space-y-0.5">
                    <div className="flex justify-between text-zinc-300">
                      <span>{label}</span>
                      <span className="text-pink-300">{characteristics[key]}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={characteristics[key]}
                      onChange={(e) =>
                        setCharacteristics((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                      }
                      className="w-full accent-pink-500"
                    />
                  </label>
                ))}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const p: DesignedVoicePersona = {
                      id: `persona-${Date.now()}`,
                      name: designedName.trim() || 'Custom Persona',
                      gender: activeGender,
                      baseGeminiVoice: designedBaseVoice,
                      styleDescription:
                        designedPrompt || buildEmotionDirectorPrompt(editingEmotion, characteristics),
                      defaultStyle: editingEmotion.mappedVoiceStyle,
                      createdAt: new Date().toISOString(),
                    };
                    await onSavePersona(p);
                    setDesignStatus(`Saved "${p.name}" to Voice Personas.`);
                  }}
                  className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer"
                >
                  Save Persona
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await onSaveFavoriteVoice({
                      id: `fav-v-${Date.now()}`,
                      name: designedName.trim() || 'Favourite Voice',
                      voiceId: 'custom-design',
                      baseGeminiVoice: designedBaseVoice,
                      gender: activeGender,
                      style: editingEmotion.mappedVoiceStyle,
                      emotionId: editingEmotion.id,
                      speed,
                      pitch,
                      customPrompt: designedPrompt || designQuery,
                      characteristics: { ...characteristics },
                      createdAt: new Date().toISOString(),
                    });
                    setDesignStatus(`Saved "${designedName}" to Favourite Voices.`);
                  }}
                  className="px-4 py-2 rounded-lg border border-pink-400/40 text-pink-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Heart className="w-3.5 h-3.5" />
                  Save Favourite
                </button>
              </div>
            </div>

            {/* Side-by-Side A vs B Comparison */}
            <div className="rounded-2xl border border-violet-300/15 bg-[#120d1d] p-4 space-y-4">
              <h2 className="text-sm font-semibold text-white">Voice Comparison (A vs B)</h2>
              <textarea
                rows={2}
                value={compareText}
                onChange={(e) => setCompareText(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0d0915] border border-violet-300/15 text-xs text-white"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(['A', 'B'] as const).map((slot) => {
                  const data = slot === 'A' ? slotA : slotB;
                  const ref = slot === 'A' ? audioRefA : audioRefB;
                  return (
                    <div
                      key={slot}
                      className="rounded-xl bg-[#0d0915] border border-violet-300/15 p-3 space-y-2.5"
                    >
                      <div className="text-xs font-semibold text-violet-200">
                        {slot === 'A' ? 'Sample A (Current Preset)' : 'Sample B (Designed Profile)'}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleGenerateComparisonSlot(slot)}
                        disabled={isGenSlot !== null}
                        className="w-full py-2 rounded-lg bg-violet-600/25 hover:bg-violet-600/40 border border-violet-400/30 text-xs text-white cursor-pointer disabled:opacity-50"
                      >
                        {isGenSlot === slot ? 'Generating...' : `Generate Slot ${slot}`}
                      </button>
                      {data && (
                        <div className="space-y-1.5">
                          <div className="text-[11px] text-zinc-400 truncate">{data.voiceLabel}</div>
                          <audio
                            ref={ref}
                            src={data.audioDataUrl}
                            onEnded={() => setPlayingSlot(null)}
                            className="w-full h-8"
                            controls
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const other = slot === 'A' ? audioRefB.current : audioRefA.current;
                              if (other) other.pause();
                              if (playingSlot === slot) {
                                ref.current?.pause();
                                setPlayingSlot(null);
                              } else {
                                ref.current?.play();
                                setPlayingSlot(slot);
                              }
                            }}
                            className="inline-flex items-center gap-1 text-[11px] text-pink-300 cursor-pointer"
                          >
                            {playingSlot === slot ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                            {playingSlot === slot ? 'Pause' : 'Play Solo'}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Saved Favourite Voices & Personas */}
              <div className="pt-3 border-t border-violet-300/10 space-y-2">
                <h3 className="text-xs font-semibold text-violet-300">
                  Saved Favourite Voices ({favoriteVoices.length}) · Personas ({savedPersonas.length})
                </h3>
                <div className="max-h-44 overflow-y-auto space-y-1.5">
                  {favoriteVoices.map((fav) => (
                    <div
                      key={fav.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-[#0d0915] border border-violet-300/10 px-3 py-2 text-[11px]"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setDesignedName(fav.name);
                          setDesignedBaseVoice(fav.baseGeminiVoice);
                          setActiveGender(fav.gender);
                          if (fav.customPrompt) setDesignedPrompt(fav.customPrompt);
                          if (fav.characteristics) setCharacteristics(fav.characteristics);
                          if (fav.emotionId) setActiveEmotionId(fav.emotionId);
                          setDesignStatus(`Loaded favourite "${fav.name}".`);
                        }}
                        className="text-left text-zinc-200 hover:text-white truncate cursor-pointer"
                      >
                        {fav.name} · {fav.baseGeminiVoice}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteFavoriteVoice(fav.id)}
                        className="text-zinc-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  {favoriteVoices.length === 0 && (
                    <p className="text-[11px] text-zinc-500">No favourite voices saved yet.</p>
                  )}
                </div>
              </div>
            </div>
          </div>

          <VoiceFeedbackBar
            onSubmitFeedback={onVoiceFeedback}
            providerUsed="gemini"
            voiceId={designedBaseVoice}
            emotionId={editingEmotion.id}
            contextLabel="Voice Design Lab"
            learningEnabled={learningMemory.learningEnabled}
          />
        </div>
      )}

      {/* ══ TAB 4: SCENE & VIDEO EMOTION DIRECTOR ══ */}
      {activeTab === 'video' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-violet-300/15 bg-[#120d1d] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Scene-by-Scene Video Emotion Director
                </h2>
                <p className="text-[11px] text-zinc-400">
                  Gemini inspects visible context & scene changes (never claims certainty about hidden inner feelings).
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={removeOriginalAudio}
                  onChange={(e) => setRemoveOriginalAudio(e.target.checked)}
                />
                Remove original video audio
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-3">
                <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-violet-400/35 bg-[#0d0915] p-5 text-center cursor-pointer hover:border-pink-400/50">
                  <Upload className="w-6 h-6 text-pink-400 mb-2" />
                  <span className="text-xs font-semibold text-white">
                    {videoFile ? videoFile.name : 'Upload MP4 / WebM / MOV video'}
                  </span>
                  <span className="text-[11px] text-zinc-500 mt-1">
                    Max {serverStatus.maxVideoUploadMb || 80} MB · Server FFmpeg {serverStatus.ffmpegVideoAvailable ? 'Ready' : 'Unavailable'}
                  </span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    className="hidden"
                    onChange={(e) => handleVideoFileSelect(e.target.files?.[0] || null)}
                  />
                </label>

                <label className="flex items-start gap-2 rounded-xl bg-[#0d0915] border border-violet-300/15 p-3 text-[11px] text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={externalConsent}
                    onChange={(e) => setExternalConsent(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    I consent to uploading a compressed proxy of this video to the configured external AI provider (Gemini) solely for visual scene analysis.
                  </span>
                </label>

                <button
                  type="button"
                  onClick={handleAnalyzeVideo}
                  disabled={!videoFile || !externalConsent || isAnalyzingVideo}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-pink-600 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                >
                  {isAnalyzingVideo ? 'Analyzing Video Scenes...' : 'Analyze Video & Detect Scenes'}
                </button>
              </div>

              <div className="space-y-3">
                {videoPreviewUrl ? (
                  <video
                    src={videoPreviewUrl}
                    controls
                    className="w-full max-h-64 rounded-xl bg-black border border-violet-300/15"
                  />
                ) : (
                  <div className="h-44 rounded-xl bg-[#0d0915] border border-violet-300/10 flex items-center justify-center text-xs text-zinc-500">
                    Video preview will appear here
                  </div>
                )}

                {videoAnalysis && (
                  <div className="rounded-xl bg-[#0d0915] border border-violet-300/15 p-3 text-[11px] space-y-1 text-zinc-300">
                    <div>
                      <strong className="text-violet-200">Visible context:</strong> {videoAnalysis.summary}
                    </div>
                    <div>
                      <strong className="text-violet-200">Mood indicators:</strong> {videoAnalysis.visualMood} ·{' '}
                      {videoAnalysis.durationSec.toFixed(1)}s · {videoAnalysis.scenes.length} scenes
                    </div>
                    <div className="text-zinc-500">{videoAnalysis.safetyNote}</div>
                  </div>
                )}
              </div>
            </div>

            {videoError && (
              <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-400/25 rounded-lg px-3 py-2">
                {videoError}
              </p>
            )}

            {/* Scene Script Generator Controls */}
            {videoAnalysis && sceneItems.length > 0 && (
              <div className="space-y-3 pt-3 border-t border-violet-300/10">
                <div className="flex flex-wrap gap-2 items-center">
                  <select
                    value={sceneLanguage}
                    onChange={(e) => setSceneLanguage(e.target.value as 'hindi' | 'hinglish' | 'english')}
                    className="px-3 py-2 rounded-lg bg-[#0d0915] border border-violet-300/15 text-xs text-white"
                  >
                    <option value="hindi">Hindi (Devanagari)</option>
                    <option value="hinglish">Hinglish</option>
                    <option value="english">Indian English</option>
                  </select>
                  <select
                    value={activeVoiceId}
                    onChange={(e) => setActiveVoiceId(e.target.value as VoicePresetId)}
                    className="px-3 py-2 rounded-lg bg-[#0d0915] border border-violet-300/15 text-xs text-white"
                  >
                    {voiceOptions.map((v) => (
                      <option key={v.id} value={v.id}>
                        Consistent Speaker: {v.label} ({v.geminiVoice})
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={sceneUserIdea}
                    onChange={(e) => setSceneUserIdea(e.target.value)}
                    placeholder="Optional direction (e.g., 'Soft poetic hook')"
                    className="flex-1 min-w-[180px] px-3 py-2 rounded-lg bg-[#0d0915] border border-violet-300/15 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={handleGenerateSceneScript}
                    disabled={isGeneratingScenes}
                    className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                  >
                    {isGeneratingScenes ? 'Writing...' : 'Generate Scene Scripts'}
                  </button>
                </div>

                {/* Per-Scene Editable Cards */}
                <div className="space-y-3">
                  {sceneItems.map((sc, idx) => (
                    <div
                      key={sc.id}
                      className="rounded-xl bg-[#0d0915] border border-violet-300/15 p-3.5 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <label className="flex items-center gap-2 font-semibold text-white">
                          <input
                            type="checkbox"
                            checked={sc.approved}
                            onChange={(e) =>
                              setSceneItems((prev) =>
                                prev.map((x) =>
                                  x.id === sc.id ? { ...x, approved: e.target.checked } : x
                                )
                              )
                            }
                          />
                          <span>
                            Scene {idx + 1}: {sc.sceneLabel} ({sc.startSec.toFixed(1)}s–{sc.endSec.toFixed(1)}s)
                          </span>
                        </label>
                        <div className="flex items-center gap-2">
                          <select
                            value={sc.emotionId}
                            onChange={(e) =>
                              setSceneItems((prev) =>
                                prev.map((x) =>
                                  x.id === sc.id
                                    ? { ...x, emotionId: e.target.value as EmotionProfileId }
                                    : x
                                )
                              )
                            }
                            className="px-2 py-1 rounded bg-[#161024] border border-violet-300/15 text-[11px] text-white"
                          >
                            {EMOTION_PROFILES.map((em) => (
                              <option key={em.id} value={em.id}>
                                {em.name}
                              </option>
                            ))}
                          </select>
                          <span className="text-[11px] text-pink-300 w-9 text-right">
                            {sc.intensity}%
                          </span>
                        </div>
                      </div>
                      <p className="text-[11px] text-zinc-500">{sc.visualContext}</p>
                      <textarea
                        rows={2}
                        value={sc.narrationText}
                        onChange={(e) =>
                          setSceneItems((prev) =>
                            prev.map((x) =>
                              x.id === sc.id ? { ...x, narrationText: e.target.value } : x
                            )
                          )
                        }
                        placeholder="Edit or approve narration for this scene..."
                        className="w-full px-3 py-2 rounded-lg bg-[#161024] border border-violet-300/12 text-xs text-white"
                      />
                      {sc.audioDataUrl && (
                        <audio controls src={sc.audioDataUrl} className="w-full h-8" />
                      )}
                    </div>
                  ))}
                </div>

                {/* Quota-Safe Confirmation Before Multi-Scene TTS */}
                <div className="flex flex-wrap gap-3 items-center pt-2">
                  <button
                    type="button"
                    onClick={() => setConfirmBatchOpen(true)}
                    disabled={approvedScenesCount === 0 || isSynthesizingBatch}
                    className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-pink-600 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Volume2 className="w-4 h-4" />
                    {isSynthesizingBatch
                      ? 'Generating Scene Voices...'
                      : `Generate Voice for ${approvedScenesCount} Scenes`}
                  </button>

                  <button
                    type="button"
                    onClick={handleRenderSceneVideo}
                    disabled={
                      isRenderingSceneVideo || !sceneItems.some((s) => Boolean(s.audioDataUrl))
                    }
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Film className="w-4 h-4" />
                    {isRenderingSceneVideo ? 'Rendering MP4...' : 'Render Scene-Synced MP4'}
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      const combined = sceneItems
                        .filter((s) => s.approved && s.narrationText.trim())
                        .map((s) => s.narrationText.trim())
                        .join(' ');
                      if (!combined) return;
                      await onUpdateLearningMemory((prev) => ({
                        ...prev,
                        approvedTranscripts: [
                          {
                            id: `tr-${Date.now()}`,
                            sourceLabel: videoFile?.name || 'Video Scene Script',
                            text: combined.slice(0, 1200),
                            approvedAt: new Date().toISOString(),
                          },
                          ...prev.approvedTranscripts,
                        ].slice(0, 40),
                      }));
                      setLearningNotice('Approved transcript added to local Learning Library.');
                    }}
                    className="px-3.5 py-2.5 rounded-xl border border-violet-300/20 text-xs text-violet-200 cursor-pointer"
                  >
                    Approve Script for Learning Library
                  </button>
                </div>

                {confirmBatchOpen && (
                  <div className="rounded-xl bg-amber-500/10 border border-amber-400/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-xs text-amber-100">
                      This will make <strong>{approvedScenesCount}</strong> Gemini TTS requests using{' '}
                      <strong>{ttsModel}</strong> (consistent voice: {getVoicePresetById(activeVoiceId).geminiVoice}). Free-tier lite-tts has a 10 req/day quota. Proceed?
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setConfirmBatchOpen(false)}
                        className="px-3 py-1.5 rounded-lg border border-zinc-500/40 text-xs text-zinc-200 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleRunMultiSceneTts}
                        className="px-3 py-1.5 rounded-lg bg-amber-500 text-black font-semibold text-xs cursor-pointer"
                      >
                        Confirm & Generate
                      </button>
                    </div>
                  </div>
                )}

                {renderedSceneResult && (
                  <div className="rounded-xl bg-emerald-500/10 border border-emerald-400/30 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-200">
                      <span>
                        Rendered {renderedSceneResult.scenesMixed} scene clips · Original audio{' '}
                        {renderedSceneResult.originalAudioRemoved ? 'removed' : 'mixed softly'}
                      </span>
                      <a
                        href={renderedSceneResult.downloadUrl}
                        download={renderedSceneResult.filename}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download MP4
                      </a>
                    </div>
                    <video
                      src={renderedSceneResult.previewUrl}
                      controls
                      className="w-full max-h-72 rounded-xl bg-black"
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ══ TAB 5: CONTINUOUS LEARNING LIBRARY & PRIVACY ══ */}
      {activeTab === 'learning' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-violet-300/15 bg-[#120d1d] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Local-First Continuous Learning Memory
                </h2>
                <p className="text-[11px] text-zinc-400">
                  Stored only in your browser&apos;s IndexedDB. Never retrains Gemini or OpenAI neural weights — refines future prompts & pronunciation rules locally.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0d0915] border border-violet-300/15 text-xs text-zinc-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={learningMemory.learningEnabled}
                    onChange={(e) =>
                      onUpdateLearningMemory((prev) => ({
                        ...prev,
                        learningEnabled: e.target.checked,
                      }))
                    }
                  />
                  Learning Enabled
                </label>
                <button
                  type="button"
                  onClick={onExportLearningJson}
                  className="px-3 py-1.5 rounded-lg border border-violet-300/20 text-xs text-violet-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export JSON
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await onResetLearningMemory();
                    setLearningNotice('Local learning memory reset to defaults.');
                  }}
                  className="px-3 py-1.5 rounded-lg border border-rose-400/30 text-xs text-rose-300 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Memory
                </button>
              </div>
            </div>

            {learningNotice && <p className="text-xs text-emerald-300">{learningNotice}</p>}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Pronunciation Dictionary */}
              <div className="rounded-xl bg-[#0d0915] border border-violet-300/12 p-3.5 space-y-3">
                <h3 className="text-xs font-semibold text-violet-200">
                  Pronunciation Dictionary (Applied Before TTS)
                </h3>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newPronTerm}
                    onChange={(e) => setNewPronTerm(e.target.value)}
                    placeholder="Word (e.g. khwaish)"
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#161024] border border-violet-300/15 text-xs text-white"
                  />
                  <input
                    type="text"
                    value={newPronSpoken}
                    onChange={(e) => setNewPronSpoken(e.target.value)}
                    placeholder="Spoken as (e.g. ख़्वाहिश)"
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#161024] border border-violet-300/15 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!newPronTerm.trim() || !newPronSpoken.trim()) return;
                      await onUpdateLearningMemory((prev) => ({
                        ...prev,
                        pronunciationDictionary: [
                          {
                            id: `pron-${Date.now()}`,
                            term: newPronTerm.trim(),
                            spokenAs: newPronSpoken.trim(),
                            enabled: true,
                            createdAt: new Date().toISOString(),
                          },
                          ...prev.pronunciationDictionary,
                        ],
                      }));
                      setNewPronTerm('');
                      setNewPronSpoken('');
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-violet-600 text-white text-xs cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="max-h-44 overflow-y-auto space-y-1.5">
                  {learningMemory.pronunciationDictionary.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between gap-2 text-xs bg-[#161024] rounded-lg px-2.5 py-1.5"
                    >
                      <label className="flex items-center gap-2 text-zinc-200">
                        <input
                          type="checkbox"
                          checked={entry.enabled}
                          onChange={(e) =>
                            onUpdateLearningMemory((prev) => ({
                              ...prev,
                              pronunciationDictionary: prev.pronunciationDictionary.map((x) =>
                                x.id === entry.id ? { ...x, enabled: e.target.checked } : x
                              ),
                            }))
                          }
                        />
                        <span>
                          {entry.term} → <strong className="text-pink-300">{entry.spokenAs}</strong>
                        </span>
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateLearningMemory((prev) => ({
                            ...prev,
                            pronunciationDictionary: prev.pronunciationDictionary.filter(
                              (x) => x.id !== entry.id
                            ),
                          }))
                        }
                        className="text-zinc-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Vocabulary & Scene Rules */}
              <div className="rounded-xl bg-[#0d0915] border border-violet-300/12 p-3.5 space-y-3">
                <h3 className="text-xs font-semibold text-violet-200">
                  Vocabulary & Scene-to-Emotion Rules
                </h3>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newVocabWord}
                    onChange={(e) => setNewVocabWord(e.target.value)}
                    placeholder="New Hindi/Hinglish word"
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#161024] border border-violet-300/15 text-xs text-white"
                  />
                  <input
                    type="text"
                    value={newVocabHint}
                    onChange={(e) => setNewVocabHint(e.target.value)}
                    placeholder="Delivery hint"
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#161024] border border-violet-300/15 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!newVocabWord.trim()) return;
                      await onUpdateLearningMemory((prev) => ({
                        ...prev,
                        vocabulary: [
                          {
                            id: `vocab-${Date.now()}`,
                            word: newVocabWord.trim(),
                            meaningOrHint: newVocabHint.trim() || 'Custom term',
                            category: 'hinglish',
                            createdAt: new Date().toISOString(),
                          },
                          ...prev.vocabulary,
                        ],
                      }));
                      setNewVocabWord('');
                      setNewVocabHint('');
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-violet-600 text-white text-xs cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newRuleKeyword}
                    onChange={(e) => setNewRuleKeyword(e.target.value)}
                    placeholder="Scene keyword (e.g. night)"
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#161024] border border-violet-300/15 text-xs text-white"
                  />
                  <select
                    value={newRuleEmotion}
                    onChange={(e) => setNewRuleEmotion(e.target.value as EmotionProfileId)}
                    className="px-2 py-1.5 rounded-lg bg-[#161024] border border-violet-300/15 text-xs text-white"
                  >
                    {EMOTION_PROFILES.map((em) => (
                      <option key={em.id} value={em.id}>
                        {em.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!newRuleKeyword.trim()) return;
                      await onUpdateLearningMemory((prev) => ({
                        ...prev,
                        sceneEmotionRules: [
                          {
                            id: `rule-${Date.now()}`,
                            sceneKeyword: newRuleKeyword.trim().toLowerCase(),
                            emotionId: newRuleEmotion,
                            createdAt: new Date().toISOString(),
                          },
                          ...prev.sceneEmotionRules,
                        ],
                      }));
                      setNewRuleKeyword('');
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-pink-600 text-white text-xs cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="max-h-32 overflow-y-auto space-y-1">
                  {learningMemory.sceneEmotionRules.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between text-[11px] bg-[#161024] rounded px-2.5 py-1 text-zinc-200"
                    >
                      <span>
                        Scene &ldquo;{r.sceneKeyword}&rdquo; →{' '}
                        <strong className="text-violet-300">{r.emotionId}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateLearningMemory((prev) => ({
                            ...prev,
                            sceneEmotionRules: prev.sceneEmotionRules.filter((x) => x.id !== r.id),
                          }))
                        }
                        className="text-zinc-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Learned Hints, Feedback History & Provider Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-xl bg-[#0d0915] border border-violet-300/12 p-3 space-y-1.5 text-[11px]">
                <h3 className="font-semibold text-violet-200">Learned Direction Hints</h3>
                <p className="text-zinc-400">
                  Speed offset: {learningMemory.preferredSpeedOffset >= 0 ? '+' : ''}
                  {learningMemory.preferredSpeedOffset}
                </p>
                {learningMemory.preferredStyleHints.length === 0 ? (
                  <p className="text-zinc-500">Use Voice Feedback buttons to teach preferences.</p>
                ) : (
                  learningMemory.preferredStyleHints.map((h) => (
                    <div key={h} className="text-emerald-300">
                      • {h}
                    </div>
                  ))
                )}
              </div>

              <div className="rounded-xl bg-[#0d0915] border border-violet-300/12 p-3 space-y-1.5 text-[11px]">
                <h3 className="font-semibold text-violet-200">
                  Recent Feedback ({learningMemory.feedbackLog.length})
                </h3>
                <div className="max-h-28 overflow-y-auto space-y-1">
                  {learningMemory.feedbackLog.slice(0, 8).map((fb) => (
                    <div key={fb.id} className="text-zinc-300">
                      <strong>{fb.tag}</strong> {fb.contextLabel ? `· ${fb.contextLabel}` : ''}
                    </div>
                  ))}
                  {learningMemory.feedbackLog.length === 0 && (
                    <p className="text-zinc-500">No feedback recorded yet.</p>
                  )}
                </div>
              </div>

              <div className="rounded-xl bg-[#0d0915] border border-violet-300/12 p-3 space-y-1.5 text-[11px]">
                <h3 className="font-semibold text-violet-200">Provider History</h3>
                {(['gemini', 'openai', 'local'] as AiProviderId[]).map((p) => (
                  <div key={p} className="flex justify-between text-zinc-300">
                    <span className="uppercase">{p}</span>
                    <span>
                      {learningMemory.providerStats[p].successCount} ok ·{' '}
                      {learningMemory.providerStats[p].quotaHitCount} 429
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Deployment Safety Matrix */}
            <div className="rounded-xl bg-[#161024] border border-violet-300/15 p-3.5 text-[11px] text-zinc-300 space-y-1">
              <div className="font-semibold text-white">Hosting & Feature Separation</div>
              <div>
                • <strong>Local Browser / Firebase Hosting:</strong> Reel Creator UI, Local Assistant commands, Pronunciation Dictionary, Learning Memory (IndexedDB), Browser SpeechSynthesis.
              </div>
              <div>
                • <strong>Backend Server (Cloud Run / Render):</strong> Gemini API proxy, Video scene analysis, Hindi TTS, FFmpeg MP4/MP3 rendering.
              </div>
              <div>
                • <strong>Optional Server Keys:</strong> <code className="text-pink-300">GEMINI_API_KEY</code> (primary), <code className="text-pink-300">OPENAI_API_KEY</code> (optional GPT scripts/commands). Never stored in browser code.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
