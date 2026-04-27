import type { ExportJob } from '../project/types';

export class ExportJobStore {
  private readonly jobs = new Map<string, ExportJob>();

  create(projectId: string, outputPath?: string): ExportJob {
    const job: ExportJob = {
      id: crypto.randomUUID(),
      projectId,
      status: 'queued',
      outputPath,
      logs: []
    };
    this.jobs.set(job.id, job);
    return job;
  }

  update(jobId: string, patch: Partial<ExportJob>): ExportJob {
    const current = this.get(jobId);
    const next = { ...current, ...patch, logs: patch.logs ?? current.logs };
    this.jobs.set(jobId, next);
    return next;
  }

  appendLog(jobId: string, line: string): ExportJob {
    const current = this.get(jobId);
    return this.update(jobId, { logs: [...current.logs, line] });
  }

  get(jobId: string): ExportJob {
    const job = this.jobs.get(jobId);
    if (!job) throw new Error(`Export job not found: ${jobId}`);
    return job;
  }

  list(): ExportJob[] {
    return [...this.jobs.values()];
  }
}
