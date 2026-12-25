import React from 'react';
import {
  Brain,
  Film,
  FolderOpen,
  Mic,
  Music,
  Palette,
  Play,
  Plus,
  Settings,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type { DashboardSection, ReelProject } from '../../types/reel';

interface MobileHomeHubProps {
  project: ReelProject;
  projects: ReelProject[];
  downloadsCount: number;
  savedMusicCount: number;
  onNavigate: (section: DashboardSection) => void;
  onOpenProject: (p: ReelProject) => void;
  onCreateNewBlank: () => void;
  onOpenAssistant: () => void;
  onStartPreview: () => void;
}

export const MobileHomeHub: React.FC<MobileHomeHubProps> = ({
  project,
  projects,
  downloadsCount,
  savedMusicCount,
  onNavigate,
  onOpenProject,
  onCreateNewBlank,
  onOpenAssistant,
  onStartPreview,
}) => {
  const recentProjects = projects.slice(0, 6);
  const shayariPreview = project.shayariText.trim()
    ? project.shayariText.trim().split('\n').slice(0, 2).join(' · ')
    : 'No Shayari lines yet — tap Create to write or generate with AI.';

  const studioShortcuts: Array<{
    id: DashboardSection;
    label: string;
    subtitle: string;
    icon: React.FC<{ className?: string }>;
  }> = [
    { id: 'music', label: 'Music Studio', subtitle: 'Library & Upload', icon: Music },
    { id: 'voice', label: 'Voice Upload', subtitle: 'Sync your awaaz', icon: Mic },
    { id: 'kinetic', label: 'Kinetic AI', subtitle: 'Word acting', icon: Wand2 },
    { id: 'library', label: 'Effects', subtitle: 'Particles & glow', icon: Palette },
    { id: 'learning', label: 'Preferences', subtitle: 'Saved style', icon: Brain },
    { id: 'account', label: 'Account', subtitle: 'Sync & profile', icon: Settings },
  ];

  return (
    <div className="space-y-5 min-w-0">
      {/* Compact Welcome & Stats Summary */}
      <div className="space-y-1">
        <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
          ReelSuno Studio
        </h1>
        <p className="text-xs text-zinc-400">
          {projects.length} saved reels · {downloadsCount} exports · {savedMusicCount} custom tracks
        </p>
      </div>

      {/* Primary Quick-Start Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => {
            onCreateNewBlank();
            onNavigate('maker');
          }}
          className="min-h-[52px] px-4 py-3 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-amber-500 hover:brightness-105 text-zinc-950 font-bold text-sm inline-flex items-center justify-center gap-2 shadow-lg shadow-orange-500/20 cursor-pointer"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span className="truncate">New Shayari Reel</span>
        </button>

        <button
          type="button"
          onClick={onOpenAssistant}
          className="min-h-[52px] px-4 py-3 rounded-2xl border border-amber-400/40 bg-[#141418] hover:border-amber-400/70 text-amber-200 font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="truncate">Ask ReelSuno AI</span>
        </button>
      </div>

      {/* Active Reel Resume Card */}
      <section className="rounded-2xl bg-[#141418] border border-white/10 p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-amber-300/90 uppercase tracking-wider">
              Continue Editing
            </p>
            <h2 className="text-base font-bold text-white truncate mt-0.5">
              {project.title || 'Untitled Shayari Reel'}
            </h2>
            <p className="text-[11px] text-zinc-400 mt-0.5 truncate">
              {project.emotion} · {project.duration}s · {project.music.source === 'none' ? 'No music' : project.music.title}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onNavigate('maker');
              onStartPreview();
            }}
            aria-label="Preview active reel"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-amber-400/15 border border-amber-400/40 text-amber-300 inline-flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Play className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-zinc-300 line-clamp-2 bg-[#0c0c0f] border border-white/8 rounded-xl px-3 py-2.5">
          {shayariPreview}
        </p>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('maker')}
            className="flex-1 min-h-[44px] px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Film className="w-3.5 h-3.5 shrink-0" />
            <span>Open Reel Maker</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('music')}
            className="min-h-[44px] px-3.5 rounded-xl border border-white/12 bg-[#1a1a20] text-zinc-200 hover:border-amber-400/40 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            <Music className="w-3.5 h-3.5 text-amber-400" />
            <span>Music</span>
          </button>
        </div>
      </section>

      {/* Studio Tools Horizontal / Responsive Grid */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
            Studio Tools
          </h2>
        </div>

        <div className="flex overflow-x-auto snap-x snap-mandatory gap-2.5 pb-1 no-scrollbar lg:grid lg:grid-cols-3 lg:overflow-visible">
          {studioShortcuts.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className="min-w-[132px] lg:min-w-0 snap-start min-h-[76px] rounded-2xl bg-[#141418] border border-white/10 hover:border-amber-400/40 p-3 text-left flex flex-col justify-between gap-2 cursor-pointer transition-colors"
              >
                <span className="w-8 h-8 rounded-xl bg-amber-500/12 border border-amber-400/30 text-amber-300 inline-flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">{item.label}</div>
                  <div className="text-[10px] text-zinc-400 truncate">{item.subtitle}</div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent Saved Projects */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
            Recent Reels
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('projects')}
            className="min-h-[36px] px-2 text-xs text-amber-300 hover:text-amber-200 inline-flex items-center gap-1 cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>All Projects</span>
          </button>
        </div>

        {recentProjects.length === 0 ? (
          <div className="rounded-2xl bg-[#141418] border border-white/10 p-4 text-xs text-zinc-400">
            Save your first Shayari reel from the Maker to see it here.
          </div>
        ) : (
          <div className="flex overflow-x-auto snap-x snap-mandatory gap-2.5 pb-1 no-scrollbar lg:grid lg:grid-cols-2 lg:overflow-visible">
            {recentProjects.map((item) => {
              const isCurrent = item.id === project.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenProject(item)}
                  className={`min-w-[215px] lg:min-w-0 snap-start rounded-2xl p-3.5 border text-left space-y-1.5 cursor-pointer transition-colors ${
                    isCurrent
                      ? 'border-amber-400/60 bg-amber-500/10'
                      : 'border-white/10 bg-[#141418] hover:border-amber-400/35'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white truncate">
                      {item.title || 'Untitled Reel'}
                    </span>
                    {isCurrent && (
                      <span className="text-[10px] font-semibold text-amber-300 shrink-0">
                        Active
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-400 line-clamp-1">
                    {item.shayariText.trim() || 'Empty draft'}
                  </p>
                  <p className="text-[10px] text-zinc-500 truncate">
                    {item.emotion} · {item.duration}s
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
