import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { app } from 'electron';
import { buildExportCommand } from '@shared/export/ffmpeg-filtergraph';
import { ExportJobStore } from '@shared/export/export-job';
import type { ExportJob, ExportOptions, FfprobeResult, Project, ProxyOptions } from '@shared/project/types';
import type { MainLogger } from './logs';

const require = createRequire(import.meta.url);
const ffmpegStatic = require('ffmpeg-static-electron') as { path?: string };
const ffprobeStatic = require('ffprobe-static-electron') as { path?: string };

export type MediaProcessingProviderKind = 'bundled' | 'development-override' | 'sidecar';

export type MediaProcessingProvider = {
  kind: MediaProcessingProviderKind;
  ffmpegPath(): string;
  ffprobePath(): string;
};

const asarUnpackedPath = (path: string): string => path.replace('app.asar', 'app.asar.unpacked');

const requireBundledPath = (label: 'ffmpeg' | 'ffprobe', path?: string): string => {
  if (!path) throw new Error(`Bundled ${label} binary was not resolved.`);
  return asarUnpackedPath(path);
};

export class BundledFfmpegProvider implements MediaProcessingProvider {
  readonly kind = 'bundled';

  constructor(
    private readonly bundledFfmpegPath = ffmpegStatic.path,
    private readonly bundledFfprobePath = ffprobeStatic.path
  ) {}

  ffmpegPath(): string {
    return requireBundledPath('ffmpeg', this.bundledFfmpegPath);
  }

  ffprobePath(): string {
    return requireBundledPath('ffprobe', this.bundledFfprobePath);
  }
}

export class DevelopmentOverrideFfmpegProvider implements MediaProcessingProvider {
  readonly kind = 'development-override';

  constructor(
    private readonly bundled: BundledFfmpegProvider,
    private readonly overrideFfmpegPath?: string,
    private readonly overrideFfprobePath?: string
  ) {}

  ffmpegPath(): string {
    return this.overrideFfmpegPath ?? this.bundled.ffmpegPath();
  }

  ffprobePath(): string {
    return this.overrideFfprobePath ?? this.bundled.ffprobePath();
  }
}

export class SidecarFfmpegProvider implements MediaProcessingProvider {
  readonly kind = 'sidecar';

  constructor(private readonly localFallback: MediaProcessingProvider) {}

  ffmpegPath(): string {
    return this.localFallback.ffmpegPath();
  }

  ffprobePath(): string {
    return this.localFallback.ffprobePath();
  }
}

const createMediaProcessingProvider = (): MediaProcessingProvider => {
  const bundled = new BundledFfmpegProvider();
  if (process.env.FFMPEG_SIDECAR_URL) return new SidecarFfmpegProvider(bundled);
  if (process.env.FFMPEG_PATH || process.env.FFPROBE_PATH) {
    return new DevelopmentOverrideFfmpegProvider(bundled, process.env.FFMPEG_PATH, process.env.FFPROBE_PATH);
  }
  return bundled;
};

const mediaProcessingProvider = createMediaProcessingProvider();

export const getMediaProcessingProvider = (): MediaProcessingProvider => mediaProcessingProvider;

const ffmpegPath = () => mediaProcessingProvider.ffmpegPath();
const ffprobePath = () => mediaProcessingProvider.ffprobePath();

const runBuffered = (command: string, args: string[]): Promise<{ code: number | null; stdout: string; stderr: string }> =>
  new Promise((resolve, reject) => {
    const child = spawn(command, args);
    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (chunk) => {
      stdout += String(chunk);
    });
    child.stderr.on('data', (chunk) => {
      stderr += String(chunk);
    });
    child.on('error', reject);
    child.on('close', (code) => resolve({ code, stdout, stderr }));
  });

export const checkExecutable = async (command: string): Promise<boolean> => {
  try {
    const result = await runBuffered(command, ['-version']);
    return result.code === 0;
  } catch {
    return false;
  }
};

export const probeWithFfprobe = async (path: string): Promise<FfprobeResult> => {
  try {
    const result = await runBuffered(ffprobePath(), ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', path]);
    if (result.code !== 0) {
      return { path, ok: false, streams: [], error: result.stderr || `ffprobe exited with ${result.code}` };
    }

    const raw = JSON.parse(result.stdout) as FfprobeResult;
    return {
      path,
      ok: true,
      streams: raw.streams ?? [],
      format: raw.format,
      raw
    };
  } catch (error) {
    return { path, ok: false, streams: [], error: error instanceof Error ? error.message : String(error) };
  }
};

export const generateProxy = async (path: string, options: ProxyOptions, logger: MainLogger): Promise<{ proxyPath: string }> => {
  const proxyDir = join(app.getPath('userData'), 'proxies');
  await mkdir(proxyDir, { recursive: true });
  const proxyPath = join(proxyDir, `${basename(path).replace(/\.[^.]+$/, '')}-proxy-${Date.now()}.mp4`);
  const width = options.width ?? 1280;
  const bitrate = options.videoBitrate ?? '2500k';
  const args = [
    '-y',
    '-i',
    path,
    '-vf',
    `scale=${width}:-2`,
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-b:v',
    bitrate,
    '-c:a',
    'aac',
    proxyPath
  ];

  logger.info('proxy.start', 'Starting FFmpeg proxy generation.', { path, proxyPath, width, bitrate });
  const result = await runBuffered(ffmpegPath(), args);
  if (result.code !== 0) {
    logger.error('proxy.fail', 'FFmpeg proxy generation failed.', { stderr: result.stderr, path });
    throw new Error(result.stderr || `ffmpeg exited with ${result.code}`);
  }
  logger.info('proxy.done', 'FFmpeg proxy generated.', { proxyPath });
  return { proxyPath };
};

export class ExportService {
  private readonly store = new ExportJobStore();
  private readonly processes = new Map<string, ChildProcessWithoutNullStreams>();

  constructor(private readonly logger: MainLogger) {}

  async start(project: Project, options: ExportOptions): Promise<{ jobId: string }> {
    const outputPath =
      options.outputPath ||
      join(process.env.EXPORT_OUTPUT_DIR || app.getPath('videos'), `${project.name.replace(/[^a-z0-9-_]+/gi, '-')}-${Date.now()}.mp4`);
    await mkdir(dirname(outputPath), { recursive: true });

    const job = this.store.create(project.id, outputPath);
    const subtitlePath = join(tmpdir(), `agentic-video-${project.id}-${randomUUID()}.srt`);
    const command = buildExportCommand(project, {
      ...options,
      outputPath,
      subtitlePath,
      ffmpegPath: ffmpegPath()
    });

    if (command.subtitleText) {
      await writeFile(subtitlePath, command.subtitleText, 'utf8');
    }

    this.store.update(job.id, {
      status: options.dryRun ? 'succeeded' : 'running',
      startedAt: new Date().toISOString(),
      command: command.display,
      logs: [`Command: ${command.display}`, ...command.limitations.map((item) => `Limitation: ${item}`)]
    });
    this.logger.info('export.start', 'Export job created.', { jobId: job.id, outputPath, limitations: command.limitations }, job.id);

    if (options.dryRun) {
      this.store.appendLog(job.id, 'Dry run requested; FFmpeg was not spawned.');
      return { jobId: job.id };
    }

    const child = spawn(command.executable, command.args);
    this.processes.set(job.id, child);

    child.stderr.on('data', (chunk) => {
      const text = String(chunk).trim();
      if (text) this.store.appendLog(job.id, text);
    });
    child.stdout.on('data', (chunk) => {
      const text = String(chunk).trim();
      if (text) this.store.appendLog(job.id, text);
    });
    child.on('error', (error) => {
      this.store.update(job.id, {
        status: 'failed',
        finishedAt: new Date().toISOString(),
        error: error.message
      });
      this.logger.error('export.fail', 'Export process failed to start.', { jobId: job.id, error: error.message }, job.id);
    });
    child.on('close', (code) => {
      this.processes.delete(job.id);
      const status = code === 0 ? 'succeeded' : 'failed';
      this.store.update(job.id, {
        status,
        finishedAt: new Date().toISOString(),
        error: code === 0 ? undefined : `ffmpeg exited with ${code}`,
        progress: code === 0 ? 1 : undefined
      });
      this.logger.log(status === 'succeeded' ? 'info' : 'error', `export.${status}`, `Export ${status}.`, { jobId: job.id, code }, job.id);
    });

    return { jobId: job.id };
  }

  get(jobId: string): ExportJob {
    return this.store.get(jobId);
  }

  list(): ExportJob[] {
    return this.store.list();
  }

  cancel(jobId: string): void {
    const process = this.processes.get(jobId);
    if (process) {
      process.kill('SIGTERM');
      this.processes.delete(jobId);
    }
    this.store.update(jobId, {
      status: 'cancelled',
      finishedAt: new Date().toISOString()
    });
    this.logger.warn('export.cancel', 'Export job cancelled.', { jobId }, jobId);
  }
}
