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
    <section className="panel logs-panel">
      <div className="panel-heading">
        <div>
          <h2>Diagnostics</h2>
          <p>Health, logs, errors, and debug bundle export.</p>
        </div>
        <HeartPulse size={18} />
      </div>

      <div className="approval-row">
        <button onClick={() => void refresh()}>
          <RefreshCw size={15} />
          Refresh
        </button>
        <button className="primary" onClick={() => void exportBundle()}>
          <Download size={15} />
          Debug bundle
        </button>
      </div>

      {health && (
        <div className="health-grid">
          <span>FFmpeg: {health.ffmpeg}</span>
          <span>ffprobe: {health.ffprobe}</span>
          <span>Mediabunny: {health.mediabunny}</span>
          <span>Provider: {health.providerMode}</span>
        </div>
      )}

      {bundlePath && <code className="bundle-path">{bundlePath}</code>}

      {rendererErrors.length > 0 && (
        <div className="error-list">
          {rendererErrors.map((error) => (
            <p key={error.id}>
              <strong>{error.category}</strong> {error.message}
            </p>
          ))}
        </div>
      )}

      <div className="log-stream tall">
        {logs.map((log) => (
          <span key={log.id}>
            [{log.level}] {log.event}: {log.message}
          </span>
        ))}
      </div>
    </section>
  );
};
