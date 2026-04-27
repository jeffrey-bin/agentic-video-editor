import { useState } from 'react';
import { Activity, Bug, Film, FolderOpen, PanelRight, Scissors, Sparkles } from 'lucide-react';
import { AgentPanel } from '../agent-panel/AgentPanel';
import { ExportPanel } from '../export-panel/ExportPanel';
import { LogsPanel } from '../logs-panel/LogsPanel';
import { MediaLibraryPanel } from '../media-library/MediaLibraryPanel';
import { PreviewPanel } from '../preview/PreviewPanel';
import { TimelinePanel } from '../timeline/TimelinePanel';
import { useMediaImport } from './hooks/useMediaImport';
import { useProjectSession } from './hooks/useProjectSession';
import { useTimelineController } from './hooks/useTimelineController';
import { rendererErrorStore } from '@shared/observability/error-store';
import { rendererLogger } from '@shared/observability/logger';

export const App = () => {
  const { clearSavedProject, commitProject, project, saveProjectSnapshot } = useProjectSession();
  const { assetViews, frameService, importing, importFile } = useMediaImport({ project, commitProject });
  const timeline = useTimelineController({ project, commitProject });
  const [activeRightPanel, setActiveRightPanel] = useState<'agent' | 'export' | 'logs'>('agent');

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-block">
          <Film size={24} />
          <div>
            <strong>Agentic Video Workbench</strong>
            <span>Structured AI edits, timeline preview, FFmpeg export</span>
          </div>
        </div>
        <div className="status-strip">
          <span data-testid="asset-count">{project.assets.length} assets</span>
          <span data-testid="clip-count">{project.timeline.tracks.flatMap((track) => track.clips).length} clips</span>
          <span data-testid="timeline-duration">{project.timeline.duration.toFixed(1)}s timeline</span>
        </div>
      </header>

      <main className="workspace-grid">
        <aside className="left-rail">
          <MediaLibraryPanel
            assetViews={assetViews}
            importing={importing}
            onImportFile={importFile}
            onAddAssetToTimeline={timeline.addAssetToTimeline}
          />
        </aside>

        <section className="center-stage">
          <PreviewPanel
            project={project}
            playheadTime={timeline.playheadTime}
            setPlayheadTime={timeline.setPlayheadTime}
            frameService={frameService}
          />
          <TimelinePanel
            project={project}
            assetViews={assetViews}
            zoom={timeline.zoom}
            setZoom={timeline.setZoom}
            playheadTime={timeline.playheadTime}
            setPlayheadTime={timeline.setPlayheadTime}
            selectedClipId={timeline.selectedClipId}
            setSelectedClipId={timeline.setSelectedClipId}
            onTimelineChange={timeline.changeTimeline}
          />
        </section>

        <aside className="right-rail">
          <nav className="panel-tabs" aria-label="Right panel">
            <button
              className={activeRightPanel === 'agent' ? 'active' : ''}
              onClick={() => setActiveRightPanel('agent')}
              title="AI edit planner"
            >
              <Sparkles size={16} />
              Agent
            </button>
            <button className={activeRightPanel === 'export' ? 'active' : ''} onClick={() => setActiveRightPanel('export')} title="Export">
              <Scissors size={16} />
              Export
            </button>
            <button
              className={activeRightPanel === 'logs' ? 'active' : ''}
              onClick={() => setActiveRightPanel('logs')}
              title="Logs and health"
            >
              <Activity size={16} />
              Logs
            </button>
          </nav>

          {activeRightPanel === 'agent' && (
            <AgentPanel
              project={project}
              selectedClipId={timeline.selectedClipId}
              playheadTime={timeline.playheadTime}
              onApproveTimeline={timeline.approveTimeline}
            />
          )}
          {activeRightPanel === 'export' && <ExportPanel project={project} />}
          {activeRightPanel === 'logs' && (
            <LogsPanel project={project} rendererLogs={rendererLogger.read()} rendererErrors={rendererErrorStore.read()} />
          )}
        </aside>
      </main>

      <footer className="bottombar">
        <span>
          <FolderOpen size={14} /> Project store: session by default
        </span>
        <span>
          <Bug size={14} /> Selected: {timeline.selectedClip?.id ?? 'none'}
        </span>
        <button className="quiet-button" onClick={() => setActiveRightPanel(activeRightPanel === 'logs' ? 'agent' : 'logs')}>
          <PanelRight size={14} />
          Toggle diagnostics
        </button>
        <button className="quiet-button" data-testid="save-project-snapshot" onClick={saveProjectSnapshot}>
          Save snapshot
        </button>
        <button className="quiet-button" data-testid="clear-saved-project" onClick={clearSavedProject}>
          Clear saved
        </button>
      </footer>
    </div>
  );
};
