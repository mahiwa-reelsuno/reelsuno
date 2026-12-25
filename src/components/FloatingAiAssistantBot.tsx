import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  FileText,
  Loader2,
  Music,
  RefreshCw,
  Send,
  Sparkles,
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
  ReelEmotion,
  ReelProject,
  RenderedDownloadItem,
  SavedAudioItem,
  SavedMusicTrackItem,
  ServerCapabilityStatus,
  UserFeedbackItem,
} from '../types/reel';
import {
  EMOTION_PRESETS,
  getBuiltInTemplateById,
} from '../lib/creativeDirector';
import {
  type CompanionContext,
  getTransparentDirectorSummary,
  processCompanionMessage,
} from '../lib/assistantEngine';
import { getContextSuggestedQuestions } from '../lib/websiteKnowledge';
import { resolveMemoryAwareDirectorRecommendations } from '../lib/learningEngine';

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
  signedInEmail: string | null;
  capabilities: ServerCapabilityStatus;
  history: AssistantChatMessage[];
  syncReasons?: string[];
  isBusy?: boolean;
  onUpdateProject: (updater: (prev: ReelProject) => ReelProject) => void;
  onHistoryChange: (messages: AssistantChatMessage[]) => void;
  onApproveProposal: (proposal: PendingPreferenceProposal) => void;
  onRecordLearningEvent?: (params: {
    project: ReelProject;
    eventType: LearningEventType;
    removedEffects?: string[];
    addedEffects?: string[];
    source: string;
  }) => void;
  onAutoCreate: () => Promise<void> | void;
  onSyncMusic: () => Promise<void> | void;
}

const MOOD_CYCLE: ReelEmotion[] = [
  'romantic',
  'sad',
  'heartbreak',
  'anger',
  'attitude',
  'hope',
  'motivation',
  'peace',
  'nostalgia',
  'spiritual',
  'mixed',
];

const AnimatedBotAvatar: React.FC<{
  emotion: ReelEmotion;
  isBusy?: boolean;
  size?: 'sm' | 'md';
}> = ({ emotion, isBusy, size = 'md' }) => {
  const px = size === 'sm' ? 30 : 38;
  const eyeColor =
    emotion === 'sad' || emotion === 'heartbreak'
      ? '#60A5FA'
      : emotion === 'anger' || emotion === 'attitude'
        ? '#FB7185'
        : emotion === 'peace'
          ? '#34D399'
          : '#FBBF24';

  const mouthPath =
    emotion === 'sad' || emotion === 'heartbreak'
      ? 'M 21 30 Q 25 27 29 30'
      : emotion === 'anger' || emotion === 'attitude'
        ? 'M 20 29 L 30 28'
        : 'M 20 27.5 Q 25 32 30 27.5';

  return (
    <svg
      width={px}
      height={px}
      viewBox="0 0 50 50"
      aria-hidden="true"
      className={`shrink-0 ${isBusy ? 'animate-pulse' : ''}`}
    >
      <defs>
        <radialGradient id="botHalo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={eyeColor} stopOpacity="0.35" />
          <stop offset="100%" stopColor={eyeColor} stopOpacity="0" />
        </radialGradient>
        <linearGradient id="botShell" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#262630" />
          <stop offset="100%" stopColor="#121218" />
        </linearGradient>
      </defs>

      <circle cx="25" cy="25" r="24" fill="url(#botHalo)" />

      <g>
        <animateTransform
          attributeName="transform"
          type="translate"
          values="0 0; 0 -1.8; 0 0"
          dur="2.8s"
          repeatCount="indefinite"
        />
        <line x1="25" y1="5" x2="25" y2="11" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
        <circle cx="25" cy="4.5" r="2.6" fill={eyeColor}>
          <animate attributeName="opacity" values="0.6;1;0.6" dur="1.8s" repeatCount="indefinite" />
        </circle>

        <rect
          x="10"
          y="11"
          width="30"
          height="26"
          rx="9"
          fill="url(#botShell)"
          stroke="#F59E0B"
          strokeOpacity="0.65"
          strokeWidth="1.5"
        />
        <rect x="14" y="15.5" width="22" height="17" rx="6" fill="#09090D" />

        <ellipse cx="20" cy="22" rx="2.4" ry="2.8" fill={eyeColor}>
          <animate
            attributeName="ry"
            values="2.8;2.8;0.3;2.8;2.8"
            keyTimes="0;0.82;0.86;0.9;1"
            dur="4.2s"
            repeatCount="indefinite"
          />
        </ellipse>
        <ellipse cx="30" cy="22" rx="2.4" ry="2.8" fill={eyeColor}>
          <animate
            attributeName="ry"
            values="2.8;2.8;0.3;2.8;2.8"
            keyTimes="0;0.82;0.86;0.9;1"
            dur="4.2s"
            repeatCount="indefinite"
          />
        </ellipse>

        <path
          d={mouthPath}
          fill="none"
          stroke={eyeColor}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
};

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
  signedInEmail,
  capabilities,
  history,
  syncReasons,
  isBusy,
  onUpdateProject,
  onHistoryChange,
  onApproveProposal,
  onRecordLearningEvent,
  onAutoCreate,
  onSyncMusic,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [botFeedback, setBotFeedback] = useState('');
  const [approvedIds, setApprovedIds] = useState<Record<string, boolean>>({});
  const [dismissedIds, setDismissedIds] = useState<Record<string, boolean>>({});
  const [appliedSuggestionIds, setAppliedSuggestionIds] = useState<Record<string, boolean>>({});
  const [appliedDraftIds, setAppliedDraftIds] = useState<Record<string, boolean>>({});

  const summary = useMemo(() => getTransparentDirectorSummary(project), [project]);
  const memoryRec = useMemo(
    () =>
      resolveMemoryAwareDirectorRecommendations({
        shayariText: project.shayariText,
        explicitEmotion: summary.detectedEmotion,
        explicitTemplateId: project.reelTemplate,
        learningEnabled: preferences.learningEnabled,
        individualMemory,
        globalIntelligence,
      }),
    [
      project.shayariText,
      project.reelTemplate,
      summary.detectedEmotion,
      preferences.learningEnabled,
      individualMemory,
      globalIntelligence,
    ]
  );

  const contextQuickPrompts = useMemo(
    () =>
      getContextSuggestedQuestions({
        activeSection,
        studioPanelMode,
        project,
      }),
    [activeSection, studioPanelMode, project]
  );

  const currentEmotion = summary.detectedEmotion;

  const flashBotFeedback = (msg: string) => {
    setBotFeedback(msg);
    window.setTimeout(() => setBotFeedback(''), 3200);
  };

  const handleImproveEffects = () => {
    const preset = EMOTION_PRESETS[currentEmotion] || EMOTION_PRESETS.romantic;
    const nextProject: ReelProject = {
      ...project,
      effectIntensity: Math.min(96, Math.max(78, (project.effectIntensity ?? 75) + 12)),
      particleType: project.particleType === 'none' ? preset.particleType : project.particleType,
      visualEffects: {
        lightSweep: true,
        glowBreathing: true,
        lensFlare:
          project.visualEffects?.lensFlare ??
          (currentEmotion === 'hope' || currentEmotion === 'motivation'),
        lightRays:
          project.visualEffects?.lightRays ??
          (currentEmotion === 'spiritual' || currentEmotion === 'romantic'),
        textReflection: project.visualEffects?.textReflection ?? false,
      },
      subtitleStyle: {
        ...project.subtitleStyle,
        glowColor: project.subtitleStyle.glowColor || preset.glowColor,
        highlightColor: project.subtitleStyle.highlightColor || preset.highlightColor,
      },
    };
    onUpdateProject(() => nextProject);
    onRecordLearningEvent?.({
      project: nextProject,
      eventType: 'ai_suggestion_accepted',
      addedEffects: ['vfx:lightSweep', 'vfx:glowBreathing'],
      source: 'FloatingBot-ImproveEffects',
    });
    flashBotFeedback('Glow breathing, light sweep & particles updated.');
  };

  const handleCycleMood = () => {
    const idx = MOOD_CYCLE.indexOf(currentEmotion);
    const nextMood = MOOD_CYCLE[(idx + 1) % MOOD_CYCLE.length];
    const preset = EMOTION_PRESETS[nextMood];
    const tpl = getBuiltInTemplateById('ai-auto', nextMood);
    onUpdateProject((prev) => ({
      ...prev,
      emotion: nextMood,
      particleType: tpl.particleType,
      effectIntensity: tpl.effectIntensity,
      globalTransition: tpl.transition,
      subtitleStyle: {
        ...prev.subtitleStyle,
        textColor: tpl.textColor,
        highlightColor: tpl.highlightColor,
        glowColor: tpl.glowColor,
        animation: tpl.animation,
      },
    }));
    flashBotFeedback(`Mood switched to ${preset.emoji} ${preset.label}.`);
  };

  const handleResetSuggestions = () => {
    const removed: string[] = [];
    if (project.visualEffects?.lightSweep) removed.push('vfx:lightSweep');
    if (project.visualEffects?.lensFlare) removed.push('vfx:lensFlare');
    if (project.visualEffects?.lightRays) removed.push('vfx:lightRays');
    if (project.visualEffects?.glowBreathing) removed.push('vfx:glowBreathing');
    if (project.visualEffects?.textReflection) removed.push('vfx:textReflection');

    const nextProject: ReelProject = {
      ...project,
      reelTemplate: 'ai-auto',
      effectIntensity: 75,
      visualEffects: {
        lightSweep: false,
        textReflection: false,
        lensFlare: false,
        lightRays: false,
        glowBreathing: false,
      },
    };
    onUpdateProject(() => nextProject);
    onRecordLearningEvent?.({
      project: nextProject,
      eventType: 'ai_suggestion_rejected',
      removedEffects: removed,
      source: 'FloatingBot-ResetSuggestions',
    });
    flashBotFeedback('Visual overrides reset to AI Auto defaults.');
  };

  const handleSendCommand = async (overrideCmd?: string) => {
    const text = (overrideCmd ?? chatInput).trim();
    if (!text || isSending) return;

    if (!overrideCmd) setChatInput('');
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
            source: 'FloatingCompanion-Command',
          });
        }
      }

      const userMsg: AssistantChatMessage = {
        id: `bot-u-${Date.now()}`,
        role: 'user',
        text,
        createdAt: new Date().toISOString(),
      };
      const botMsg: AssistantChatMessage = {
        id: `bot-a-${Date.now() + 1}`,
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
      onHistoryChange([...history, userMsg, botMsg]);
    } finally {
      setIsSending(false);
    }
  };

  const recentMessages = history.slice(-6);

  return (
    <div className="fixed bottom-20 lg:bottom-5 left-4 z-40 max-w-[calc(100vw-2rem)]">
      {!expanded ? (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          aria-label="Open ReelSuno Creative Companion"
          className="group flex items-center gap-2.5 pl-2 pr-3.5 py-2 rounded-2xl bg-[#141418]/95 backdrop-blur-md border border-amber-400/45 shadow-xl shadow-black/60 hover:border-amber-300 transition-all cursor-pointer"
        >
          <AnimatedBotAvatar emotion={currentEmotion} isBusy={isBusy || isSending} size="sm" />
          <div className="text-left min-w-0">
            <div className="text-xs font-bold text-white">ReelSuno Companion</div>
            <div className="text-[10px] text-amber-300/90 truncate max-w-[165px]">
              {summary.emotionLabel}
            </div>
          </div>
        </button>
      ) : (
        <div className="w-[calc(100vw-2rem)] sm:w-[385px] max-h-[78vh] flex flex-col rounded-2xl bg-[#141418]/96 backdrop-blur-xl border border-amber-400/40 shadow-2xl shadow-black/80 overflow-hidden">
          {/* Header */}
          <div className="px-3.5 py-2.5 border-b border-white/10 bg-[#1a1a20] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <AnimatedBotAvatar emotion={currentEmotion} isBusy={isBusy || isSending} size="sm" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">ReelSuno Companion</div>
                <div className="text-[10px] text-amber-300/85 truncate">
                  {summary.emotionLabel} · {summary.templateName}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              aria-label="Minimize Companion"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 cursor-pointer"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="p-3 space-y-3 overflow-y-auto flex-1 text-xs">
            {/* Compact Active Context Card */}
            <div className="rounded-xl bg-[#0c0c10] border border-white/10 p-2.5 space-y-1">
              <div className="text-[10px] text-zinc-400">
                {summary.lighting} · {summary.animation} · {summary.particleType}
              </div>
              {summary.anchorKeywords.length > 0 && (
                <div className="text-[10px] text-zinc-400">
                  Key words:{' '}
                  <span className="text-amber-200">{summary.anchorKeywords.join(' · ')}</span>
                </div>
              )}
              {(syncReasons && syncReasons.length > 0
                ? syncReasons
                : [...memoryRec.explanations, ...summary.reasons]
              )
                .slice(0, 2)
                .map((r, i) => (
                  <p key={i} className="text-[10px] text-zinc-300 leading-snug">
                    • {r}
                  </p>
                ))}
            </div>

            {botFeedback && (
              <div className="rounded-lg bg-emerald-500/12 border border-emerald-400/30 px-2.5 py-1.5 text-[11px] text-emerald-200">
                {botFeedback}
              </div>
            )}

            {/* Quick Director Actions */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={isBusy}
                onClick={async () => {
                  await onAutoCreate();
                  flashBotFeedback('AI Director updated your Shayari reel.');
                }}
                className="min-h-[34px] px-2.5 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 text-zinc-950 font-bold text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>Auto Create</span>
              </button>
              <button
                type="button"
                onClick={handleImproveEffects}
                className="min-h-[34px] px-2.5 rounded-lg border border-amber-400/35 bg-amber-500/12 text-amber-200 font-semibold text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Improve Effects</span>
              </button>
              <button
                type="button"
                onClick={handleCycleMood}
                className="min-h-[34px] px-2.5 rounded-lg border border-white/12 bg-[#1a1a20] text-zinc-200 font-medium text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer hover:border-amber-400/40"
              >
                <span>Change Mood</span>
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={async () => {
                  await onSyncMusic();
                  flashBotFeedback('Beats & voice clarity synced.');
                }}
                className="min-h-[34px] px-2.5 rounded-lg border border-white/12 bg-[#1a1a20] text-zinc-200 font-medium text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer hover:border-amber-400/40 disabled:opacity-50"
              >
                <Music className="w-3.5 h-3.5 text-amber-400" />
                <span>Sync Music</span>
              </button>
              <button
                type="button"
                onClick={handleResetSuggestions}
                className="col-span-2 min-h-[30px] px-2.5 rounded-lg border border-white/10 bg-[#101015] text-zinc-400 hover:text-white text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Reset Suggestions</span>
              </button>
            </div>

            {/* Context-Aware Suggested Questions / Commands */}
            <div className="flex flex-wrap gap-1">
              {contextQuickPrompts.map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  disabled={isSending}
                  onClick={() => handleSendCommand(cmd)}
                  className="px-2 py-1 rounded-md border border-white/10 bg-[#1b1b22] hover:border-amber-400/40 text-[10px] text-zinc-300 cursor-pointer disabled:opacity-50"
                >
                  {cmd}
                </button>
              ))}
            </div>

            {/* Conversation Messages */}
            {recentMessages.length > 0 && (
              <div className="space-y-2 max-h-52 overflow-y-auto pr-0.5">
                {recentMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-lg p-2.5 text-[11px] whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'ml-auto max-w-[85%] bg-amber-500/20 border border-amber-400/35 text-amber-100'
                        : 'mr-auto max-w-[96%] bg-[#0c0c10] border border-white/10 text-zinc-200'
                    }`}
                  >
                    <p className="leading-relaxed">{msg.text}</p>

                    {msg.musicLinks && msg.musicLinks.length > 0 && (
                      <div className="mt-2 space-y-1">
                        {msg.musicLinks.map((lnk, i) => (
                          <a
                            key={`${msg.id}-lnk-${i}`}
                            href={lnk.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-between gap-2 rounded-md border border-white/10 bg-[#16161c] hover:border-amber-400/40 px-2 py-1.5 text-[10px] text-amber-200"
                          >
                            <span className="truncate font-medium">
                              {lnk.title}
                              {lnk.subtitle ? ` — ${lnk.subtitle}` : ''}
                            </span>
                            <ExternalLink className="w-3 h-3 shrink-0 text-amber-400" />
                          </a>
                        ))}
                      </div>
                    )}

                    {msg.suggestedAction && (
                      <div className="mt-2">
                        {appliedSuggestionIds[msg.suggestedAction.id] ? (
                          <span className="inline-flex items-center gap-1 text-[10px] text-emerald-300 font-medium">
                            <CheckCircle2 className="w-3 h-3" /> Applied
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
                            className="w-full py-1.5 px-2.5 rounded-md bg-gradient-to-r from-amber-400 to-orange-500 text-zinc-950 font-bold text-[10px] inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <Wand2 className="w-3 h-3" />
                            <span>{msg.suggestedAction.label}</span>
                          </button>
                        )}
                      </div>
                    )}

                    {msg.shayariDraft && (
                      <div className="mt-2 space-y-1.5 rounded-md border border-amber-400/30 bg-amber-500/8 p-2">
                        <p className="text-[10px] font-semibold text-amber-300">
                          {msg.shayariDraft.title} · {msg.shayariDraft.providerLabel}
                        </p>
                        <p className="text-[11px] text-amber-100 whitespace-pre-wrap">
                          {msg.shayariDraft.lines}
                        </p>
                        {appliedDraftIds[msg.id] ? (
                          <span className="inline-flex items-center gap-1 text-[10px] text-emerald-300 font-medium">
                            <CheckCircle2 className="w-3 h-3" /> Added to Reel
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
                              flashBotFeedback('Shayari placed into your active reel.');
                            }}
                            className="py-1 px-2 rounded bg-amber-400 text-zinc-950 font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <FileText className="w-3 h-3" />
                            <span>Use Shayari in Reel</span>
                          </button>
                        )}
                      </div>
                    )}

                    {msg.pendingProposals && msg.pendingProposals.length > 0 && (
                      <div className="mt-2 space-y-1">
                        {msg.pendingProposals.map((prop) => {
                          if (dismissedIds[prop.id]) return null;
                          if (approvedIds[prop.id]) {
                            return (
                              <span
                                key={prop.id}
                                className="inline-flex items-center gap-1 text-[10px] text-emerald-300"
                              >
                                <CheckCircle2 className="w-3 h-3" /> Saved {prop.label}
                              </span>
                            );
                          }
                          return (
                            <div
                              key={prop.id}
                              className="flex items-center justify-between gap-1 rounded bg-amber-500/10 border border-amber-400/25 px-2 py-1"
                            >
                              <span className="text-[10px] text-amber-200 truncate">{prop.label}</span>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onApproveProposal(prop);
                                    setApprovedIds((p) => ({ ...p, [prop.id]: true }));
                                    onRecordLearningEvent?.({
                                      project,
                                      eventType: 'ai_suggestion_accepted',
                                      source: 'FloatingBot-ApproveProposal',
                                    });
                                  }}
                                  className="px-1.5 py-0.5 rounded bg-amber-400 text-zinc-950 font-semibold text-[10px] cursor-pointer"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDismissedIds((p) => ({ ...p, [prop.id]: true }));
                                    onRecordLearningEvent?.({
                                      project,
                                      eventType: 'ai_suggestion_rejected',
                                      source: 'FloatingBot-DismissProposal',
                                    });
                                  }}
                                  aria-label="Dismiss"
                                  className="p-0.5 text-zinc-400 hover:text-white cursor-pointer"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Chat Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendCommand();
            }}
            className="p-2.5 border-t border-white/10 bg-[#18181e] flex items-center gap-1.5"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask anything or edit your reel (Hindi / English)..."
              className="flex-1 min-h-[36px] rounded-lg bg-[#0c0c0f] border border-white/12 px-2.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              disabled={!chatInput.trim() || isSending}
              aria-label="Send message"
              className="min-h-[36px] px-3 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-zinc-950 font-semibold inline-flex items-center justify-center cursor-pointer"
            >
              {isSending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
