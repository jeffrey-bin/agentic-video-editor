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
  const jobStatusClass = (status: ExportJob['status']) =>
    `my-2 inline-flex w-fit rounded-full bg-[#17232c] px-2 py-1 text-xs ${status === 'succeeded' ? 'text-[#83e6b8]' : ''} ${
      status === 'failed' ? 'text-[#ffb4ab]' : ''
    }`;

  return (
    <section className="h-full min-h-0 overflow-auto p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="m-0 text-[15px]">Export</h2>
          <p className="mt-[3px] mb-0 text-xs leading-[1.35] text-[#899dac]">One video track plus caption burn-in via FFmpeg.</p>
        </div>
        <FileDown size={18} />
      </div>

      <label className="mt-3 grid gap-1.5 text-xs text-[#a8b8c5]">
        Output path
        <input value={outputPath} onChange={(event) => setOutputPath(event.target.value)} placeholder="Default: Videos/project-name.mp4" />
      </label>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          className="border-[#3f7f72] bg-[#1b5f58] text-white"
          onClick={() => void start(false)}
          disabled={starting || project.assets.length === 0}
        >
          {starting ? <Loader2 className="animate-spin" size={15} /> : <Play size={15} />}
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

      {error && <p className="rounded-[7px] border border-[#ffb84d3d] bg-[#ffb84d14] p-2 text-xs leading-[1.4] text-[#ffd18a]">{error}</p>}

      {job && (
        <div className="mt-3 rounded-lg border border-[#26343f] bg-[#0f171e] p-3">
          <strong className="block">Job {job.id.slice(0, 8)}</strong>
          <span className={jobStatusClass(job.status)}>{job.status}</span>
          {job.outputPath && <code className="block text-[11px] text-[#a7d7ff] [overflow-wrap:anywhere]">{job.outputPath}</code>}
          {job.command && <pre className="m-0 max-h-40 overflow-auto text-[11px] whitespace-pre-wrap text-[#a7d7ff]">{job.command}</pre>}
          <div className="mt-2.5 grid max-h-[180px] gap-[5px] overflow-auto rounded-[7px] bg-[#081016] p-[9px] text-[11px] leading-[1.35] text-[#9dafbc]">
            {job.logs.map((line, index) => (
              <span key={`${job.id}-${index}`}>{line}</span>
            ))}
          </div>
          {job.error && (
            <p className="rounded-[7px] border border-[#ffb84d3d] bg-[#ffb84d14] p-2 text-xs leading-[1.4] text-[#ffd18a]">{job.error}</p>
          )}
        </div>
      )}
    </section>
  );
};
