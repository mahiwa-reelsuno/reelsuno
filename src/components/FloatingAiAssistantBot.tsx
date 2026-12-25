import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  FileText,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  Wand2,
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
import { type CompanionContext, processCompanionMessage } from '../lib/assistantEngine';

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
  onUpdateProject: (updater: (prev: ReelProject) => ReelProject) => void;
  onHistoryChange: (messages: AssistantChatMessage[]) => void;
  onCreateReelFromShayari?: (draft: AssistantShayariDraft) => Promise<void> | void;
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
  onUpdateProject,
  onHistoryChange,
  onCreateReelFromShayari,
  onCapabilitiesDetected,
  onRecordLearningEvent,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [appliedSuggestionIds, setAppliedSuggestionIds] = useState<Record<string, boolean>>({});
  const [appliedDraftIds, setAppliedDraftIds] = useState<Record<string, boolean>>({});
  const [confirmDraftId, setConfirmDraftId] = useState<string | null>(null);

  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!expanded) return;
    const timer = window.setTimeout(() => {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, 40);
    return () => window.clearTimeout(timer);
  }, [expanded, history.length, isSending]);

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
      let createdNewReel = false;

      if (res.createNewReelDraft && onCreateReelFromShayari) {
        await onCreateReelFromShayari(res.createNewReelDraft);
        createdNewReel = true;
        setAppliedDraftIds((p) => ({ ...p, [botMsgId]: true }));
      } else if (res.projectUpdater) {
        const nextProject = res.projectUpdater(project);
        onUpdateProject(() => nextProject);
        if (res.actionsApplied.length > 0) {
          onRecordLearningEvent?.({
            project: nextProject,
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
        text: res.replyText,
        actionsApplied: res.actionsApplied.length > 0 ? res.actionsApplied : undefined,
        musicLinks: res.musicLinks,
        suggestedAction: res.suggestedAction,
        shayariDraft: res.shayariDraft,
        isError: res.isError,
        retryText: res.retryText,
        createdAt: new Date().toISOString(),
      };
      onHistoryChange([...nextWithUser, botMsg]);
      if (createdNewReel) {
        setExpanded(false);
      }
    } catch {
      const errMsg: AssistantChatMessage = {
        id: `bot-err-${Date.now() + 1}`,
        role: 'assistant',
        text: 'Could not reach the assistant right now. Please try again.',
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
      await onCreateReelFromShayari(draft);
      setConfirmDraftId(null);
      setAppliedDraftIds((p) => ({ ...p, [msgId]: true }));
      setExpanded(false);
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
    setConfirmDraftId(null);
    setAppliedDraftIds((p) => ({ ...p, [msgId]: true }));
  };

  return (
    <div className="fixed bottom-20 lg:bottom-5 left-4 z-40 max-w-[calc(100vw-2rem)]">
      {!expanded ? (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          aria-label="Open ReelSuno AI Companion"
          className="group flex items-center gap-2.5 pl-2 pr-4 py-2 rounded-2xl bg-[#141418]/95 backdrop-blur-md border border-amber-400/35 shadow-lg shadow-black/50 hover:border-amber-300/65 transition-all cursor-pointer"
        >
          <span className="w-7 h-7 rounded-xl bg-gradient-to-br from-amber-400 to-amber-500 text-zinc-950 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </span>
          <span className="text-xs font-semibold text-white whitespace-nowrap">ReelSuno AI</span>
        </button>
      ) : (
        <div className="w-[calc(100vw-2rem)] sm:w-[400px] h-[540px] max-h-[78vh] flex flex-col rounded-2xl bg-[#0c0c0f] border border-white/12 shadow-2xl shadow-black/70 overflow-hidden">
          {/* Clean Minimal Header */}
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
              onClick={() => setExpanded(false)}
              aria-label="Minimize ReelSuno AI"
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.06] cursor-pointer transition-colors"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>

          {/* Chat Bubbles Area */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5">
            {history.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-3 space-y-3">
                <span className="w-11 h-11 rounded-2xl bg-amber-400/15 border border-amber-400/35 text-amber-300 flex items-center justify-center">
                  <Sparkles className="w-5 h-5" />
                </span>
                <div className="space-y-1 max-w-xs">
                  <p className="text-sm font-medium text-white">Hi, I’m ReelSuno AI</p>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Apni Shayari, music, look ya reel edits ke baare mein Hindi, Hinglish ya English
                    mein poochhein.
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
                    className={`rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'ml-auto max-w-[85%] bg-amber-500/15 border border-amber-400/30 text-amber-50'
                        : msg.isError
                          ? 'mr-auto max-w-[92%] bg-rose-950/30 border border-rose-500/35 text-rose-100'
                          : 'mr-auto max-w-[92%] bg-[#141418] border border-white/10 text-zinc-100'
                    }`}
                  >
                    <p>{msg.text}</p>

                    {msg.actionsApplied && msg.actionsApplied.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-white/8 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-emerald-300/95">
                        {msg.actionsApplied.map((act) => (
                          <span key={act.id} className="inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3 shrink-0" />
                            <span>{act.label}</span>
                          </span>
                        ))}
                      </div>
                    )}

                    {msg.shayariDraft && (
                      <div className="mt-2.5 p-3 rounded-xl bg-[#0c0c10] border border-amber-400/25 space-y-2">
                        <p className="text-[11px] font-medium text-amber-300">
                          {msg.shayariDraft.title}
                        </p>
                        <p className="text-xs text-amber-50/95 whitespace-pre-wrap leading-relaxed">
                          {msg.shayariDraft.lines}
                        </p>
                        {appliedDraftIds[msg.id] ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Added to Reel
                          </span>
                        ) : confirmDraftId === msg.id ? (
                          <div className="pt-1 space-y-1.5">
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
            className="shrink-0 p-3 border-t border-white/10 bg-[#141418]"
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
        </div>
      )}
    </div>
  );
};
