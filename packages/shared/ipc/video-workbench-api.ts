import type {
  ExportJob,
  ExportOptions,
  FfprobeResult,
  HealthStatus,
  LogEntry,
  MediaFileBytes,
  Project,
  ProxyOptions,
  SelectedFile
} from '../project/types';

export type VideoWorkbenchApi = {
  selectMediaFile(): Promise<SelectedFile | null>;
  getPathForFile(file: File): string;
  readMediaFile(path: string): Promise<MediaFileBytes>;
  probeWithFfprobe(path: string): Promise<FfprobeResult>;
  generateProxy(path: string, options: ProxyOptions): Promise<{ proxyPath: string }>;
  startExport(project: Project, options: ExportOptions): Promise<{ jobId: string }>;
  getExportJob(jobId: string): Promise<ExportJob>;
  cancelExport(jobId: string): Promise<void>;
  readLogs(): Promise<LogEntry[]>;
  exportDebugBundle(project: Project): Promise<{ path: string }>;
  getHealth(): Promise<HealthStatus>;
};
