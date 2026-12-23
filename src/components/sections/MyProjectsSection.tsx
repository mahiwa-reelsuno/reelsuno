import React, { useState } from 'react';
import {
  CloudUpload,
  Copy,
  Film,
  FolderOpen,
  PlusCircle,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { ReelProject } from '../../types/reel';

interface MyProjectsSectionProps {
  projects: ReelProject[];
  activeProjectId: string;
  firebaseConfigured: boolean;
  firebaseUser: User | null;
  onOpenProject: (project: ReelProject) => void;
  onCreateNewBlank: () => void;
  onLoadDemoProject: () => void;
  onDuplicateProject: (project: ReelProject) => Promise<void>;
  onDeleteProject: (id: string) => Promise<void>;
  onSyncProjectToFirebase: (project: ReelProject) => Promise<void>;
}

export function MyProjectsSection({
  projects,
  activeProjectId,
  firebaseConfigured,
  firebaseUser,
  onOpenProject,
  onCreateNewBlank,
  onLoadDemoProject,
  onDuplicateProject,
  onDeleteProject,
  onSyncProjectToFirebase,
}: MyProjectsSectionProps) {
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleSync = async (proj: ReelProject) => {
    setSyncingId(proj.id);
    setStatusMsg(null);
    try {
      await onSyncProjectToFirebase(proj);
      setStatusMsg({
        type: 'ok',
        text: `"${proj.title || 'Untitled Reel'}" synced to your Firestore account.`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Cloud sync failed.',
      });
    } finally {
      setSyncingId(null);
    }
  };

  const handleDuplicate = async (proj: ReelProject) => {
    setDuplicatingId(proj.id);
    setStatusMsg(null);
    try {
      await onDuplicateProject(proj);
      setStatusMsg({
        type: 'ok',
        text: `Created a copy of "${proj.title || 'Untitled Reel'}".`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not duplicate project.',
      });
    } finally {
      setDuplicatingId(null);
    }
  };

  const handleDelete = async (proj: ReelProject) => {
    setDeletingId(proj.id);
    setStatusMsg(null);
    try {
      await onDeleteProject(proj.id);
      setStatusMsg({
        type: 'ok',
        text: `Deleted "${proj.title || 'Untitled Reel'}".`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not delete project.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-violet-300/12">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-semibold text-white">
            My Projects <span className="text-zinc-500 text-base font-normal">· मेरे प्रोजेक्ट्स</span>
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Projects auto-save locally in your browser IndexedDB
            {firebaseConfigured && firebaseUser
              ? ' and can be synced to your standalone Firebase project.'
              : '.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onLoadDemoProject}
            className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-violet-300/20 bg-[#150f23] hover:bg-violet-500/12 text-xs font-medium text-violet-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-pink-400" />
            <span>Load Demo</span>
          </button>
          <button
            type="button"
            onClick={onCreateNewBlank}
            className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>New Reel Project</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`px-4 py-3 rounded-xl text-xs border ${
            statusMsg.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-400/25 text-emerald-200'
              : 'bg-rose-500/10 border-rose-400/25 text-rose-200'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {projects.length === 0 ? (
        <div className="p-8 sm:p-12 rounded-2xl bg-[#120d1d] border border-violet-300/12 text-center space-y-4">
          <Film className="w-10 h-10 text-violet-400/70 mx-auto" />
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-white">No saved reels yet</h2>
            <p className="text-sm text-zinc-400 max-w-md mx-auto">
              Start a blank Shayari reel or load the sample demo project to test the 8-step studio workflow.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onCreateNewBlank}
              className="min-h-[42px] px-4 py-2 rounded-lg bg-gradient-to-r from-violet-600 to-pink-600 text-xs font-semibold text-white cursor-pointer"
            >
              Create First Reel
            </button>
            <button
              type="button"
              onClick={onLoadDemoProject}
              className="min-h-[42px] px-4 py-2 rounded-lg border border-violet-300/20 text-xs font-medium text-zinc-200 hover:bg-violet-500/10 cursor-pointer"
            >
              Load Sample Demo
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4 sm:gap-5">
          {projects.map((proj) => {
            const thumb = proj.slides[0]?.imageUrl;
            const isActive = proj.id === activeProjectId;
            const updatedLabel = new Date(proj.updatedAt).toLocaleString(undefined, {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <article
                key={proj.id}
                className={`rounded-2xl overflow-hidden bg-[#120d1d] border transition-colors flex flex-col min-w-0 ${
                  isActive
                    ? 'border-pink-500/50'
                    : 'border-violet-300/12 hover:border-violet-300/25'
                }`}
              >
                <div className="relative aspect-[16/10] bg-[#0b0713] overflow-hidden">
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={proj.title || 'Reel project cover'}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-violet-950/60 to-pink-950/40 text-zinc-500">
                      <Film className="w-8 h-8" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#120d1d] via-[#120d1d]/30 to-transparent" />
                  <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2 text-[11px] font-medium text-zinc-200">
                    <span className="font-mono-num">
                      {proj.duration}s · {proj.resolution}
                    </span>
                    <span className="text-violet-200 truncate">
                      {proj.isDemo ? 'Demo' : proj.theme}
                    </span>
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col gap-3 min-w-0">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-white truncate">
                      {proj.title || 'Untitled Shayari Reel'}
                    </h3>
                    <p className="text-xs text-zinc-400 line-clamp-2 mt-1 min-h-[2rem]">
                      {proj.shayariText || 'No Shayari text entered yet.'}
                    </p>
                  </div>

                  <div className="text-[11px] text-zinc-500 flex items-center justify-between gap-2 pt-1 border-t border-violet-300/8">
                    <span>{proj.slides.length} images</span>
                    <span className="truncate">{updatedLabel}</span>
                  </div>

                  <div className="mt-auto pt-1 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenProject(proj)}
                      className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white transition-colors cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>{isActive ? 'Continue Editing' : 'Open'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDuplicate(proj)}
                      disabled={duplicatingId === proj.id}
                      title="Duplicate project"
                      aria-label={`Duplicate ${proj.title || 'project'}`}
                      className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-violet-300/15 bg-[#161024] hover:bg-violet-500/15 text-zinc-300 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>

                    {firebaseConfigured && firebaseUser && (
                      <button
                        type="button"
                        onClick={() => handleSync(proj)}
                        disabled={syncingId === proj.id}
                        title="Sync to Firebase Firestore"
                        aria-label={`Sync ${proj.title || 'project'} to cloud`}
                        className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-violet-300/15 bg-[#161024] hover:bg-violet-500/15 text-violet-300 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <CloudUpload className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDelete(proj)}
                      disabled={deletingId === proj.id}
                      title="Delete project"
                      aria-label={`Delete ${proj.title || 'project'}`}
                      className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-rose-400/15 bg-[#161024] hover:bg-rose-500/15 text-zinc-400 hover:text-rose-300 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
