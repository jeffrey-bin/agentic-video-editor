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
    <section className="panel media-panel">
      <div className="panel-heading">
        <div>
          <h2>Media</h2>
          <p>Import, inspect, and cache source video.</p>
        </div>
        <button className="icon-button primary" onClick={() => inputRef.current?.click()} disabled={importing} title="Import video">
          {importing ? <Loader2 className="spin" size={17} /> : <ImagePlus size={17} />}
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

      <div className="media-list">
        {assetViews.length === 0 ? (
          <div className="empty-state">
            <FileVideo size={28} />
            <strong>No media yet</strong>
            <span>Import a small MP4/MOV/WebM clip to start the demo path.</span>
          </div>
        ) : (
          assetViews.map((view) => (
            <article className="media-item" key={view.asset.id} data-testid="media-item">
              <div className="thumb">{view.thumbnail ? <img src={view.thumbnail} alt="" /> : <FileVideo size={28} />}</div>
              <div className="media-copy">
                <strong>{view.asset.name}</strong>
                <span>
                  {view.asset.duration ? `${view.asset.duration.toFixed(2)}s` : 'diagnostics only'}
                  {view.asset.width && view.asset.height ? ` · ${view.asset.width}x${view.asset.height}` : ''}
                </span>
                <span>
                  {view.asset.codec ?? 'codec unknown'}
                  {view.asset.fps ? ` · ${view.asset.fps.toFixed(2)} fps` : ''}
                </span>
              </div>
              <button
                className="icon-button media-add-button"
                data-testid="add-asset-to-timeline"
                onClick={() => onAddAssetToTimeline(view.asset.id)}
                title="Add asset to timeline"
              >
                <Plus size={14} />
              </button>
              {view.warnings.length > 0 && (
                <div className="media-warning" title={view.warnings.join('\n')}>
                  <AlertTriangle size={14} />
                </div>
              )}
              {view.diagnostics && (
                <details className="diagnostic-details">
                  <summary>
                    <Info size={14} /> ffprobe
                  </summary>
                  <pre>{JSON.stringify(view.diagnostics, null, 2)}</pre>
                </details>
              )}
            </article>
          ))
        )}
      </div>
    </section>
  );
};
