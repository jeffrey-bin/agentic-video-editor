import { useCallback, useEffect, useState } from 'react';
import { Download, HeartPulse, RefreshCw } from 'lucide-react';
import type { ErrorRecord, HealthStatus, LogEntry, Project } from '../project/types';

type Props = {
  project: Project;
  rendererLogs: LogEntry[];
  rendererErrors: ErrorRecord[];
};

export const LogsPanel = ({ project, rendererLogs, rendererErrors }: Props) => {
  const [mainLogs, setMainLogs] = useState<LogEntry[]>([]);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [bundlePath, setBundlePath] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!window.videoWorkbench) return;
    const [logs, nextHealth] = await Promise.all([window.videoWorkbench.readLogs(), window.videoWorkbench.getHealth()]);
    setMainLogs(logs);
    setHealth(nextHealth);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void refresh(), 0);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  const exportBundle = async () => {
    if (!window.videoWorkbench) return;
    const result = await window.videoWorkbench.exportDebugBundle(project);
    setBundlePath(result.path);
    await refresh();
  };

  const logs = [...mainLogs, ...rendererLogs].sort((a, b) => a.timestamp.localeCompare(b.timestamp)).slice(-80);

  return (
    <section className="h-full min-h-0 overflow-auto p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="m-0 text-[15px]">Diagnostics</h2>
          <p className="mt-[3px] mb-0 text-xs leading-[1.35] text-[#899dac]">Health, logs, errors, and debug bundle export.</p>
        </div>
        <HeartPulse size={18} />
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button onClick={() => void refresh()}>
          <RefreshCw size={15} />
          Refresh
        </button>
        <button className="border-[#3f7f72] bg-[#1b5f58] text-white" onClick={() => void exportBundle()}>
          <Download size={15} />
          Debug bundle
        </button>
      </div>

      {health && (
        <div className="my-3 grid grid-cols-2 gap-2">
          <span className="m-0 rounded-[7px] bg-[#101a21] p-2 text-xs text-[#b0c1cd]">FFmpeg: {health.ffmpeg}</span>
          <span className="m-0 rounded-[7px] bg-[#101a21] p-2 text-xs text-[#b0c1cd]">ffprobe: {health.ffprobe}</span>
          <span className="m-0 rounded-[7px] bg-[#101a21] p-2 text-xs text-[#b0c1cd]">Mediabunny: {health.mediabunny}</span>
          <span className="m-0 rounded-[7px] bg-[#101a21] p-2 text-xs text-[#b0c1cd]">Provider: {health.providerMode}</span>
        </div>
      )}

      {bundlePath && (
        <code className="text-[11px] text-[#a7d7ff] [overflow-wrap:anywhere]" data-testid="debug-bundle-path">
          {bundlePath}
        </code>
      )}

      {rendererErrors.length > 0 && (
        <div className="error-list">
          {rendererErrors.map((error) => (
            <p className="m-0 rounded-[7px] bg-[#101a21] p-2 text-xs text-[#b0c1cd]" key={error.id}>
              <strong>{error.category}</strong> {error.message}
            </p>
          ))}
        </div>
      )}

      <div className="mt-2.5 grid max-h-[420px] gap-[5px] overflow-auto rounded-[7px] bg-[#081016] p-[9px] text-[11px] leading-[1.35] text-[#9dafbc]">
        {logs.map((log) => (
          <span key={log.id}>
            [{log.level}] {log.event}: {log.message}
          </span>
        ))}
      </div>
    </section>
  );
};
