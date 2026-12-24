import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Download,
  Film,
  Loader2,
  XCircle,
} from 'lucide-react';
import type {
  ReelProject,
  RenderedDownloadItem,
  VideoResolution,
} from '../../types/reel';
import {
  renderProjectToMp4,
  type ExportedMp4Output,
  type RenderProgressInfo,
} from '../../lib/mp4Exporter';
import { formatBytes, saveRenderedDownload } from '../../lib/storageDb';

interface Step8ExportDownloadProps {
  project: ReelProject;
  lowEndOptimization: boolean;
  showHindiTips: boolean;
  onChange: (updater: (prev: ReelProject) => ReelProject) => void;
  onPrevStep: () => void;
  onDownloadSaved: (item: RenderedDownloadItem) => void;
}

export const Step8ExportDownload: React.FC<Step8ExportDownloadProps> = ({
  project,
  lowEndOptimization,
  showHindiTips,
  onChange,
  onPrevStep,
  onDownloadSaved,
}) => {
  const abortRef = useRef<AbortController | null>(null);
  const [isRendering, setIsRendering] = useState(false);
  const [progress, setProgress] = useState<RenderProgressInfo | null>(null);
  const [renderError, setRenderError] = useState<string>('');
  const [exportedResult, setExportedResult] = useState<ExportedMp4Output | null>(null);
  const [exportedVideoUrl, setExportedVideoUrl] = useState<string>('');
  const [verifiedDurationSec, setVerifiedDurationSec] = useState<number>(project.duration);

  useEffect(() => {
    return () => {
      if (exportedVideoUrl) {
        URL.revokeObjectURL(exportedVideoUrl);
      }
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, [exportedVideoUrl]);

  const handleStartRenderMp4 = async () => {
    setRenderError('');
    if (exportedVideoUrl) {
      URL.revokeObjectURL(exportedVideoUrl);
      setExportedVideoUrl('');
    }
    setExportedResult(null);

    const controller = new AbortController();
    abortRef.current = controller;
    setIsRendering(true);
    setProgress({
      percent: 1,
      phase: 'preparing',
      detail: 'Initializing 9:16 MP4 render pipeline...',
    });

    try {
      const output = await renderProjectToMp4(project, {
        lowEndOptimization,
        signal: controller.signal,
        onProgress: (info) => setProgress(info),
      });

      const blobUrl = URL.createObjectURL(output.mp4Blob);
      setExportedResult(output);
      setExportedVideoUrl(blobUrl);
      setVerifiedDurationSec(output.durationSec);

      const savedItem: RenderedDownloadItem = {
        id: crypto.randomUUID(),
        projectId: project.id,
        projectTitle: project.title || 'ReelSuno Shayari Video',
        createdAt: new Date().toISOString(),
        resolution: project.resolution,
        width: output.width,
        height: output.height,
        durationSec: output.durationSec,
        fileSizeBytes: output.fileSizeBytes,
        format: output.format,
        encoderUsed: output.encoderUsed,
        mp4Blob: output.mp4Blob,
      };

      await saveRenderedDownload(savedItem).catch((err) =>
        console.warn('Could not persist rendered MP4 to IndexedDB:', err)
      );
      onDownloadSaved(savedItem);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'An unexpected error occurred during MP4 video encoding.';
      setRenderError(msg);
      setProgress(null);
    } finally {
      setIsRendering(false);
      abortRef.current = null;
    }
  };

  const handleCancelRender = () => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
  };

  const handleTriggerDownload = () => {
    if (!exportedResult || !exportedVideoUrl) return;
    const safeTitle = (project.title || 'reelsuno-shayari')
      .replace(/[^\p{L}\p{N}_-]+/gu, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48);
    const ext = exportedResult.format === 'webm' ? 'webm' : 'mp4';
    const filename = `${safeTitle || 'reelsuno-reel'}-${project.resolution}.${ext}`;

    const a = document.createElement('a');
    a.href = exportedVideoUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="space-y-6 min-w-0">
      <div>
        <h2 className="text-lg sm:text-xl font-semibold text-white">
          08. Render & Download Final MP4 · वीडियो रेंडर और डाउनलोड करें
        </h2>
        {showHindiTips && (
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            क्वालिटी (720p या 1080p) चुनें और &ldquo;Render Video as MP4&rdquo; दबाएँ। आपकी तस्वीरें, शायरी सबटाइटल, आवाज़ और बैकग्राउंड संगीत एक असली 9:16 MP4 फाइल में सेव होंगे।
          </p>
        )}
      </div>

      <div className="p-4 sm:p-5 rounded-xl bg-[#161024] border border-violet-300/12 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(['720p', '1080p'] as VideoResolution[]).map((res) => {
            const active = project.resolution === res;
            return (
              <button
                key={res}
                type="button"
                disabled={isRendering}
                onClick={() => onChange((prev) => ({ ...prev, resolution: res }))}
                className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer disabled:opacity-50 ${
                  active
                    ? 'bg-violet-600/20 border-pink-500 text-white'
                    : 'bg-[#110c1c] border-violet-300/12 text-zinc-300 hover:border-violet-300/30'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-sm font-semibold font-mono-num">
                  <span>{res} Vertical MP4</span>
                  <span className="text-xs text-zinc-400 shrink-0">
                    {res === '1080p' ? '1080 × 1920' : '720 × 1280'}
                  </span>
                </div>
                <p className="text-xs text-zinc-400 mt-1">
                  {res === '720p'
                    ? 'Faster export & compact size for mobile sharing'
                    : 'Full HD 1080p crisp export'}
                </p>
              </button>
            );
          })}
        </div>

        <div className="pt-3 border-t border-violet-300/10 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div>
            <div className="text-zinc-500">Format & Duration</div>
            <div className="text-zinc-100 font-medium font-mono-num mt-0.5">
              MP4 (9:16) · {project.duration}s
            </div>
          </div>
          <div>
            <div className="text-zinc-500">Visual Slides</div>
            <div className="text-zinc-100 font-medium font-mono-num mt-0.5">
              {project.slides.length > 0
                ? `${project.slides.length} images`
                : 'Gradient backdrop'}
            </div>
          </div>
          <div>
            <div className="text-zinc-500">Hindi Subtitles</div>
            <div className="text-zinc-100 font-medium font-mono-num mt-0.5">
              {project.subtitles.length} timed lines
            </div>
          </div>
          <div>
            <div className="text-zinc-500">Audio Mix</div>
            <div className="text-zinc-100 font-medium mt-0.5 truncate">
              {project.voiceover.source !== 'none' ? 'Voice + ' : ''}
              {project.music.source !== 'none' ? 'Music' : 'Silent'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          {!isRendering ? (
            <button
              type="button"
              onClick={handleStartRenderMp4}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-3 rounded-xl bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Film className="w-4 h-4" />
              <span>
                {exportedResult
                  ? `Re-render MP4 (${project.resolution})`
                  : `Render Video as MP4 (${project.resolution})`}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleCancelRender}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <XCircle className="w-4 h-4" />
              <span>Cancel Render</span>
            </button>
          )}
        </div>
      </div>

      {isRendering && progress && (
        <div className="p-4 sm:p-5 rounded-xl bg-[#150f23] border border-violet-400/30 space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-2 text-violet-200 font-medium min-w-0">
              <Loader2 className="w-4 h-4 animate-spin text-pink-400 shrink-0" />
              <span className="truncate">{progress.detail}</span>
            </span>
            <span className="font-mono-num font-semibold text-white shrink-0">
              {progress.percent}%
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-[#0b0813] overflow-hidden">
            <div
              style={{ width: `${progress.percent}%` }}
              className="h-full bg-gradient-to-r from-violet-500 to-pink-500 transition-all duration-150"
            />
          </div>
          <p className="text-[11px] text-zinc-400">
            Keep this tab open while encoding frames and audio into your MP4 container.
          </p>
        </div>
      )}

      {renderError && (
        <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-500/35 flex items-start gap-3 text-xs text-rose-200">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-semibold text-rose-100">MP4 Rendering Failed</div>
            <p>{renderError}</p>
            <p className="text-rose-300/80">
              Tip: Try switching resolution to 720p or enabling Low-End Device Optimization in Settings if device memory is low.
            </p>
          </div>
        </div>
      )}

      {exportedResult && exportedVideoUrl && !isRendering && (
        <div className="p-4 sm:p-5 rounded-xl bg-[#150f23] border border-emerald-500/35 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-emerald-300 text-sm font-semibold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                {exportedResult.format === 'webm'
                  ? 'WebM Reel Ready · आपका वीडियो तैयार है!'
                  : 'MP4 Ready for Download · आपका MP4 तैयार है!'}
              </span>
            </div>

            <div className="text-xs text-zinc-300 font-mono-num">
              <span>{exportedResult.width}×{exportedResult.height}</span>
              <span className="mx-1.5 text-zinc-500">·</span>
              <span>{verifiedDurationSec.toFixed(1)}s</span>
              <span className="mx-1.5 text-zinc-500">·</span>
              <span>{formatBytes(exportedResult.fileSizeBytes)}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-center">
            <div className="mx-auto w-full max-w-[230px] aspect-[9/16] rounded-xl overflow-hidden bg-black border border-violet-300/20">
              <video
                src={exportedVideoUrl}
                controls
                playsInline
                onLoadedMetadata={(e) => {
                  const dur = e.currentTarget.duration;
                  if (Number.isFinite(dur) && dur > 0) {
                    setVerifiedDurationSec(dur);
                  }
                }}
                className="w-full h-full object-contain"
              />
            </div>

            <div className="space-y-3">
              <div className="space-y-1 text-xs text-zinc-300">
                <p>
                  <span className="text-zinc-500">Project Title:</span>{' '}
                  <span className="text-white font-medium">{project.title}</span>
                </p>
                <p>
                  <span className="text-zinc-500">Actual Duration:</span>{' '}
                  <span className="font-mono-num text-white">
                    {verifiedDurationSec.toFixed(2)} seconds
                  </span>
                </p>
                <p>
                  <span className="text-zinc-500">Actual File Size:</span>{' '}
                  <span className="font-mono-num text-white">
                    {formatBytes(exportedResult.fileSizeBytes)}
                  </span>
                </p>
                <p>
                  <span className="text-zinc-500">Container:</span>{' '}
                  <span className="text-white">
                    {exportedResult.encoderUsed === 'webcodecs-h264-aac'
                      ? 'ISO MP4 (H.264 + AAC via WebCodecs)'
                      : exportedResult.encoderUsed === 'ffmpeg-wasm-mp4'
                        ? 'ISO MP4 (FFmpeg WASM)'
                        : 'WebM (Browser MediaRecorder Fallback)'}
                  </span>
                </p>
              </div>

              <button
                type="button"
                onClick={handleTriggerDownload}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>
                  Download {exportedResult.format === 'webm' ? 'WebM' : 'MP4'} ({formatBytes(exportedResult.fileSizeBytes)})
                </span>
              </button>

              {project.caption && (
                <div className="p-3 rounded-lg bg-[#0d0915] border border-violet-300/10 text-xs text-zinc-300 space-y-1 break-words">
                  <div className="text-[11px] text-zinc-500">Ready Caption & Hashtags:</div>
                  <p>{project.caption}</p>
                  <p className="text-violet-300">{project.hashtags.join(' ')}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-start pt-3 border-t border-violet-300/10">
        <button
          type="button"
          disabled={isRendering}
          onClick={onPrevStep}
          className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-lg border border-violet-300/20 text-zinc-300 hover:text-white disabled:opacity-40 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Timeline Editor</span>
        </button>
      </div>
    </div>
  );
};
