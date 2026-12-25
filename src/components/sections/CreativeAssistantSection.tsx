import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  FileText,
  History,
  Loader2,
  Mic,
  MicOff,
  Music,
  Paperclip,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import type {
  AssistantChatMessage,
  AssistantConversation,
  AssistantShayariDraft,
  CreativePreferencesState,
  DashboardSection,
  FavoriteShayariItem,
  GlobalCreativeIntelligence,
  IndividualCreativeMemory,
  LearningEventType,
  PendingPreferenceProposal,
  ReelProject,
  RenderedDownloadItem,
  SavedAudioItem,
  SavedMusicTrackItem,
  ServerCapabilityStatus,
  UserFeedbackItem,
} from '../../types/reel';
import {
  type ActionExpectation,
  type CompanionContext,
  type VerifiedActionResult,
  executeAndVerifyProjectUpdate,
  processCompanionMessage,
} from '../../lib/assistantEngine';
import {
  analyzeMusicBuffer,
  analyzeVoiceBuffer,
  decodeAudioFileToBuffer,
} from '../../lib/audioAnalyzer';
import { buildRuleBasedScenePlan, scenePlanToSubtitleCues } from '../../lib/creativeDirector';
import { buildKineticTypographyPlan } from '../../lib/kineticDirector';
import { useViewport } from '../../hooks/useViewport';

interface CreativeAssistantSectionProps {
  project: ReelProject;
  onUpdateProject: (updater: (prev: ReelProject) => ReelProject) => void;
  onApplyVerifiedUpdate?: (
    updater: (prev: ReelProject) => ReelProject,
    expectations?: ActionExpectation[]
  ) => VerifiedActionResult;
  preferences: CreativePreferencesState;
  individualMemory?: IndividualCreativeMemory | null;
  globalIntelligence?: GlobalCreativeIntelligence | null;
  projects: ReelProject[];
  downloads: RenderedDownloadItem[];
  savedAudio: SavedAudioItem[];
  savedMusicTracks: SavedMusicTrackItem[];
  favorites: FavoriteShayariItem[];
  feedbackList: UserFeedbackItem[];
  activeSection: DashboardSection;
  studioPanelMode: 'default' | 'timeline' | 'export';
  currentTime: number;
  uid: string | null;
  capabilities: ServerCapabilityStatus;
  onApproveProposal: (proposal: PendingPreferenceProposal) => void;
  onRecordLearningEvent?: (params: {
    project: ReelProject;
    eventType: LearningEventType;
    removedEffects?: string[];
    addedEffects?: string[];
    source: string;
  }) => void;
  conversations: AssistantConversation[];
  activeConversationId: string;
  onSelectConversation: (conversationId: string) => void;
  onCreateNewChat: () => void;
  onDeleteConversation: (conversationId: string) => void;
  onUpdateActiveMessages: (messages: AssistantChatMessage[]) => void;
  onNavigateSection?: (section: DashboardSection) => void;
  onCreateReelFromShayari?: (
    draft: AssistantShayariDraft
  ) => Promise<ReelProject | null | void> | ReelProject | null | void;
  onCapabilitiesDetected?: (capabilities: ServerCapabilityStatus) => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript?: string;
}

interface SpeechRecognitionResultLike {
  isFinal?: boolean;
  0?: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

const MAX_TEXT_FILE_BYTES = 256 * 1024;
const MAX_AUDIO_FILE_BYTES = 18 * 1024 * 1024;

export const CreativeAssistantSection: React.FC<CreativeAssistantSectionProps> = ({
  project,
  onUpdateProject,
  onApplyVerifiedUpdate,
  preferences,
  individualMemory,
  globalIntelligence,
  projects,
  downloads,
  savedAudio,
  savedMusicTracks,
  favorites,
  feedbackList,
  activeSection,
  studioPanelMode,
  currentTime,
  uid,
  capabilities,
  onApproveProposal,
  onRecordLearningEvent,
  conversations,
  activeConversationId,
  onSelectConversation,
  onCreateNewChat,
  onDeleteConversation,
  onUpdateActiveMessages,
  onNavigateSection,
  onCreateReelFromShayari,
  onCapabilitiesDetected,
}) => {
  const { isMobile, keyboardOpen, visualHeight } = useViewport();
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);
  const [composerError, setComposerError] = useState('');
  const [pendingAudioFile, setPendingAudioFile] = useState<File | null>(null);
  const [isProcessingAttachment, setIsProcessingAttachment] = useState(false);

  // Voice-to-text is strictly opt-in (OFF by default, never auto-starts)
  const [speechOptInEnabled, setSpeechOptInEnabled] = useState(false);
  const [speechLang, setSpeechLang] = useState<'hi-IN' | 'en-IN'>('hi-IN');

  const [appliedSuggestionIds, setAppliedSuggestionIds] = useState<Record<string, boolean>>({});
  const [appliedDraftIds, setAppliedDraftIds] = useState<Record<string, boolean>>({});
  const [appliedMusicIds, setAppliedMusicIds] = useState<Record<string, boolean>>({});
  const [confirmDraftId, setConfirmDraftId] = useState<string | null>(null);

  const endRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);

  const activeConversation = conversations.find((c) => c.id === activeConversationId) || conversations[0];
  const messages: AssistantChatMessage[] = activeConversation?.messages || [];

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore cleanup errors
      }
      recognitionRef.current = null;
    };
  }, []);

  const scrollToBottom = () => {
    window.setTimeout(() => {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, 50);
  };

  const stopSpeechRecognition = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop errors
    }
    recognitionRef.current = null;
    setSpeechOptInEnabled(false);
  };

  const handleToggleSpeechInput = () => {
    if (speechOptInEnabled) {
      stopSpeechRecognition();
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setComposerError('Voice input is not supported in this browser. Please type your message.');
      return;
    }

    setComposerError('');
    try {
      const rec = new Ctor();
      rec.lang = speechLang;
      rec.continuous = true;
      rec.interimResults = true;
      const prefix = input.trim();
      let finalized = prefix ? `${prefix} ` : '';

      rec.onresult = (ev) => {
        let interim = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const phrase = ev.results[i]?.[0]?.transcript || '';
          if (ev.results[i]?.isFinal) {
            finalized += `${phrase.trim()} `;
          } else {
            interim += phrase;
          }
        }
        setInput(`${finalized}${interim}`.trimStart());
      };

      rec.onerror = () => {
        setSpeechOptInEnabled(false);
        recognitionRef.current = null;
        setComposerError('Could not access microphone for voice input.');
      };

      rec.onend = () => {
        setSpeechOptInEnabled(false);
        recognitionRef.current = null;
      };

      recognitionRef.current = rec;
      rec.start();
      setSpeechOptInEnabled(true);
    } catch {
      setSpeechOptInEnabled(false);
      setComposerError('Could not start voice dictation.');
    }
  };

  const sendMessage = async (textOverride?: string) => {
    const trimmed = (textOverride ?? input).trim();
    if (!trimmed || isSending) return;

    if (speechOptInEnabled) {
      stopSpeechRecognition();
    }

    setComposerError('');
    if (!textOverride) setInput('');
    setIsSending(true);

    const userMsg: AssistantChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
      createdAt: new Date().toISOString(),
    };
    const nextHistoryWithUser = [...messages, userMsg];
    onUpdateActiveMessages(nextHistoryWithUser);
    scrollToBottom();

    try {
      const ctx: CompanionContext = {
        project,
        preferences,
        individualMemory,
        globalIntelligence,
        projects,
        downloads,
        savedAudio,
        savedMusicTracks,
        favorites,
        feedbackList,
        history: nextHistoryWithUser,
        conversationId: activeConversationId,
        activeSection,
        studioPanelMode,
        currentTime,
        uid,
        capabilities,
        onCapabilitiesDetected,
      };

      const res = await processCompanionMessage(trimmed, ctx);
      const assistantMsgId = `asst-${Date.now() + 1}`;
      let finalReplyText = res.replyText;
      let finalActions = res.actionsApplied;
      let finalIsError = Boolean(res.isError);
      let finalRetry = res.retryText;

      if (res.createNewReelDraft && onCreateReelFromShayari) {
        const createdReel = await onCreateReelFromShayari(res.createNewReelDraft);
        const reelVerified =
          createdReel !== null &&
          (createdReel === undefined ||
            (Boolean(createdReel.shayariText?.trim()) && (createdReel.subtitles?.length || 0) > 0));
        if (reelVerified) {
          setAppliedDraftIds((p) => ({ ...p, [assistantMsgId]: true }));
        } else {
          finalReplyText = 'Ye change abhi apply nahi ho paya. Aap dobara try kar sakte hain.';
          finalActions = [];
          finalIsError = true;
          finalRetry = trimmed;
        }
      } else if (res.projectUpdater) {
        const verification = onApplyVerifiedUpdate
          ? onApplyVerifiedUpdate(res.projectUpdater, res.actionExpectations)
          : (() => {
              const checked = executeAndVerifyProjectUpdate(
                project,
                res.projectUpdater,
                res.actionExpectations
              );
              if (checked.verified) {
                onUpdateProject(() => checked.nextProject);
              }
              return checked;
            })();

        if (!verification.verified) {
          finalReplyText = 'Ye change abhi apply nahi ho paya. Aap dobara try kar sakte hain.';
          finalActions = [];
          finalIsError = true;
          finalRetry = trimmed;
        } else if (res.actionsApplied.length > 0) {
          onRecordLearningEvent?.({
            project: verification.nextProject,
            eventType: 'manual_edit',
            addedEffects: res.addedEffects,
            removedEffects: res.removedEffects,
            source: 'CreativeAssistant-Chat',
          });
        }
      }

      const assistantMsg: AssistantChatMessage = {
        id: assistantMsgId,
        role: 'assistant',
        text: finalReplyText,
        actionsApplied: finalActions.length > 0 ? finalActions : undefined,
        pendingProposals: res.pendingProposals.length > 0 ? res.pendingProposals : undefined,
        musicLinks: res.musicLinks,
        musicSearchResults: res.musicSearchResults,
        suggestedAction: finalIsError ? undefined : res.suggestedAction,
        shayariDraft: finalIsError ? undefined : res.shayariDraft,
        providerLabel: res.providerLabel,
        isError: finalIsError,
        retryText: finalRetry,
        createdAt: new Date().toISOString(),
      };

      onUpdateActiveMessages([...nextHistoryWithUser, assistantMsg]);
      scrollToBottom();
    } catch {
      const errorMsg: AssistantChatMessage = {
        id: `asst-err-${Date.now() + 1}`,
        role: 'assistant',
        text: 'Ye change abhi apply nahi ho paya. Aap dobara try kar sakte hain.',
        isError: true,
        retryText: trimmed,
        createdAt: new Date().toISOString(),
      };
      onUpdateActiveMessages([...nextHistoryWithUser, errorMsg]);
      scrollToBottom();
    } finally {
      setIsSending(false);
    }
  };

  const handleAttachmentPicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setComposerError('');
    const lowerName = file.name.toLowerCase();
    const isText =
      lowerName.endsWith('.txt') || lowerName.endsWith('.md') || file.type.startsWith('text/');

    if (isText) {
      if (file.size > MAX_TEXT_FILE_BYTES) {
        setComposerError('Text file is too large. Please upload a Shayari file under 256 KB.');
        return;
      }
      setIsProcessingAttachment(true);
      try {
        const rawText = (await file.text()).trim().slice(0, 4000);
        if (!rawText) {
          setComposerError('The selected text file is empty.');
          return;
        }
        onUpdateProject((prev) => {
          const scenes = buildRuleBasedScenePlan({
            shayariText: rawText,
            durationSec: prev.duration,
            overrideEmotion: prev.emotion,
            preferences,
          });
          const kineticPlan = buildKineticTypographyPlan({
            shayariText: rawText,
            durationSec: prev.duration,
            overrideEmotion: prev.emotion,
            audioAnalysis: prev.audioAnalysis,
            speechSegments: prev.voiceover.detectedSegments,
          });
          return {
            ...prev,
            shayariText: rawText,
            scenePlan: scenes,
            kineticPlan,
            subtitles: scenePlanToSubtitleCues(
              scenes,
              prev.duration,
              '',
              prev.voiceover.detectedSegments
            ),
          };
        });

        const userMsg: AssistantChatMessage = {
          id: `user-file-${Date.now()}`,
          role: 'user',
          text: `Attached Shayari from ${file.name}`,
          attachment: {
            id: `att-${Date.now()}`,
            kind: 'shayari-file',
            name: file.name,
          },
          createdAt: new Date().toISOString(),
        };
        const confirmMsg: AssistantChatMessage = {
          id: `asst-file-${Date.now() + 1}`,
          role: 'assistant',
          text: `Your Shayari from "${file.name}" has been loaded into the active reel and synced with the preview.`,
          actionsApplied: [{ id: `att-sh-${Date.now()}`, label: `Loaded Shayari from ${file.name}` }],
          createdAt: new Date().toISOString(),
        };
        onUpdateActiveMessages([...messages, userMsg, confirmMsg]);
        scrollToBottom();
      } catch {
        setComposerError('Could not read the selected text file.');
      } finally {
        setIsProcessingAttachment(false);
      }
      return;
    }

    const isAudio =
      /\.(mp3|wav|m4a|ogg|aac|webm)$/i.test(lowerName) || file.type.startsWith('audio/');
    if (!isAudio) {
      setComposerError('Please choose a Shayari text file (.txt, .md) or audio file (.mp3, .wav, .m4a, .ogg).');
      return;
    }
    if (file.size > MAX_AUDIO_FILE_BYTES) {
      setComposerError('Audio file must be under 18 MB.');
      return;
    }

    setPendingAudioFile(file);
  };

  const attachPendingAudioAs = async (target: 'voice' | 'music') => {
    const file = pendingAudioFile;
    if (!file || isProcessingAttachment) return;

    setComposerError('');
    setIsProcessingAttachment(true);
    try {
      const { audioBuffer, dataUrl } = await decodeAudioFileToBuffer(file);
      if (target === 'voice') {
        const wordCount = (project.shayariText || '').trim().split(/\s+/).filter(Boolean).length;
        const voiceResult = analyzeVoiceBuffer(audioBuffer, wordCount);
        onUpdateProject((prev) => ({
          ...prev,
          voiceover: {
            ...prev.voiceover,
            source: 'uploaded',
            label: file.name,
            audioDataUrl: dataUrl,
            durationSec: voiceResult.durationSec,
            startOffsetSec: prev.voiceover.startOffsetSec ?? 0,
            speed: 1,
            volume: Math.max(105, prev.voiceover.volume || 105),
            detectedSegments: voiceResult.speechSegments,
            speakingWpm: voiceResult.estimatedWpm,
            overallToneLabel: voiceResult.overallToneLabel,
          },
          music: {
            ...prev.music,
            autoDuckWhenVoicePlays: true,
          },
        }));

        const userMsg: AssistantChatMessage = {
          id: `user-aud-${Date.now()}`,
          role: 'user',
          text: `Attached ${file.name} as Voiceover`,
          attachment: {
            id: `att-${Date.now()}`,
            kind: 'audio-file',
            name: file.name,
            targetTrack: 'voice',
          },
          createdAt: new Date().toISOString(),
        };
        const confirmMsg: AssistantChatMessage = {
          id: `asst-aud-${Date.now() + 1}`,
          role: 'assistant',
          text: `Voiceover "${file.name}" (${voiceResult.durationSec.toFixed(1)}s) is now attached to your active reel with background music auto-ducking enabled.`,
          actionsApplied: [{ id: `att-v-${Date.now()}`, label: `Voiceover attached (${file.name})` }],
          createdAt: new Date().toISOString(),
        };
        onUpdateActiveMessages([...messages, userMsg, confirmMsg]);
      } else {
        const musicResult = analyzeMusicBuffer(audioBuffer);
        onUpdateProject((prev) => ({
          ...prev,
          audioAnalysis: musicResult,
          music: {
            ...prev.music,
            source: 'uploaded',
            title: file.name,
            uploadedDataUrl: dataUrl,
            trimStartSec: 0,
            trimEndSec: Number(Math.min(musicResult.durationSec, prev.duration).toFixed(1)),
            detectedBpm: musicResult.estimatedBpm,
            beatTimes: musicResult.beatTimes,
            moodEstimate: musicResult.moodEstimate,
            sourceLabel: 'Uploaded Audio',
            loop: prev.music.loop !== false,
            fadeInSec: prev.music.fadeInSec ?? 0.65,
            fadeOutSec: prev.music.fadeOutSec ?? 1.2,
          },
        }));

        const userMsg: AssistantChatMessage = {
          id: `user-mus-${Date.now()}`,
          role: 'user',
          text: `Attached ${file.name} as Background Music`,
          attachment: {
            id: `att-${Date.now()}`,
            kind: 'audio-file',
            name: file.name,
            targetTrack: 'music',
          },
          createdAt: new Date().toISOString(),
        };
        const confirmMsg: AssistantChatMessage = {
          id: `asst-mus-${Date.now() + 1}`,
          role: 'assistant',
          text: `Background music "${file.name}" (${musicResult.durationSec.toFixed(1)}s, ~${musicResult.estimatedBpm} BPM) is now loaded into your active reel.`,
          actionsApplied: [{ id: `att-m-${Date.now()}`, label: `Music attached (${file.name})` }],
          createdAt: new Date().toISOString(),
        };
        onUpdateActiveMessages([...messages, userMsg, confirmMsg]);
      }

      setPendingAudioFile(null);
      scrollToBottom();
    } catch {
      setComposerError('Could not decode this audio file in your browser. Try MP3 or WAV.');
    } finally {
      setIsProcessingAttachment(false);
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [keyboardOpen, messages.length]);

  const mobileHeightStyle: React.CSSProperties | undefined = isMobile
    ? {
        height: keyboardOpen
          ? `${Math.max(320, visualHeight - 64)}px`
          : 'calc(100dvh - 8.75rem)',
      }
    : undefined;

  return (
    <div
      style={mobileHeightStyle}
      className="relative flex flex-col lg:h-[calc(100vh-7.5rem)] min-h-[380px] rounded-2xl bg-[#0c0c0f] border border-white/10 overflow-hidden"
    >
      {/* Clean Chat Header */}
      <div className="shrink-0 px-3 sm:px-4 py-2.5 sm:py-3 border-b border-white/10 bg-[#141418] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {onNavigateSection && (
            <button
              type="button"
              onClick={() => onNavigateSection('maker')}
              aria-label="Back to Reel Maker"
              className="lg:hidden min-h-[40px] px-2.5 inline-flex items-center gap-1 rounded-xl border border-white/12 bg-[#1a1a20] text-xs font-medium text-zinc-200 cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-amber-400" />
              <span>Maker</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowHistoryDrawer((v) => !v)}
            aria-label="Conversation history"
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-2.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors shrink-0 ${
              showHistoryDrawer
                ? 'bg-amber-500/18 border-amber-400/50 text-amber-200'
                : 'border-white/12 bg-[#1a1a20] text-zinc-300 hover:text-white'
            }`}
          >
            <History className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">Chats</span>
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400 to-amber-500 text-zinc-950 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-white leading-tight truncate">
                ReelSuno AI
              </h2>
              <p className="text-[11px] text-amber-300/80 leading-tight truncate">
                {project.title || 'Active Reel'} · {project.emotion}
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            onCreateNewChat();
            setShowHistoryDrawer(false);
          }}
          className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-gradient-to-br from-amber-400 to-amber-500 hover:brightness-105 text-zinc-950 font-semibold text-xs cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Chat</span>
        </button>
      </div>

      {/* Collapsible Conversation History Drawer */}
      {showHistoryDrawer && (
        <div className="absolute top-[53px] left-0 bottom-0 w-72 max-w-[85%] z-20 bg-[#121217] border-r border-white/12 shadow-2xl flex flex-col">
          <div className="px-3.5 py-2.5 border-b border-white/10 flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-200">Conversations</span>
            <button
              type="button"
              onClick={() => setShowHistoryDrawer(false)}
              aria-label="Close history"
              className="p-1 text-zinc-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {conversations.map((conv) => {
              const isActive = conv.id === activeConversationId;
              return (
                <div
                  key={conv.id}
                  className={`group flex items-center justify-between gap-1.5 rounded-xl px-2.5 py-2 text-xs transition-colors ${
                    isActive
                      ? 'bg-amber-500/18 border border-amber-400/40 text-white'
                      : 'border border-transparent text-zinc-300 hover:bg-white/[0.04]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectConversation(conv.id);
                      setShowHistoryDrawer(false);
                    }}
                    className="flex-1 text-left truncate cursor-pointer py-0.5"
                  >
                    {conv.title || 'New Chat'}
                  </button>
                  {conversations.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteConversation(conv.id)}
                      aria-label={`Delete ${conv.title}`}
                      className="p-1 text-zinc-500 hover:text-rose-300 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Scrollable Chat Message Area */}
      <div
        className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-4"
        onClick={() => {
          if (showHistoryDrawer) setShowHistoryDrawer(false);
        }}
      >
        {messages.length === 0 ? (
          <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center px-4 max-w-md mx-auto space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-400/15 border border-amber-400/35 flex items-center justify-center text-amber-300">
              <Sparkles className="w-6 h-6" />
            </div>
            <h2 className="text-base sm:text-lg font-semibold text-white">
              ReelSuno AI
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
              Apni Shayari, mood, music ya reel edits ke baare mein Hindi, Hinglish ya English mein
              poochhein.
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`rounded-2xl px-4 py-3 text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap ${
                msg.role === 'user'
                  ? 'ml-auto max-w-[85%] bg-amber-500/16 border border-amber-400/35 text-amber-50'
                  : msg.isError
                    ? 'mr-auto max-w-[92%] bg-rose-950/30 border border-rose-500/35 text-rose-100'
                    : 'mr-auto max-w-[92%] bg-[#141418] border border-white/10 text-zinc-100'
              }`}
            >
              {msg.attachment && (
                <div className="mb-1.5 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-black/30 border border-amber-400/25 text-[11px] text-amber-200">
                  <Paperclip className="w-3 h-3" />
                  <span>{msg.attachment.name}</span>
                </div>
              )}

              <div>{msg.text}</div>

              {msg.actionsApplied && msg.actionsApplied.length > 0 && (
                <div className="mt-2 pt-2 border-t border-white/8 flex items-center gap-1.5 text-[11px] text-emerald-300">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {msg.actionsApplied.map((act) => act.label).join(' · ')}
                  </span>
                </div>
              )}

              {msg.musicSearchResults && msg.musicSearchResults.length > 0 && (
                <div className="mt-2.5 space-y-1.5">
                  {msg.musicSearchResults.map((track) => {
                    const rowKey = `${msg.id}-${track.id}`;
                    const isTrackActive =
                      project.music.trackId === track.id && project.music.source !== 'none';
                    const usedHere = appliedMusicIds[rowKey] || isTrackActive;
                    return (
                      <div
                        key={rowKey}
                        className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0e0e12] px-3 py-2 text-xs"
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          <Music className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <div className="min-w-0">
                            <div className="font-medium text-zinc-100 truncate">
                              {track.title}
                            </div>
                            <div className="text-[11px] text-zinc-400 truncate">
                              {track.category} · {track.bpm} BPM
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={isSending}
                          onClick={async () => {
                            setAppliedMusicIds((p) => ({ ...p, [rowKey]: true }));
                            await sendMessage(`apply studio track ${track.id}`);
                          }}
                          className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-semibold shrink-0 cursor-pointer transition-colors ${
                            usedHere
                              ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-200'
                              : 'bg-amber-400 hover:bg-amber-300 text-zinc-950'
                          }`}
                        >
                          {usedHere ? 'Active' : 'Use'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {msg.shayariDraft && !appliedDraftIds[msg.id] && (
                <div className="mt-3 pt-2.5 border-t border-white/10 space-y-2">
                  {confirmDraftId === msg.id ? (
                    <div className="pt-1 space-y-2">
                      <p className="text-xs text-amber-200/90">
                        Your reel already has Shayari. Replace it with this one?
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const draft = msg.shayariDraft!;
                            onUpdateProject((prev) => {
                              const scenes = buildRuleBasedScenePlan({
                                shayariText: draft.lines,
                                durationSec: prev.duration,
                                overrideEmotion: draft.emotion || prev.emotion,
                                preferences,
                              });
                              const kineticPlan = buildKineticTypographyPlan({
                                shayariText: draft.lines,
                                durationSec: prev.duration,
                                overrideEmotion: draft.emotion || prev.emotion,
                                audioAnalysis: prev.audioAnalysis,
                                speechSegments: prev.voiceover.detectedSegments,
                              });
                              return {
                                ...prev,
                                title: draft.title || prev.title,
                                shayariText: draft.lines,
                                emotion: draft.emotion || prev.emotion,
                                caption: draft.caption || prev.caption,
                                hashtags: draft.hashtags?.length ? draft.hashtags : prev.hashtags,
                                scenePlan: scenes,
                                kineticPlan,
                                subtitles: scenePlanToSubtitleCues(
                                  scenes,
                                  prev.duration,
                                  '',
                                  prev.voiceover.detectedSegments
                                ),
                              };
                            });
                            setConfirmDraftId(null);
                            setAppliedDraftIds((p) => ({ ...p, [msg.id]: true }));
                          }}
                          className="min-h-[34px] px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 font-semibold text-xs cursor-pointer"
                        >
                          Yes, replace
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDraftId(null)}
                          className="min-h-[34px] px-3 rounded-lg border border-white/15 text-zinc-300 hover:text-white text-xs cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        const draft = msg.shayariDraft!;
                        if (onCreateReelFromShayari) {
                          setAppliedDraftIds((p) => ({ ...p, [msg.id]: true }));
                          await onCreateReelFromShayari(draft);
                          return;
                        }
                        const hasExisting =
                          project.shayariText.trim().length > 0 &&
                          project.shayariText.trim() !== draft.lines.trim();
                        if (hasExisting) {
                          setConfirmDraftId(msg.id);
                          return;
                        }
                        onUpdateProject((prev) => {
                          const scenes = buildRuleBasedScenePlan({
                            shayariText: draft.lines,
                            durationSec: prev.duration,
                            overrideEmotion: draft.emotion || prev.emotion,
                            preferences,
                          });
                          const kineticPlan = buildKineticTypographyPlan({
                            shayariText: draft.lines,
                            durationSec: prev.duration,
                            overrideEmotion: draft.emotion || prev.emotion,
                            audioAnalysis: prev.audioAnalysis,
                            speechSegments: prev.voiceover.detectedSegments,
                          });
                          return {
                            ...prev,
                            title: draft.title || prev.title,
                            shayariText: draft.lines,
                            emotion: draft.emotion || prev.emotion,
                            caption: draft.caption || prev.caption,
                            hashtags: draft.hashtags?.length ? draft.hashtags : prev.hashtags,
                            scenePlan: scenes,
                            kineticPlan,
                            subtitles: scenePlanToSubtitleCues(
                              scenes,
                              prev.duration,
                              '',
                              prev.voiceover.detectedSegments
                            ),
                          };
                        });
                        setAppliedDraftIds((p) => ({ ...p, [msg.id]: true }));
                      }}
                      className="min-h-[34px] px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>
                        {onCreateReelFromShayari
                          ? 'Create New Reel with Shayari'
                          : 'Use Shayari in Reel'}
                      </span>
                    </button>
                  )}
                </div>
              )}

              {msg.musicLinks && msg.musicLinks.length > 0 && (
                <div className="mt-2.5 space-y-1.5">
                  {msg.musicLinks.map((lnk, idx) => (
                    <a
                      key={`${msg.id}-lnk-${idx}`}
                      href={lnk.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#1a1a20] hover:border-amber-400/45 px-3 py-2 text-xs text-amber-200 transition-colors"
                    >
                      <span className="truncate font-medium">
                        {lnk.title}
                        {lnk.subtitle ? ` — ${lnk.subtitle}` : ''}
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                    </a>
                  ))}
                </div>
              )}

              {msg.suggestedAction && (
                <div className="mt-2.5">
                  {appliedSuggestionIds[msg.suggestedAction.id] ? (
                    <span className="inline-flex items-center gap-1.5 text-xs text-emerald-300 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Applied
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={isSending}
                      onClick={async () => {
                        const sug = msg.suggestedAction!;
                        setAppliedSuggestionIds((p) => ({ ...p, [sug.id]: true }));
                        await sendMessage(sug.commandText);
                      }}
                      className="min-h-[34px] px-3 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 text-zinc-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      <span>{msg.suggestedAction.label}</span>
                    </button>
                  )}
                </div>
              )}

              {msg.isError && msg.retryText && (
                <div className="mt-2.5">
                  <button
                    type="button"
                    disabled={isSending}
                    onClick={() => sendMessage(msg.retryText)}
                    className="min-h-[32px] px-3 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-100 hover:bg-rose-500/30 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Retry</span>
                  </button>
                </div>
              )}
            </div>
          ))
        )}

        {isSending && (
          <div className="mr-auto max-w-[200px] rounded-2xl px-4 py-2.5 bg-[#141418] border border-white/10 text-xs text-zinc-300 inline-flex items-center gap-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
            <span>Thinking...</span>
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Bottom Composer Area */}
      <div className="shrink-0 p-3 sm:p-4 border-t border-white/10 bg-[#141418] space-y-2.5">
        {composerError && (
          <div className="rounded-xl bg-rose-950/40 border border-rose-500/35 px-3 py-2 text-xs text-rose-200 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{composerError}</span>
            </span>
            <button
              type="button"
              onClick={() => setComposerError('')}
              aria-label="Dismiss error"
              className="p-0.5 text-rose-300 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {pendingAudioFile && (
          <div className="rounded-xl bg-[#1a1a22] border border-amber-400/35 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-amber-100 truncate max-w-full">
              Attach <strong>{pendingAudioFile.name}</strong> to your active reel:
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={isProcessingAttachment}
                onClick={() => attachPendingAudioAs('voice')}
                className="min-h-[32px] px-2.5 rounded-lg bg-amber-400 text-zinc-950 font-bold cursor-pointer disabled:opacity-50"
              >
                {isProcessingAttachment ? 'Attaching...' : 'Use as Voiceover'}
              </button>
              <button
                type="button"
                disabled={isProcessingAttachment}
                onClick={() => attachPendingAudioAs('music')}
                className="min-h-[32px] px-2.5 rounded-lg border border-amber-400/40 bg-amber-500/15 text-amber-200 font-semibold cursor-pointer disabled:opacity-50"
              >
                Use as Background Music
              </button>
              <button
                type="button"
                disabled={isProcessingAttachment}
                onClick={() => setPendingAudioFile(null)}
                aria-label="Cancel audio attachment"
                className="p-1.5 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {speechOptInEnabled && (
          <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-amber-500/12 border border-amber-400/35 text-xs text-amber-200">
            <span className="inline-flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-orange-400 animate-pulse" />
              <span>Voice input active ({speechLang === 'hi-IN' ? 'Hindi' : 'English'})</span>
            </span>
            <button
              type="button"
              onClick={() => {
                const nextLang = speechLang === 'hi-IN' ? 'en-IN' : 'hi-IN';
                setSpeechLang(nextLang);
                stopSpeechRecognition();
              }}
              className="text-[11px] underline text-amber-300 cursor-pointer"
            >
              Switch to {speechLang === 'hi-IN' ? 'English' : 'Hindi'}
            </button>
          </div>
        )}

        {onNavigateSection && (
          <input type="hidden" value={activeSection} readOnly />
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept=".txt,.md,.mp3,.wav,.m4a,.ogg,.aac"
          onChange={handleAttachmentPicked}
          className="hidden"
        />

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="flex items-end gap-2 rounded-2xl bg-[#0c0c0f] border border-white/15 focus-within:border-amber-400/60 p-2"
        >
          <button
            type="button"
            disabled={isProcessingAttachment || isSending}
            onClick={() => fileInputRef.current?.click()}
            title="Attach Shayari (.txt) or Audio (.mp3 / .wav)"
            aria-label="Attach Shayari or audio file"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-zinc-400 hover:text-amber-300 hover:bg-white/[0.05] cursor-pointer disabled:opacity-40 shrink-0"
          >
            {isProcessingAttachment ? (
              <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
            ) : (
              <Paperclip className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={handleToggleSpeechInput}
            title={speechOptInEnabled ? 'Stop voice input' : 'Start opt-in voice input'}
            aria-label={speechOptInEnabled ? 'Stop voice input' : 'Start voice input'}
            className={`min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl cursor-pointer shrink-0 transition-colors ${
              speechOptInEnabled
                ? 'bg-amber-500/20 text-amber-300 border border-amber-400/45'
                : 'text-zinc-400 hover:text-amber-300 hover:bg-white/[0.05]'
            }`}
          >
            {speechOptInEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
          </button>

          <textarea
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
              }
            }}
            placeholder="Message ReelSuno Assistant (Hindi, Hinglish, or English)..."
            className="flex-1 min-h-[40px] max-h-32 py-2.5 px-2 bg-transparent text-xs sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none resize-none"
          />

          <button
            type="submit"
            disabled={!input.trim() || isSending}
            aria-label="Send message"
            className="min-h-[40px] min-w-[44px] px-3.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-105 disabled:opacity-40 text-zinc-950 font-bold inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            {isSending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
