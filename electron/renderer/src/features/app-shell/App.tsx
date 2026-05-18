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
  const rightTabClass = (panel: 'agent' | 'export' | 'logs') =>
    `min-h-[31px] px-2 text-xs ${activeRightPanel === panel ? 'border-[#43746e] bg-[#1c3137]' : ''}`;

  return (
    <div className="grid h-full grid-rows-[64px_1fr_34px] bg-[#090d10]">
      <header className="flex items-center justify-between border-b border-[#1f2a33] bg-[#0c1217] px-[18px]">
        <div className="flex items-center gap-[9px]">
          <Film size={24} />
          <div>
            <strong className="block text-[15px]">Agentic Video Workbench</strong>
            <span className="mt-0.5 block text-xs text-[#8ba0ae]">Structured AI edits, timeline preview, FFmpeg export</span>
          </div>
        </div>
        <div className="flex items-center gap-[9px] text-xs text-[#a8b8c4]">
          <span className="rounded-full border border-[#25313b] px-[9px] py-1.5" data-testid="asset-count">
            {project.assets.length} assets
          </span>
          <span className="rounded-full border border-[#25313b] px-[9px] py-1.5" data-testid="clip-count">
            {project.timeline.tracks.flatMap((track) => track.clips).length} clips
          </span>
          <span className="rounded-full border border-[#25313b] px-[9px] py-1.5" data-testid="timeline-duration">
            {project.timeline.duration.toFixed(1)}s timeline
          </span>
        </div>
      </header>

      <main className="grid min-h-0 grid-cols-[260px_minmax(500px,1fr)_320px]">
        <aside className="min-h-0 overflow-hidden border-r border-[#1f2a33] bg-[#0b1116]">
          <MediaLibraryPanel
            assetViews={assetViews}
            importing={importing}
            onImportFile={importFile}
            onAddAssetToTimeline={timeline.addAssetToTimeline}
          />
        </aside>

        <section className="grid min-h-0 min-w-0 grid-rows-[minmax(330px,1fr)_330px]">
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

        <aside className="grid min-h-0 grid-rows-[44px_1fr] overflow-hidden border-l border-[#1f2a33] bg-[#0b1116]">
          <nav className="grid grid-cols-3 gap-1.5 border-b border-[#1f2a33] p-1.5" aria-label="Right panel">
            <button className={rightTabClass('agent')} onClick={() => setActiveRightPanel('agent')} title="AI edit planner">
              <Sparkles size={16} />
              Agent
            </button>
            <button className={rightTabClass('export')} onClick={() => setActiveRightPanel('export')} title="Export">
              <Scissors size={16} />
              Export
            </button>
            <button className={rightTabClass('logs')} onClick={() => setActiveRightPanel('logs')} title="Logs and health">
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

      <footer className="flex items-center justify-between border-t border-[#1f2a33] bg-[#0c1217] px-[18px] text-xs text-[#91a3b1]">
        <span className="flex items-center gap-[9px]">
          <FolderOpen size={14} /> Project store: session by default
        </span>
        <span className="flex items-center gap-[9px]">
          <Bug size={14} /> Selected: {timeline.selectedClip?.id ?? 'none'}
        </span>
        <button className="min-h-[26px] px-2 text-xs" onClick={() => setActiveRightPanel(activeRightPanel === 'logs' ? 'agent' : 'logs')}>
          <PanelRight size={14} />
          Toggle diagnostics
        </button>
        <button className="min-h-[26px] px-2 text-xs" data-testid="save-project-snapshot" onClick={saveProjectSnapshot}>
          Save snapshot
        </button>
        <button className="min-h-[26px] px-2 text-xs" data-testid="clear-saved-project" onClick={clearSavedProject}>
          Clear saved
        </button>
      </footer>
    </div>
  );
};
