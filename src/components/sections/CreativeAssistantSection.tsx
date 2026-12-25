import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  Loader2,
  Send,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import type {
  AssistantChatMessage,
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
  type CompanionContext,
  getTransparentDirectorSummary,
  processCompanionMessage,
} from '../../lib/assistantEngine';
import { getContextSuggestedQuestions } from '../../lib/websiteKnowledge';
import { resolveMemoryAwareDirectorRecommendations } from '../../lib/learningEngine';

interface CreativeAssistantSectionProps {
  project: ReelProject;
  onUpdateProject: (updater: (prev: ReelProject) => ReelProject) => void;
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
  signedInEmail: string | null;
  capabilities: ServerCapabilityStatus;
  onApproveProposal: (proposal: PendingPreferenceProposal) => void;
  onRecordLearningEvent?: (params: {
    project: ReelProject;
    eventType: LearningEventType;
    removedEffects?: string[];
    addedEffects?: string[];
    source: string;
  }) => void;
  history: AssistantChatMessage[];
  onHistoryChange: (messages: AssistantChatMessage[]) => void;
  onSubmitFeedback: (item: UserFeedbackItem) => void;
  onOpenMaker: () => void;
}

const GENERAL_EDIT_PROMPTS = [
  'Apply Royal Rajasthan template',
  'Golden glow aur light sweep lagao',
  'Music thoda kam karo',
  'Music ko voice ke neeche rakho',
  'Letter by letter animation lagao',
  'Sad rain effect lagao',
];

export const CreativeAssistantSection: React.FC<CreativeAssistantSectionProps> = ({
  project,
  onUpdateProject,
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
  signedInEmail,
  capabilities,
  onApproveProposal,
  onRecordLearningEvent,
  history,
  onHistoryChange,
  onSubmitFeedback,
  onOpenMaker,
}) => {
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [dismissedIds, setDismissedIds] = useState<Record<string, boolean>>({});
  const [approvedIds, setApprovedIds] = useState<Record<string, boolean>>({});
  const [appliedSuggestionIds, setAppliedSuggestionIds] = useState<Record<string, boolean>>({});
  const [appliedDraftIds, setAppliedDraftIds] = useState<Record<string, boolean>>({});
  const [feedbackNote, setFeedbackNote] = useState('');
  const [feedbackSavedMsg, setFeedbackSavedMsg] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  const summary = getTransparentDirectorSummary(project);
  const memoryRec = resolveMemoryAwareDirectorRecommendations({
    shayariText: project.shayariText,
    explicitEmotion: summary.detectedEmotion,
    explicitTemplateId: project.reelTemplate,
    learningEnabled: preferences.learningEnabled,
    individualMemory,
    globalIntelligence,
  });

  const quickPrompts = useMemo(() => {
    const contextQs = getContextSuggestedQuestions({
      activeSection,
      studioPanelMode,
      project,
    });
    return Array.from(new Set([...contextQs, ...GENERAL_EDIT_PROMPTS])).slice(0, 8);
  }, [activeSection, studioPanelMode, project]);

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || isSending) return;

    if (!overrideText) setInput('');
    setIsSending(true);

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
        history,
        activeSection,
        studioPanelMode,
        currentTime,
        uid,
        signedInEmail,
        capabilities,
      };

      const res = await processCompanionMessage(text, ctx);

      if (res.projectUpdater) {
        const nextProject = res.projectUpdater(project);
        onUpdateProject(() => nextProject);
        if (res.actionsApplied.length > 0) {
          onRecordLearningEvent?.({
            project: nextProject,
            eventType: 'manual_edit',
            addedEffects: res.addedEffects,
            removedEffects: res.removedEffects,
            source: 'CreativeAssistant-Command',
          });
        }
      }

      const userMsg: AssistantChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text,
        createdAt: new Date().toISOString(),
      };

      const botMsg: AssistantChatMessage = {
        id: `a-${Date.now() + 1}`,
        role: 'assistant',
        text: res.replyText,
        reason: res.reason,
        actionsApplied: res.actionsApplied,
        pendingProposals: res.pendingProposals,
        musicLinks: res.musicLinks,
        suggestedAction: res.suggestedAction,
        shayariDraft: res.shayariDraft,
        createdAt: new Date().toISOString(),
      };

      const next = [...history, userMsg, botMsg];
      onHistoryChange(next);
      window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
    } finally {
      setIsSending(false);
    }
  };

  const handleSaveFeedback = (rating: UserFeedbackItem['rating'], tags: string[]) => {
    onSubmitFeedback({
      id: crypto.randomUUID(),
      projectId: project.id,
      projectTitle: project.title,
      rating,
      note: feedbackNote.trim(),
      tags,
      createdAt: new Date().toISOString(),
    });
    setFeedbackNote('');
    setFeedbackSavedMsg('Feedback saved to your account memory.');
    window.setTimeout(() => setFeedbackSavedMsg(''), 2500);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-400" />
            <span>Creative Companion · क्रिएटिव साथी</span>
          </h2>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            अपनी रील, पिछले प्रोजेक्ट्स, म्यूज़िक सुझाव या वेबसाइट के किसी भी टूल के बारे में हिंदी, Hinglish या English में पूछें।
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenMaker}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-amber-400/35 bg-amber-500/12 hover:bg-amber-500/20 text-amber-200 text-xs font-semibold cursor-pointer"
          >
            Back to Reel Maker
          </button>
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => onHistoryChange([])}
              className="min-h-[38px] px-3 py-2 rounded-lg border border-zinc-700 text-zinc-400 hover:text-white text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear
            </button>
          )}
        </div>
      </div>

      {/* Current Active Direction Insight */}
      <div className="bg-[#141418] border border-amber-400/25 rounded-2xl p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-amber-300">
            Active Reel: {summary.emotionLabel} · {summary.templateName}
          </span>
          <span className="text-[11px] text-zinc-400">
            {signedInEmail ? `Signed in: ${signedInEmail}` : 'Local guest session'}
            {memoryRec.appliedRuleSource !== 'default'
              ? ` · Learned style (${Math.round(memoryRec.topConfidence * 100)}%)`
              : ''}
          </span>
        </div>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px] text-zinc-300">
          {[...memoryRec.explanations, ...summary.reasons].slice(0, 4).map((r, idx) => (
            <li key={idx}>• {r}</li>
          ))}
        </ul>
      </div>

      {/* Context-Aware Suggested Prompts */}
      <div className="bg-[#141418] border border-white/10 rounded-2xl p-4">
        <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-400 mb-2.5">
          Ask About Your Reels, Music, Website Tools or Direct Edits
        </p>
        <div className="flex flex-wrap gap-2">
          {quickPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={isSending}
              onClick={() => handleSend(prompt)}
              className="px-3 py-1.5 rounded-lg border border-white/10 bg-[#0c0c0f] hover:border-amber-400/40 text-xs text-zinc-200 transition-colors cursor-pointer disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      {/* Chat Log */}
      <div className="bg-[#141418] border border-white/10 rounded-2xl p-4 flex flex-col min-h-[340px] max-h-[540px]">
        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {history.length === 0 && (
            <div className="rounded-xl border border-dashed border-white/15 p-5 text-center text-sm text-zinc-400">
              <p className="text-zinc-200 font-medium mb-1">नमस्ते! मैं आपका ReelSuno Creative Companion हूँ।</p>
              <p className="text-xs">
                Mujhse reel edits karwayein (&ldquo;Golden glow lagao&rdquo;, &ldquo;Music thoda kam karo&rdquo;), apni pichli reels aur music history poochhein, ya YouTube music links explore karein.
              </p>
            </div>
          )}

          {history.map((msg) => (
            <div
              key={msg.id}
              className={`rounded-xl p-3.5 text-sm whitespace-pre-wrap ${
                msg.role === 'user'
                  ? 'ml-auto max-w-[85%] bg-amber-500/20 border border-amber-400/35 text-white'
                  : 'mr-auto max-w-[92%] bg-[#0c0c0f] border border-white/10 text-zinc-200'
              }`}
            >
              <p className="leading-relaxed">{msg.text}</p>

              {msg.musicLinks && msg.musicLinks.length > 0 && (
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {msg.musicLinks.map((lnk, i) => (
                    <a
                      key={`${msg.id}-lnk-${i}`}
                      href={lnk.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#15151b] hover:border-amber-400/45 px-3 py-2 text-xs text-amber-200"
                    >
                      <div className="min-w-0">
                        <div className="font-medium truncate">{lnk.title}</div>
                        {lnk.subtitle && (
                          <div className="text-[11px] text-zinc-400 truncate">{lnk.subtitle}</div>
                        )}
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                    </a>
                  ))}
                </div>
              )}

              {msg.suggestedAction && (
                <div className="mt-3">
                  {appliedSuggestionIds[msg.suggestedAction.id] ? (
                    <span className="inline-flex items-center gap-1.5 text-xs text-emerald-300 font-medium">
                      <CheckCircle2 className="w-4 h-4" /> Suggestion Applied
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={isSending}
                      onClick={async () => {
                        const sug = msg.suggestedAction!;
                        setAppliedSuggestionIds((p) => ({ ...p, [sug.id]: true }));
                        await handleSend(sug.commandText);
                      }}
                      className="px-3.5 py-2 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 text-zinc-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      <span>{msg.suggestedAction.label}</span>
                    </button>
                  )}
                </div>
              )}

              {msg.shayariDraft && (
                <div className="mt-3 rounded-lg border border-amber-400/30 bg-amber-500/8 p-3 space-y-2">
                  <p className="text-xs font-semibold text-amber-300">
                    {msg.shayariDraft.title} · {msg.shayariDraft.providerLabel}
                  </p>
                  <p className="text-sm text-amber-100 whitespace-pre-wrap">{msg.shayariDraft.lines}</p>
                  {appliedDraftIds[msg.id] ? (
                    <span className="inline-flex items-center gap-1 text-xs text-emerald-300 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Added to Active Reel
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        const draft = msg.shayariDraft!;
                        onUpdateProject((prev) => ({
                          ...prev,
                          title: draft.title || prev.title,
                          shayariText: draft.lines,
                          emotion: draft.emotion || prev.emotion,
                          caption: draft.caption || prev.caption,
                          hashtags: draft.hashtags?.length ? draft.hashtags : prev.hashtags,
                        }));
                        setAppliedDraftIds((p) => ({ ...p, [msg.id]: true }));
                      }}
                      className="px-3 py-1.5 rounded-lg bg-amber-400 text-zinc-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Use Shayari in Reel</span>
                    </button>
                  )}
                </div>
              )}

              {msg.reason && (
                <p className="text-[11px] text-zinc-400 mt-2 border-t border-white/8 pt-1.5">
                  {msg.reason}
                </p>
              )}

              {msg.pendingProposals && msg.pendingProposals.length > 0 && (
                <div className="mt-3 space-y-2">
                  {msg.pendingProposals.map((prop) => {
                    const isApproved = Boolean(approvedIds[prop.id]);
                    const isDismissed = Boolean(dismissedIds[prop.id]);
                    if (isDismissed) return null;
                    return (
                      <div
                        key={prop.id}
                        className="rounded-lg border border-amber-400/25 bg-amber-500/8 p-2.5 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-amber-200">{prop.label}</p>
                          <p className="text-[11px] text-zinc-300">
                            {prop.summary}
                            {prop.temporaryOnly ? ' (Marked temporary — review before saving.)' : ''}
                          </p>
                        </div>
                        {isApproved ? (
                          <span className="inline-flex items-center gap-1 text-xs text-emerald-300 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Saved
                          </span>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                onApproveProposal(prop);
                                setApprovedIds((p) => ({ ...p, [prop.id]: true }));
                                onRecordLearningEvent?.({
                                  project,
                                  eventType: 'ai_suggestion_accepted',
                                  source: 'CreativeAssistant-Approve',
                                });
                              }}
                              className="px-2.5 py-1 rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold cursor-pointer"
                            >
                              Approve &amp; Save
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDismissedIds((p) => ({ ...p, [prop.id]: true }));
                                onRecordLearningEvent?.({
                                  project,
                                  eventType: 'ai_suggestion_rejected',
                                  source: 'CreativeAssistant-Dismiss',
                                });
                              }}
                              aria-label="Skip preference"
                              className="p-1 rounded-md border border-zinc-600 text-zinc-400 hover:text-white cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
          <div ref={endRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="mt-3 flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder='Ask anything or command an edit (e.g. "Meri last reel mein kaunsa music tha?")...'
            className="flex-1 min-h-[44px] rounded-xl bg-[#0c0c0f] border border-white/15 px-3.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
          />
          <button
            type="submit"
            disabled={!input.trim() || isSending}
            className="min-h-[44px] px-4 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-105 disabled:opacity-45 text-zinc-950 text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>

      {/* Feedback Memory Box */}
      <div className="bg-[#141418] border border-white/10 rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white">Rate Current Reel Style</h3>
            <p className="text-xs text-zinc-400">Save quick feedback so you can track what works best on your reels.</p>
          </div>
          {feedbackSavedMsg && <span className="text-xs text-emerald-300">{feedbackSavedMsg}</span>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={feedbackNote}
            onChange={(e) => setFeedbackNote(e.target.value)}
            placeholder="Optional note (e.g., Text size felt right for Instagram)..."
            className="flex-1 min-w-[200px] min-h-[38px] rounded-lg bg-[#0c0c0f] border border-white/12 px-3 text-xs text-white placeholder:text-zinc-500"
          />
          <button
            type="button"
            onClick={() => handleSaveFeedback('love', ['loved-style'])}
            className="min-h-[38px] px-3 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ThumbsUp className="w-3.5 h-3.5" /> Love It
          </button>
          <button
            type="button"
            onClick={() => handleSaveFeedback('adjust', ['needs-tweak'])}
            className="min-h-[38px] px-3 rounded-lg bg-amber-500/15 border border-amber-400/30 text-amber-200 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ThumbsDown className="w-3.5 h-3.5" /> Needs Tweak
          </button>
        </div>
      </div>
    </div>
  );
};
