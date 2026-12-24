import React, { useEffect, useState } from 'react';
import { Download, Film, PlusCircle, Trash2 } from 'lucide-react';
import type { RenderedDownloadItem } from '../../types/reel';
import { formatBytes } from '../../lib/storageDb';

interface MyDownloadsSectionProps {
  downloads: RenderedDownloadItem[];
  onDeleteDownload: (id: string) => Promise<void>;
  onGoToCreator: () => void;
}

function DownloadCard({
  item,
  onDelete,
}: {
  item: RenderedDownloadItem;
  onDelete: (id: string) => Promise<void>;
}) {
  const [videoUrl, setVideoUrl] = useState<string>('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const url = URL.createObjectURL(item.mp4Blob);
    setVideoUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [item.mp4Blob]);

  const handleDownload = () => {
    if (!videoUrl) return;
    const safeName = (item.projectTitle || 'reelsuno-shayari')
      .toLowerCase()
      .replace(/[^a-z0-9\u0900-\u097f]+/gi, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48);
    const ext = item.format === 'webm' || item.encoderUsed === 'mediarecorder-webm' ? 'webm' : 'mp4';
    const a = document.createElement('a');
    a.href = videoUrl;
    a.download = `${safeName || 'reelsuno-reel'}-${item.resolution}.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await onDelete(item.id);
    } finally {
      setDeleting(false);
    }
  };

  const createdLabel = new Date(item.createdAt).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <article className="rounded-2xl overflow-hidden bg-[#120d1d] border border-violet-300/12 flex flex-col min-w-0">
      <div className="bg-[#08050d] flex items-center justify-center aspect-[9/12] sm:aspect-[9/13] overflow-hidden">
        {videoUrl && (
          <video
            src={videoUrl}
            controls
            playsInline
            preload="metadata"
            className="w-full h-full object-contain bg-black"
          />
        )}
      </div>

      <div className="p-4 flex-1 flex flex-col gap-3 min-w-0">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-white truncate">
            {item.projectTitle || 'ReelSuno MP4'}
          </h3>
          <div className="text-[11px] text-zinc-400 font-mono-num mt-1 flex flex-wrap gap-x-2 gap-y-0.5">
            <span>{item.width}×{item.height}</span>
            <span>·</span>
            <span>{Math.round(item.durationSec)}s</span>
            <span>·</span>
            <span>{formatBytes(item.fileSizeBytes)}</span>
          </div>
          <div className="text-[11px] text-zinc-500 mt-1 flex items-center justify-between gap-2">
            <span>
              {item.encoderUsed === 'webcodecs-h264-aac'
                ? 'H.264 / AAC MP4'
                : item.encoderUsed === 'mediarecorder-webm'
                  ? 'MediaRecorder WebM'
                  : 'FFmpeg WASM MP4'}
            </span>
            <span className="truncate">{createdLabel}</span>
          </div>
        </div>

        <div className="mt-auto flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={handleDownload}
            className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download {item.format === 'webm' || item.encoderUsed === 'mediarecorder-webm' ? 'WebM' : 'MP4'}</span>
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            title="Remove download"
            aria-label={`Delete rendered MP4 ${item.projectTitle}`}
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-rose-400/15 bg-[#161024] hover:bg-rose-500/15 text-zinc-400 hover:text-rose-300 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
}

export function MyDownloadsSection({
  downloads,
  onDeleteDownload,
  onGoToCreator,
}: MyDownloadsSectionProps) {
  return (
    <div className="space-y-6 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-violet-300/12">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-semibold text-white">
            My Downloads <span className="text-zinc-500 text-base font-normal">· मेरे डाउनलोड्स</span>
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Rendered 9:16 MP4 reels stored locally in your browser so you can replay or download them anytime.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToCreator}
          className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <PlusCircle className="w-3.5 h-3.5" />
          <span>Render New MP4</span>
        </button>
      </div>

      {downloads.length === 0 ? (
        <div className="p-8 sm:p-12 rounded-2xl bg-[#120d1d] border border-violet-300/12 text-center space-y-4">
          <Film className="w-10 h-10 text-violet-400/70 mx-auto" />
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-white">No rendered MP4 files yet</h2>
            <p className="text-sm text-zinc-400 max-w-md mx-auto">
              Finish editing your Shayari reel and export in Step 8 to save real playable MP4 videos here.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToCreator}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-gradient-to-r from-violet-600 to-pink-600 text-xs font-semibold text-white cursor-pointer"
          >
            Go to Export MP4
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4 sm:gap-5">
          {downloads.map((item) => (
            <DownloadCard key={item.id} item={item} onDelete={onDeleteDownload} />
          ))}
        </div>
      )}
    </div>
  );
}
