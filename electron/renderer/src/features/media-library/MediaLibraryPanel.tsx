import { useRef } from 'react';
import { AlertTriangle, FileVideo, ImagePlus, Info, Loader2, Plus } from 'lucide-react';
import type { AssetView } from '../media/asset-view';

type Props = {
  assetViews: AssetView[];
  importing: boolean;
  onImportFile: (file: File, originalPath: string) => Promise<void>;
  onAddAssetToTimeline: (assetId: string) => void;
};

export const MediaLibraryPanel = ({ assetViews, importing, onImportFile, onAddAssetToTimeline }: Props) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    const path = window.videoWorkbench?.getPathForFile(file) || file.name;
    await onImportFile(file, path);
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <section className="h-full min-h-0 overflow-auto p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="m-0 text-[15px]">Media</h2>
          <p className="mt-[3px] mb-0 text-xs leading-[1.35] text-[#899dac]">Import, inspect, and cache source video.</p>
        </div>
        <button
          className="h-[34px] w-[34px] flex-none border-[#3f7f72] bg-[#1b5f58] p-0 text-white"
          onClick={() => inputRef.current?.click()}
          disabled={importing}
          title="Import video"
        >
          {importing ? <Loader2 className="animate-spin" size={17} /> : <ImagePlus size={17} />}
        </button>
        <input
          ref={inputRef}
          data-testid="media-file-input"
          type="file"
          accept="video/*"
          hidden
          onChange={(event) => void handleFiles(event.target.files)}
        />
      </div>

      <div className="mt-3.5 grid gap-2.5">
        {assetViews.length === 0 ? (
          <div className="grid min-h-[154px] content-center place-items-center gap-2 rounded-lg border border-dashed border-[#2b3a45] p-[18px] text-center text-[#91a6b5]">
            <FileVideo size={28} />
            <strong className="text-[#d8e5ef]">No media yet</strong>
            <span className="text-xs leading-[1.45]">Import a small MP4/MOV/WebM clip to start the demo path.</span>
          </div>
        ) : (
          assetViews.map((view) => (
            <article
              className="relative grid grid-cols-[86px_1fr_34px] items-center gap-2.5 rounded-lg border border-[#23313c] bg-[#0f171e] p-[9px]"
              key={view.asset.id}
              data-testid="media-item"
            >
              <div className="grid h-[54px] place-items-center overflow-hidden rounded-md bg-[#17212a] text-[#7c909f]">
                {view.thumbnail ? <img className="h-full w-full object-cover" src={view.thumbnail} alt="" /> : <FileVideo size={28} />}
              </div>
              <div className="min-w-0">
                <strong className="block overflow-hidden text-[13px] text-ellipsis whitespace-nowrap">{view.asset.name}</strong>
                <span className="mt-[3px] block overflow-hidden text-[11px] text-ellipsis whitespace-nowrap text-[#93a5b2]">
                  {view.asset.duration ? `${view.asset.duration.toFixed(2)}s` : 'diagnostics only'}
                  {view.asset.width && view.asset.height ? ` · ${view.asset.width}x${view.asset.height}` : ''}
                </span>
                <span className="mt-[3px] block overflow-hidden text-[11px] text-ellipsis whitespace-nowrap text-[#93a5b2]">
                  {view.asset.codec ?? 'codec unknown'}
                  {view.asset.fps ? ` · ${view.asset.fps.toFixed(2)} fps` : ''}
                </span>
              </div>
              <button
                className="h-[34px] w-[34px] flex-none justify-self-end p-0"
                data-testid="add-asset-to-timeline"
                onClick={() => onAddAssetToTimeline(view.asset.id)}
                title="Add asset to timeline"
              >
                <Plus size={14} />
              </button>
              {view.warnings.length > 0 && (
                <div className="text-[#ffce73]" title={view.warnings.join('\n')}>
                  <AlertTriangle size={14} />
                </div>
              )}
              {view.diagnostics && (
                <details className="col-span-full text-xs text-[#a5b6c3]">
                  <summary className="cursor-pointer">
                    <Info size={14} /> ffprobe
                  </summary>
                  <pre className="max-h-[180px] overflow-auto rounded-md bg-[#081016] p-2">{JSON.stringify(view.diagnostics, null, 2)}</pre>
                </details>
              )}
            </article>
          ))
        )}
      </div>
    </section>
  );
};
