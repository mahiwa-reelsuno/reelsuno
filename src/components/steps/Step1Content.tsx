import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  FileText,
  Heart,
  Mic2,
  RefreshCw,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type {
  ReelProject,
  ReelTemplateId,
  ServerCapabilityStatus,
  ShayariLineCount,
  ShayariTheme,
} from '../../types/reel';
import {
  ORIGINAL_STARTER_SHAYARI,
  SHAYARI_THEMES,
  splitShayariIntoSubtitleCues,
} from '../../lib/sampleTemplates';
import { parseApiJsonSafe } from '../../lib/voiceCatalog';

interface Step1ContentProps {
  project: ReelProject;
  serverStatus: ServerCapabilityStatus;
  showHindiTips: boolean;
  standaloneMode?: boolean;
  onChange: (updater: (prev: ReelProject) => ReelProject) => void;
  onNextStep?: () => void;
  onGoToVoiceStudio?: () => void;
  onAutoMakeReel?: (templateId: ReelTemplateId) => void;
  onSaveFavoriteShayari?: (payload: {
    title: string;
    theme: ShayariTheme;
    script: 'hindi' | 'hinglish' | 'both';
    lineCount: number;
    shayariText: string;
    caption: string;
    hashtags: string[];
  }) => Promise<void>;
}

const LINE_COUNTS: Array<{ count: ShayariLineCount; label: string; hindi: string }> = [
  { count: 2, label: '2 Lines', hindi: 'शेर' },
  { count: 4, label: '4 Lines', hindi: 'क़तआ' },
  { count: 8, label: '8 Lines', hindi: 'नज़्म' },
];

export const Step1Content: React.FC<Step1ContentProps> = ({
  project,
  serverStatus,
  showHindiTips,
  standaloneMode = false,
  onChange,
  onNextStep,
  onGoToVoiceStudio,
  onAutoMakeReel,
  onSaveFavoriteShayari,
}) => {
  const [scriptChoice, setScriptChoice] = useState<'hindi' | 'hinglish' | 'both'>('hindi');
  const [lineCount, setLineCount] = useState<ShayariLineCount>(4);
  const [topicHint, setTopicHint] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [savingFav, setSavingFav] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const handleShayariTextChange = (newText: string) => {
    onChange((prev) => ({
      ...prev,
      shayariText: newText,
      subtitles: splitShayariIntoSubtitleCues(newText, prev.duration),
    }));
  };

  const handleGenerateAiShayari = async () => {
    setErrorMsg('');
    setStatusMsg('');
    setIsGenerating(true);

    try {
      const res = await fetch('/api/ai/shayari', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          theme: project.theme,
          script: scriptChoice,
          lineCount,
          topic: topicHint.trim(),
        }),
      });
      const data = await parseApiJsonSafe<{
        error?: string;
        shayariText?: string;
        title?: string;
        caption?: string;
        hashtags?: string[];
        keywords?: string[];
      }>(res, 'Shayari AI');

      if (!res.ok || !data.shayariText) {
        setErrorMsg(
          data.error ||
            'AI Shayari generation failed. Please check server GEMINI_API_KEY and retry, or write your own Shayari below.'
        );
        return;
      }

      onChange((prev) => ({
        ...prev,
        isDemo: false,
        title: data.title || prev.title,
        shayariText: data.shayariText || '',
        caption: data.caption || prev.caption,
        hashtags: data.hashtags && data.hashtags.length > 0 ? data.hashtags : prev.hashtags,
        keywords: data.keywords && data.keywords.length > 0 ? data.keywords : prev.keywords,
        subtitles: splitShayariIntoSubtitleCues(data.shayariText || '', prev.duration),
      }));
      const actualLines = (data.shayariText || '')
        .split(/\n+/)
        .filter((l) => l.trim()).length;
      setStatusMsg(
        `Original ${actualLines}-line ${project.theme} Shayari generated and synced to Reel subtitles.`
      );
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Network error while reaching the AI Shayari endpoint.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleInsertOriginalStarter = (theme: ShayariTheme) => {
    const starter = ORIGINAL_STARTER_SHAYARI[theme];
    setErrorMsg('');
    const lines = starter.shayariText.split(/\n+/).filter(Boolean);
    const trimmedText = lineCount === 2 ? lines.slice(0, 2).join('\n') : starter.shayariText;
    onChange((prev) => ({
      ...prev,
      theme,
      title: starter.title,
      shayariText: trimmedText,
      caption: starter.caption,
      hashtags: starter.hashtags,
      keywords: starter.keywords,
      subtitles: splitShayariIntoSubtitleCues(trimmedText, prev.duration, starter.highlightHint),
    }));
    setStatusMsg(`Loaded original ${theme} starter Shayari for editing.`);
  };

  const handleCopyShayari = async () => {
    if (!project.shayariText.trim()) return;
    try {
      await navigator.clipboard.writeText(project.shayariText.trim());
      setCopied(true);
      setStatusMsg('Shayari copied to clipboard.');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setErrorMsg('Clipboard access blocked. Please select and copy the text manually.');
    }
  };

  const handleSaveFavorite = async () => {
    if (!onSaveFavoriteShayari) return;
    if (!project.shayariText.trim()) {
      setErrorMsg('Write or generate Shayari before saving to Favourites.');
      return;
    }
    setSavingFav(true);
    setErrorMsg('');
    try {
      await onSaveFavoriteShayari({
        title: project.title.trim() || `${project.theme} Shayari`,
        theme: project.theme,
        script: scriptChoice,
        lineCount: project.shayariText.split(/\n+/).filter((l) => l.trim()).length,
        shayariText: project.shayariText.trim(),
        caption: project.caption.trim(),
        hashtags: project.hashtags,
      });
      setStatusMsg('Saved to Favourite Shayari.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save to Favourites.');
    } finally {
      setSavingFav(false);
    }
  };

  return (
    <div className="space-y-6 min-w-0">
      <div>
        <h2 className="text-lg sm:text-xl font-semibold text-white">
          {standaloneMode
            ? 'Shayari Studio · अपनी शायरी बनाएँ'
            : '01. Shayari & Reel Metadata · अपनी शायरी लिखें'}
        </h2>
        {showHindiTips && (
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            कैटेगरी, भाषा (हिंदी / Hinglish), और 2 / 4 / 8 लाइन चुनकर मौलिक शायरी जनरेट करें, एडिट करें, सेव करें या सीधे आवाज़ व रील में बदलें।
          </p>
        )}
      </div>

      {/* Categories */}
      <div className="space-y-2">
        <label className="block text-xs font-medium text-zinc-300">
          Category · श्रेणी चुनें
        </label>
        <div className="flex flex-wrap gap-2">
          {SHAYARI_THEMES.map(({ theme, labelHindi }) => {
            const active = project.theme === theme;
            return (
              <button
                key={theme}
                type="button"
                onClick={() => onChange((prev) => ({ ...prev, theme }))}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-violet-600 to-pink-600 text-white'
                    : 'bg-[#171126] border border-violet-300/12 text-zinc-300 hover:text-white hover:border-violet-300/30'
                }`}
              >
                {theme} · {labelHindi}
              </button>
            );
          })}
        </div>
      </div>

      {/* Generator Controls */}
      <div className="p-4 rounded-xl bg-[#161024] border border-violet-300/12 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-zinc-300">
            <span className="font-semibold text-white">Original AI Shayari Generator</span>
            <span className="mx-1.5 text-zinc-500">·</span>
            <span className={serverStatus.geminiConfigured ? 'text-emerald-300' : 'text-amber-300'}>
              {serverStatus.geminiConfigured
                ? 'Server AI Connected'
                : 'Backend GEMINI_API_KEY Required'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Language toggle */}
            <div className="flex items-center gap-1 bg-[#0e0a17] p-1 rounded-lg border border-violet-300/10">
              {(
                [
                  { id: 'hindi', label: 'हिंदी' },
                  { id: 'hinglish', label: 'Hinglish' },
                  { id: 'both', label: 'Mixed' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setScriptChoice(opt.id)}
                  className={`min-h-[34px] px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    scriptChoice === opt.id
                      ? 'bg-violet-600 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Line count selector */}
            <div className="flex items-center gap-1 bg-[#0e0a17] p-1 rounded-lg border border-violet-300/10">
              {LINE_COUNTS.map((opt) => (
                <button
                  key={opt.count}
                  type="button"
                  onClick={() => setLineCount(opt.count)}
                  className={`min-h-[34px] px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    lineCount === opt.count
                      ? 'bg-pink-600 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-2.5">
          <input
            type="text"
            value={topicHint}
            onChange={(e) => setTopicHint(e.target.value)}
            placeholder="Custom topic (e.g., शाम की बारिश, पुराना दोस्त, पहली मुलाक़ात)..."
            className="flex-1 min-h-[42px] px-3.5 py-2 rounded-lg bg-[#0d0915] border border-violet-300/15 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
          />

          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={handleGenerateAiShayari}
              disabled={isGenerating}
              className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-lg bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isGenerating ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Wand2 className="w-4 h-4" />
              )}
              <span>
                {isGenerating
                  ? 'Generating...'
                  : project.shayariText.trim()
                    ? 'Regenerate Shayari'
                    : 'Generate Shayari'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleInsertOriginalStarter(project.theme)}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-lg border border-violet-300/20 bg-[#110c1c] hover:bg-violet-500/10 text-zinc-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Load {project.theme} Starter</span>
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-rose-300 bg-rose-950/40 border border-rose-500/30 rounded-lg px-3 py-2">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={handleGenerateAiShayari}
              className="underline font-medium hover:text-white cursor-pointer shrink-0"
            >
              Retry
            </button>
          </div>
        )}
        {statusMsg && !errorMsg && (
          <p className="text-xs text-emerald-300">{statusMsg}</p>
        )}
      </div>

      {/* Editable Shayari Area + Actions */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="shayari-textarea" className="text-xs font-medium text-zinc-300">
            Shayari Text (Hindi or Hinglish) · शायरी टेक्स्ट
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-zinc-500 font-mono-num">
              {project.shayariText.split(/\n+/).filter((l) => l.trim()).length} lines ·{' '}
              {project.shayariText.length} chars
            </span>
            <button
              type="button"
              onClick={handleCopyShayari}
              disabled={!project.shayariText.trim()}
              className="min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-violet-300/18 bg-[#150f23] hover:bg-violet-500/15 text-xs text-zinc-200 disabled:opacity-40 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            {onSaveFavoriteShayari && (
              <button
                type="button"
                onClick={handleSaveFavorite}
                disabled={savingFav || !project.shayariText.trim()}
                className="min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-pink-400/25 bg-pink-500/10 hover:bg-pink-500/20 text-xs text-pink-200 disabled:opacity-40 cursor-pointer"
              >
                <Heart className="w-3.5 h-3.5" />
                <span>{savingFav ? 'Saving...' : 'Favourite'}</span>
              </button>
            )}
          </div>
        </div>
        <textarea
          id="shayari-textarea"
          rows={lineCount === 8 ? 9 : 6}
          value={project.shayariText}
          onChange={(e) => handleShayariTextChange(e.target.value)}
          placeholder={
            'अपनी मौलिक शायरी यहाँ लिखें...\nउदाहरण:\nतेरी एक मुस्कान में ठहर जाती है शाम मेरी,\nबिना कहे भी समझ लेती हैं आँखें बात तेरी।'
          }
          className="w-full px-4 py-3 rounded-xl bg-[#0d0915] border border-violet-300/15 text-base leading-relaxed text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-violet-400"
        />
        <p className="text-[11px] text-zinc-500">
          Every line automatically syncs to your 9:16 Reel subtitles. Original poetry only — never paste copyrighted lyrics.
        </p>
      </div>

      {/* Metadata Fields */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="reel-title" className="block text-xs font-medium text-zinc-300">
            Reel Project Title · शीर्षक
          </label>
          <input
            id="reel-title"
            type="text"
            value={project.title}
            onChange={(e) => onChange((prev) => ({ ...prev, title: e.target.value }))}
            placeholder="e.g., शाम की बारिश"
            className="w-full min-h-[42px] px-3.5 py-2 rounded-lg bg-[#0d0915] border border-violet-300/15 text-sm text-zinc-100 focus:outline-none focus:border-violet-400"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="reel-keywords" className="block text-xs font-medium text-zinc-300">
            Keywords (comma separated) · कीवर्ड्स
          </label>
          <input
            id="reel-keywords"
            type="text"
            value={project.keywords.join(', ')}
            onChange={(e) =>
              onChange((prev) => ({
                ...prev,
                keywords: e.target.value
                  .split(',')
                  .map((k) => k.trim())
                  .filter(Boolean),
              }))
            }
            placeholder="hindi shayari, poetry reel, ehsaas"
            className="w-full min-h-[42px] px-3.5 py-2 rounded-lg bg-[#0d0915] border border-violet-300/15 text-sm text-zinc-100 focus:outline-none focus:border-violet-400"
          />
        </div>

        <div className="space-y-1.5 md:col-span-2">
          <label htmlFor="reel-caption" className="block text-xs font-medium text-zinc-300">
            Reel Caption · इंस्टाग्राम कैप्शन
          </label>
          <input
            id="reel-caption"
            type="text"
            value={project.caption}
            onChange={(e) => onChange((prev) => ({ ...prev, caption: e.target.value }))}
            placeholder="दिल को छू लेने वाली लाइन..."
            className="w-full min-h-[42px] px-3.5 py-2 rounded-lg bg-[#0d0915] border border-violet-300/15 text-sm text-zinc-100 focus:outline-none focus:border-violet-400"
          />
        </div>

        <div className="space-y-1.5 md:col-span-2">
          <label htmlFor="reel-hashtags" className="block text-xs font-medium text-zinc-300">
            Hashtags (space or comma separated) · हैशटैग्स
          </label>
          <input
            id="reel-hashtags"
            type="text"
            value={project.hashtags.join(' ')}
            onChange={(e) =>
              onChange((prev) => ({
                ...prev,
                hashtags: e.target.value
                  .split(/[\s,]+/)
                  .map((h) => (h.startsWith('#') || !h ? h : `#${h}`))
                  .filter(Boolean),
              }))
            }
            placeholder="#ReelSuno #HindiShayari #ShayariReels"
            className="w-full min-h-[42px] px-3.5 py-2 rounded-lg bg-[#0d0915] border border-violet-300/15 text-sm text-zinc-100 focus:outline-none focus:border-violet-400"
          />
        </div>
      </div>

      {/* Footer Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-3 border-t border-violet-300/10">
        {onAutoMakeReel && (
          <button
            type="button"
            onClick={() => {
              const tpl: ReelTemplateId =
                project.theme === 'Sad' || project.theme === 'Emotional'
                  ? 'Sad'
                  : project.theme === 'Attitude'
                    ? 'Royal'
                    : project.theme === 'Motivation'
                      ? 'Cinematic'
                      : 'Romantic';
              onAutoMakeReel(tpl);
            }}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-lg border border-pink-400/30 bg-pink-500/12 hover:bg-pink-500/20 text-pink-200 text-xs font-semibold cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Auto-Make Reel with Template</span>
          </button>
        )}

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:ml-auto">
          {standaloneMode && onGoToVoiceStudio && (
            <button
              type="button"
              onClick={onGoToVoiceStudio}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Mic2 className="w-4 h-4" />
              <span>Next: Generate AI Voice · आवाज़ बनाएँ</span>
            </button>
          )}

          {!standaloneMode && onNextStep && (
            <button
              type="button"
              onClick={onNextStep}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Next: Add Images · तस्वीरें जोड़ें</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
