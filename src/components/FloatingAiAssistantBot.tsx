import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  Loader2,
  Maximize2,
  Minimize2,
  Music,
  PanelRightClose,
  RotateCcw,
  Send,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import type {
  AssistantChatMessage,
  AssistantShayariDraft,
  CreativePreferencesState,
  DashboardSection,
  FavoriteShayariItem,
  GlobalCreativeIntelligence,
  IndividualCreativeMemory,
  LearningEventType,
  ReelProject,
  RenderedDownloadItem,
  SavedAudioItem,
  SavedMusicTrackItem,
  ServerCapabilityStatus,
  UserFeedbackItem,
} from '../types/reel';
import { buildRuleBasedScenePlan, scenePlanToSubtitleCues } from '../lib/creativeDirector';
import { buildKineticTypographyPlan } from '../lib/kineticDirector';
import {
  type ActionExpectation,
  type CompanionContext,
  type VerifiedActionResult,
  executeAndVerifyProjectUpdate,
  processCompanionMessage,
} from '../lib/assistantEngine';

export const MIN_COMPANION_PANEL_WIDTH = 300;
export const MAX_COMPANION_PANEL_WIDTH = 520;

interface FloatingAiAssistantBotProps {
  project: ReelProject;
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
  history: AssistantChatMessage[];
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  panelWidth: number;
  onPanelWidthChange: (width: number) => void;
  onUpdateProject: (updater: (prev: ReelProject) => ReelProject) => void;
  onApplyVerifiedUpdate?: (
    updater: (prev: ReelProject) => ReelProject,
    expectations?: ActionExpectation[]
  ) => VerifiedActionResult;
  onHistoryChange: (messages: AssistantChatMessage[]) => void;
  onCreateReelFromShayari?: (draft: AssistantShayariDraft) => Promise<ReelProject | null | void> | ReelProject | null | void;
  onCapabilitiesDetected?: (capabilities: ServerCapabilityStatus) => void;
  onRecordLearningEvent?: (params: {
    project: ReelProject;
    eventType: LearningEventType;
    removedEffects?: string[];
    addedEffects?: string[];
    source: string;
  }) => void;
}

export const FloatingAiAssistantBot: React.FC<FloatingAiAssistantBotProps> = ({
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
  activeSection,
  studioPanelMode,
  currentTime,
  uid,
  capabilities,
  history,
  isOpen,
  onOpenChange,
  panelWidth,
  onPanelWidthChange,
  onUpdateProject,
  onApplyVerifiedUpdate,
  onHistoryChange,
  onCreateReelFromShayari,
  onCapabilitiesDetected,
  onRecordLearningEvent,
}) => {
  const [chatInput, setChatInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [mobileFullscreen, setMobileFullscreen] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [appliedSuggestionIds, setAppliedSuggestionIds] = useState<Record<string, boolean>>({});
  const [appliedDraftIds, setAppliedDraftIds] = useState<Record<string, boolean>>({});
  const [appliedMusicIds, setAppliedMusicIds] = useState<Record<string, boolean>>({});
  const [confirmDraftId, setConfirmDraftId] = useState<string | null>(null);

  const endRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{ startX: number; startWidth: number } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, 40);
    return () => window.clearTimeout(timer);
  }, [isOpen, history.length, isSending]);

  useEffect(() => {
    if (!isResizing) return;

    const handlePointerMove = (e: PointerEvent) => {
      const drag = dragStateRef.current;
      if (!drag) return;
      const deltaX = drag.startX - e.clientX;
      const maxAllowed = Math.min(
        MAX_COMPANION_PANEL_WIDTH,
        Math.max(MIN_COMPANION_PANEL_WIDTH, window.innerWidth - 620)
      );
      const clamped = Math.max(
        MIN_COMPANION_PANEL_WIDTH,
        Math.min(maxAllowed, Math.round(drag.startWidth + deltaX))
      );
      onPanelWidthChange(clamped);
    };

    const handlePointerUp = () => {
      dragStateRef.current = null;
      setIsResizing(false);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [isResizing, onPanelWidthChange]);

  const startResize = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragStateRef.current = { startX: e.clientX, startWidth: panelWidth };
    setIsResizing(true);
  };

  const handleSendCommand = async (overrideCmd?: string) => {
    const text = (overrideCmd ?? chatInput).trim();
    if (!text || isSending) return;

    if (!overrideCmd) setChatInput('');
    setIsSending(true);

    const userMsg: AssistantChatMessage = {
      id: `bot-u-${Date.now()}`,
      role: 'user',
      text,
      createdAt: new Date().toISOString(),
    };
    const nextWithUser = [...history, userMsg];
    onHistoryChange(nextWithUser);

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
        history: nextWithUser,
        activeSection,
        studioPanelMode,
        currentTime,
        uid,
        capabilities,
        onCapabilitiesDetected,
      };

      const res = await processCompanionMessage(text, ctx);
      const botMsgId = `bot-a-${Date.now() + 1}`;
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
          setAppliedDraftIds((p) => ({ ...p, [botMsgId]: true }));
          if (typeof window !== 'undefined' && window.innerWidth < 1024) {
            onOpenChange(false);
          }
        } else {
          finalReplyText = 'Ye change abhi apply nahi ho paya. Aap dobara try kar sakte hain.';
          finalActions = [];
          finalIsError = true;
          finalRetry = text;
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
          finalRetry = text;
        } else if (res.actionsApplied.length > 0) {
          onRecordLearningEvent?.({
            project: verification.nextProject,
            eventType: 'manual_edit',
            addedEffects: res.addedEffects,
            removedEffects: res.removedEffects,
            source: 'FloatingCompanion-Chat',
          });
        }
      }

      const botMsg: AssistantChatMessage = {
        id: botMsgId,
        role: 'assistant',
        text: finalReplyText,
        actionsApplied: finalActions.length > 0 ? finalActions : undefined,
        musicLinks: res.musicLinks,
        musicSearchResults: res.musicSearchResults,
        suggestedAction: finalIsError ? undefined : res.suggestedAction,
        shayariDraft: finalIsError ? undefined : res.shayariDraft,
        isError: finalIsError,
        retryText: finalRetry,
        createdAt: new Date().toISOString(),
      };
      onHistoryChange([...nextWithUser, botMsg]);
    } catch {
      const errMsg: AssistantChatMessage = {
        id: `bot-err-${Date.now() + 1}`,
        role: 'assistant',
        text: 'Ye change abhi apply nahi ho paya. Aap dobara try kar sakte hain.',
        isError: true,
        retryText: text,
        createdAt: new Date().toISOString(),
      };
      onHistoryChange([...nextWithUser, errMsg]);
    } finally {
      setIsSending(false);
    }
  };

  const applyDraftToReel = async (
    msgId: string,
    draft: NonNullable<AssistantChatMessage['shayariDraft']>
  ) => {
    if (onCreateReelFromShayari) {
      const createdReel = await onCreateReelFromShayari(draft);
      if (createdReel !== null) {
        setConfirmDraftId(null);
        setAppliedDraftIds((p) => ({ ...p, [msgId]: true }));
        if (typeof window !== 'undefined' && window.innerWidth < 1024) {
          onOpenChange(false);
        }
      }
      return;
    }

    const updater = (prev: ReelProject): ReelProject => {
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
    };

    const result = onApplyVerifiedUpdate
      ? onApplyVerifiedUpdate(updater, [{ kind: 'timeline_sync', description: 'Apply Shayari' }])
      : (() => {
          const checked = executeAndVerifyProjectUpdate(project, updater, [
            { kind: 'timeline_sync', description: 'Apply Shayari' },
          ]);
          if (checked.verified) onUpdateProject(() => checked.nextProject);
          return checked;
        })();

    if (result.verified) {
      setConfirmDraftId(null);
      setAppliedDraftIds((p) => ({ ...p, [msgId]: true }));
    }
  };

  if (!isOpen) {
    return (
      <div className="fixed bottom-20 lg:bottom-5 right-4 z-40">
        <button
          type="button"
          onClick={() => onOpenChange(true)}
          aria-label="Open ReelSuno AI Companion"
          className="group flex items-center gap-2.5 min-h-[44px] pl-2.5 pr-4 py-2 rounded-2xl bg-[#141418]/95 backdrop-blur-md border border-amber-400/40 shadow-lg shadow-black/60 hover:border-amber-300/75 transition-all cursor-pointer"
        >
          <span className="w-7 h-7 rounded-xl bg-gradient-to-br from-amber-400 to-amber-500 text-zinc-950 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </span>
          <span className="text-xs font-semibold text-white whitespace-nowrap">ReelSuno AI</span>
        </button>
      </div>
    );
  }

  const chatBody = (
    <>
      {/* Chat Bubbles Area */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5 min-h-0">
        {history.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-3 space-y-3">
            <span className="w-11 h-11 rounded-2xl bg-amber-400/15 border border-amber-400/35 text-amber-300 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </span>
            <div className="space-y-1 max-w-xs">
              <p className="text-sm font-medium text-white">Hi, I&rsquo;m ReelSuno AI</p>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Nayi Shayari likhwayein, background music lagayein, ya apni reel mein edits karwayein
                — Hindi, Hinglish ya English mein.
              </p>
            </div>
          </div>
        ) : (
          history.map((msg) => {
            const draftNeedsConfirm =
              Boolean(msg.shayariDraft) &&
              project.shayariText.trim().length > 0 &&
              project.shayariText.trim() !== msg.shayariDraft!.lines.trim();

            return (
              <div
                key={msg.id}
                className={`rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap break-words ${
                  msg.role === 'user'
                    ? 'ml-auto max-w-[85%] bg-amber-500/15 border border-amber-400/30 text-amber-50'
                    : msg.isError
                      ? 'mr-auto max-w-[92%] bg-rose-950/30 border border-rose-500/35 text-rose-100'
                      : 'mr-auto max-w-[92%] bg-[#141418] border border-white/10 text-zinc-100'
                }`}
              >
                <p>{msg.text}</p>

                {msg.actionsApplied && msg.actionsApplied.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-white/8 flex items-center gap-1.5 text-[11px] text-emerald-300/95">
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
                              await handleSendCommand(`apply studio track ${track.id}`);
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
                  <div className="mt-2.5 pt-2.5 border-t border-white/10 space-y-2">
                    {confirmDraftId === msg.id ? (
                      <div className="space-y-1.5">
                        <p className="text-[11px] text-amber-200/90">
                          Replace your current Shayari in this reel?
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => applyDraftToReel(msg.id, msg.shayariDraft!)}
                            className="min-h-[32px] px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 font-semibold text-xs cursor-pointer"
                          >
                            Yes, replace
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDraftId(null)}
                            className="min-h-[32px] px-3 rounded-lg border border-white/15 text-zinc-300 hover:text-white text-xs cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (!onCreateReelFromShayari && draftNeedsConfirm) {
                            setConfirmDraftId(msg.id);
                          } else {
                            applyDraftToReel(msg.id, msg.shayariDraft!);
                          }
                        }}
                        className="min-h-[32px] px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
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
                    {msg.musicLinks.map((lnk, i) => (
                      <a
                        key={`${msg.id}-lnk-${i}`}
                        href={lnk.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#1a1a20] hover:border-amber-400/40 px-3 py-2 text-xs text-amber-200 transition-colors"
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
                      <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Applied
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={isSending}
                        onClick={async () => {
                          const sug = msg.suggestedAction!;
                          setAppliedSuggestionIds((p) => ({ ...p, [sug.id]: true }));
                          await handleSendCommand(sug.commandText);
                        }}
                        className="min-h-[32px] px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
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
                      onClick={() => handleSendCommand(msg.retryText)}
                      className="min-h-[32px] px-3 rounded-lg bg-rose-500/20 border border-rose-400/35 text-rose-100 hover:bg-rose-500/30 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Retry</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}

        {isSending && (
          <div className="mr-auto rounded-2xl px-3.5 py-2.5 bg-[#141418] border border-white/10 text-xs text-zinc-300 inline-flex items-center gap-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
            <span>Thinking...</span>
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Clean Bottom Message Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSendCommand();
        }}
        className="shrink-0 p-3 border-t border-white/10 bg-[#141418] pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <div className="flex items-end gap-2 rounded-2xl bg-[#0c0c0f] border border-white/14 focus-within:border-amber-400/55 p-1.5">
          <textarea
            rows={1}
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSendCommand();
              }
            }}
            placeholder="Message ReelSuno AI..."
            className="flex-1 min-h-[40px] max-h-28 py-2 px-2.5 bg-transparent text-[13px] text-white placeholder:text-zinc-500 focus:outline-none resize-none"
          />
          <button
            type="submit"
            disabled={!chatInput.trim() || isSending}
            aria-label="Send message"
            className="min-h-[40px] min-w-[40px] rounded-xl bg-gradient-to-br from-amber-400 to-amber-500 hover:brightness-105 disabled:opacity-40 text-zinc-950 font-semibold inline-flex items-center justify-center cursor-pointer shrink-0 transition-all"
          >
            {isSending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </button>
        </div>
      </form>
    </>
  );

  return (
    <>
      {/* Desktop: Docked Resizable Right Side Panel (never covers editor, timeline, controls, or preview) */}
      <aside
        aria-label="ReelSuno AI Companion Panel"
        style={{ width: `${panelWidth}px` }}
        className="hidden lg:flex flex-col shrink-0 sticky top-0 h-screen bg-[#0c0c0f] border-l border-white/10 relative z-20"
      >
        {/* Left-edge Resize Handle */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize ReelSuno AI panel"
          aria-valuenow={panelWidth}
          aria-valuemin={MIN_COMPANION_PANEL_WIDTH}
          aria-valuemax={MAX_COMPANION_PANEL_WIDTH}
          tabIndex={0}
          onPointerDown={startResize}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') {
              e.preventDefault();
              onPanelWidthChange(Math.min(MAX_COMPANION_PANEL_WIDTH, panelWidth + 20));
            } else if (e.key === 'ArrowRight') {
              e.preventDefault();
              onPanelWidthChange(Math.max(MIN_COMPANION_PANEL_WIDTH, panelWidth - 20));
            }
          }}
          className={`absolute left-0 top-0 bottom-0 w-1.5 -translate-x-1/2 cursor-col-resize z-30 transition-colors focus:outline-none ${
            isResizing ? 'bg-amber-400' : 'hover:bg-amber-400/60 focus:bg-amber-400/60'
          }`}
        />

        {/* Header */}
        <div className="shrink-0 px-4 py-3 border-b border-white/10 bg-[#141418] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400 to-amber-500 text-zinc-950 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-white leading-tight truncate">
                ReelSuno AI
              </h2>
              <p className="text-[11px] text-amber-300/80 leading-tight truncate">
                Your Creative Companion
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close ReelSuno AI panel"
            title="Collapse AI panel"
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.06] cursor-pointer transition-colors"
          >
            <PanelRightClose className="w-4 h-4" />
          </button>
        </div>

        {chatBody}
      </aside>

      {/* Mobile: Clean Bottom-Sheet / Full-Screen Drawer */}
      <div
        className="lg:hidden fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex flex-col justify-end"
        onClick={() => onOpenChange(false)}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label="ReelSuno AI Companion"
          onClick={(e) => e.stopPropagation()}
          className={`w-full bg-[#0c0c0f] border-t border-white/12 flex flex-col overflow-hidden transition-all duration-200 ${
            mobileFullscreen ? 'h-[100dvh] rounded-none' : 'h-[85dvh] rounded-t-3xl'
          }`}
        >
          {/* Sheet Drag Indicator */}
          {!mobileFullscreen && (
            <div className="shrink-0 pt-2 pb-1 flex justify-center bg-[#141418]">
              <span className="w-10 h-1 rounded-full bg-white/20" />
            </div>
          )}

          <div className="shrink-0 px-4 py-2.5 border-b border-white/10 bg-[#141418] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400 to-amber-500 text-zinc-950 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-white leading-tight truncate">
                  ReelSuno AI
                </h2>
                <p className="text-[11px] text-amber-300/80 leading-tight truncate">
                  Your Creative Companion
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setMobileFullscreen((v) => !v)}
                aria-label={mobileFullscreen ? 'Exit full screen' : 'Expand to full screen'}
                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
              >
                {mobileFullscreen ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label="Close ReelSuno AI"
                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {chatBody}
        </div>
      </div>
    </>
  );
};
