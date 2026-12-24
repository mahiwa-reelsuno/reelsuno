import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Send,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AssistantChatMessage,
  CreativePreferencesState,
  GlobalCreativeIntelligence,
  IndividualCreativeMemory,
  LearningEventType,
  PendingPreferenceProposal,
  ReelProject,
  UserFeedbackItem,
} from '../../types/reel';
import {
  getTransparentDirectorSummary,
  processCreativeAssistantCommand,
} from '../../lib/assistantEngine';
import { resolveMemoryAwareDirectorRecommendations } from '../../lib/learningEngine';

interface CreativeAssistantSectionProps {
  project: ReelProject;
  onUpdateProject: (updater: (prev: ReelProject) => ReelProject) => void;
  preferences: CreativePreferencesState;
  individualMemory?: IndividualCreativeMemory | null;
  globalIntelligence?: GlobalCreativeIntelligence | null;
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

const QUICK_PROMPTS = [
  'Apply Royal Rajasthan template',
  'Add light sweep and lens flare',
  'Music thoda kam karo',
  'Shayari ka text bada rakho aur golden glow lagao',
  'Romantic rose petals lagao',
  'Sad rain effect lagao',
  'Hope mood aur Dreamy Sky lagao',
  'Voice aur music balance rakho',
  'Letter by letter animation lagao',
  'How to get safe YouTube music?',
];

export const CreativeAssistantSection: React.FC<CreativeAssistantSectionProps> = ({
  project,
  onUpdateProject,
  preferences,
  individualMemory,
  globalIntelligence,
  onApproveProposal,
  onRecordLearningEvent,
  history,
  onHistoryChange,
  onSubmitFeedback,
  onOpenMaker,
}) => {
  const [input, setInput] = useState('');
  const [dismissedIds, setDismissedIds] = useState<Record<string, boolean>>({});
  const [approvedIds, setApprovedIds] = useState<Record<string, boolean>>({});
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

  const handleSend = (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text) return;

    const userMsg: AssistantChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
      createdAt: new Date().toISOString(),
    };

    const res = processCreativeAssistantCommand(text, project, preferences);
    if (res.projectUpdater) {
      const nextProject = res.projectUpdater(project);
      onUpdateProject(() => nextProject);
      onRecordLearningEvent?.({
        project: nextProject,
        eventType: 'manual_edit',
        source: 'CreativeAssistant-Command',
      });
    }

    const botMsg: AssistantChatMessage = {
      id: `a-${Date.now() + 1}`,
      role: 'assistant',
      text: res.replyText,
      reason: res.reason,
      actionsApplied: res.actionsApplied,
      pendingProposals: res.pendingProposals,
      createdAt: new Date().toISOString(),
    };

    const next = [...history, userMsg, botMsg];
    onHistoryChange(next);
    if (!overrideText) setInput('');
    window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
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
            <span>Creative Assistant · क्रिएटिव असिस्टेंट</span>
          </h2>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            अपनी रील को हिंदी या Hinglish में एडिट करें — टेम्पलेट, लाइट इफ़ेक्ट्स, म्यूज़िक, रंग या स्पीड तुरंत बदलें।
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

      {/* Current Transparent Director Summary + Memory Insight */}
      <div className="bg-[#141418] border border-amber-400/25 rounded-2xl p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-amber-300">
            Active Direction: {summary.emotionLabel} · {summary.templateName}
          </span>
          <span className="text-[11px] text-zinc-400">
            {memoryRec.appliedRuleSource !== 'default'
              ? `Memory: ${memoryRec.appliedRuleSource} (${Math.round(memoryRec.topConfidence * 100)}% conf)`
              : 'Local Creative-Rules Engine'}
          </span>
        </div>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px] text-zinc-300">
          {[...memoryRec.explanations, ...summary.reasons].slice(0, 6).map((r, idx) => (
            <li key={idx}>• {r}</li>
          ))}
        </ul>
      </div>

      {/* Quick Prompts */}
      <div className="bg-[#141418] border border-white/10 rounded-2xl p-4">
        <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-400 mb-2.5">
          Try a Hindi / Hinglish Editing Command
        </p>
        <div className="flex flex-wrap gap-2">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => handleSend(prompt)}
              className="px-3 py-1.5 rounded-lg border border-white/10 bg-[#0c0c0f] hover:border-amber-400/40 text-xs text-zinc-200 transition-colors cursor-pointer"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      {/* Chat Log */}
      <div className="bg-[#141418] border border-white/10 rounded-2xl p-4 flex flex-col min-h-[320px] max-h-[480px]">
        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {history.length === 0 && (
            <div className="rounded-xl border border-dashed border-white/15 p-5 text-center text-sm text-zinc-400">
              <p className="text-zinc-200 font-medium mb-1">नमस्ते! मैं आपका Creative Assistant हूँ।</p>
              <p className="text-xs">
                Tell me how you want your Shayari reel to look — pick any of the 30 templates, add
                light sweep or golden glow, adjust voice/music balance, and optionally remember your style.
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
              {msg.reason && (
                <p className="text-[11px] text-zinc-400 mt-2 border-t border-white/8 pt-1.5">
                  Why: {msg.reason}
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
                            {prop.temporaryOnly ? ' (Marked temporary — double-check before saving.)' : ''}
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
            placeholder='Type in Hindi/Hinglish: e.g. "Apply Royal Rajasthan" or "Golden glow lagao"...'
            className="flex-1 min-h-[44px] rounded-xl bg-[#0c0c0f] border border-white/15 px-3.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
          />
          <button
            type="submit"
            disabled={!input.trim()}
            className="min-h-[44px] px-4 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-105 disabled:opacity-45 text-zinc-950 text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Apply</span>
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
