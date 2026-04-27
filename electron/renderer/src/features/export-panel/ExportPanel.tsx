import { useEffect, useState } from 'react';
import { FileDown, Loader2, Play, RefreshCw, X } from 'lucide-react';
import type { ExportJob, Project } from '../project/types';

type Props = {
  project: Project;
};

export const ExportPanel = ({ project }: Props) => {
  const [outputPath, setOutputPath] = useState('');
  const [job, setJob] = useState<ExportJob | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = async (dryRun = false) => {
    if (!window.videoWorkbench) {
      setError('Electron bridge unavailable. Export requires the desktop shell.');
      return;
    }
    setStarting(true);
    setError(null);
    try {
      const result = await window.videoWorkbench.startExport(project, { outputPath: outputPath || undefined, dryRun });
      const exportJob = await window.videoWorkbench.getExportJob(result.jobId);
      setJob(exportJob);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setStarting(false);
    }
  };

  useEffect(() => {
    if (!job || !window.videoWorkbench || ['succeeded', 'failed', 'cancelled'].includes(job.status)) return;
    const timer = window.setInterval(async () => {
      const next = await window.videoWorkbench?.getExportJob(job.id);
      if (next) setJob(next);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [job]);

  const cancel = async () => {
    if (!job || !window.videoWorkbench) return;
    await window.videoWorkbench.cancelExport(job.id);
    setJob(await window.videoWorkbench.getExportJob(job.id));
  };

  return (
    <section className="panel export-panel">
      <div className="panel-heading">
        <div>
          <h2>Export</h2>
          <p>One video track plus caption burn-in via FFmpeg.</p>
        </div>
        <FileDown size={18} />
      </div>

      <label className="field-label">
        Output path
        <input value={outputPath} onChange={(event) => setOutputPath(event.target.value)} placeholder="Default: Videos/project-name.mp4" />
      </label>

      <div className="approval-row">
        <button className="primary" onClick={() => void start(false)} disabled={starting || project.assets.length === 0}>
          {starting ? <Loader2 className="spin" size={15} /> : <Play size={15} />}
          Start export
        </button>
        <button onClick={() => void start(true)} disabled={starting || project.assets.length === 0}>
          <RefreshCw size={15} />
          Dry run
        </button>
        <button onClick={() => void cancel()} disabled={!job || job.status !== 'running'}>
          <X size={15} />
          Cancel
        </button>
      </div>

      {error && <p className="warning-copy">{error}</p>}

      {job && (
        <div className="job-card">
          <strong>Job {job.id.slice(0, 8)}</strong>
          <span className={`job-status ${job.status}`}>{job.status}</span>
          {job.outputPath && <code>{job.outputPath}</code>}
          {job.command && <pre>{job.command}</pre>}
          <div className="log-stream">
            {job.logs.map((line, index) => (
              <span key={`${job.id}-${index}`}>{line}</span>
            ))}
          </div>
          {job.error && <p className="warning-copy">{job.error}</p>}
        </div>
      )}
    </section>
  );
};
