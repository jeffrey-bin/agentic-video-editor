import type { DebugBundle, ErrorRecord, ExportJob, LogEntry, Project } from '../project/types';

export const createDebugBundle = (input: {
  project: Project;
  logs: LogEntry[];
  errors: ErrorRecord[];
  exportJobs: ExportJob[];
  environment: Record<string, unknown>;
}): DebugBundle => ({
  project: input.project,
  assets: input.project.assets,
  timeline: input.project.timeline,
  logs: input.logs,
  errors: input.errors,
  exportJobs: input.exportJobs,
  environment: input.environment
});
