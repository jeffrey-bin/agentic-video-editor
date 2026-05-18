import { dialog, ipcMain } from 'electron';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import { app } from 'electron';
import { checkExecutable, generateProxy, getMediaProcessingProvider, probeWithFfprobe } from './ffmpeg';
import type { ExportService } from './ffmpeg';
import type { MainLogger } from './logs';
import type { HealthStatus } from '@shared/project/types';
import { createDebugBundle } from '@shared/observability/debug-bundle';
import { videoWorkbenchIpcContracts, type VideoWorkbenchIpcMethod } from '@shared/ipc/contracts';
import type { z } from 'zod';

type IpcRequest<TMethod extends VideoWorkbenchIpcMethod> = z.output<(typeof videoWorkbenchIpcContracts)[TMethod]['requestSchema']>;
type IpcResponse<TMethod extends VideoWorkbenchIpcMethod> = z.output<(typeof videoWorkbenchIpcContracts)[TMethod]['responseSchema']>;

const mediaMimeType = (path: string): string => {
  const extension = extname(path).toLowerCase();
  if (extension === '.mov') return 'video/quicktime';
  if (extension === '.webm') return 'video/webm';
  if (extension === '.mkv') return 'video/x-matroska';
  return 'video/mp4';
};

export const registerIpcHandlers = (logger: MainLogger, exports: ExportService): void => {
  const handleValidated = <TMethod extends VideoWorkbenchIpcMethod>(
    method: TMethod,
    handler: (request: IpcRequest<TMethod>) => IpcResponse<TMethod> | Promise<IpcResponse<TMethod>>
  ): void => {
    const contract = videoWorkbenchIpcContracts[method];
    ipcMain.handle(contract.channel, async (_event, payload: unknown) => {
      const request = contract.requestSchema.parse(payload) as IpcRequest<TMethod>;
      const response = await handler(request);
      return contract.responseSchema.parse(response);
    });
  };

  handleValidated('selectMediaFile', async () => {
    const result = await dialog.showOpenDialog({
      title: 'Select source video',
      properties: ['openFile'],
      filters: [{ name: 'Video', extensions: ['mp4', 'mov', 'm4v', 'webm', 'mkv'] }]
    });
    if (result.canceled || !result.filePaths[0]) return null;
    const path = result.filePaths[0];
    logger.info('media.select', 'User selected media file.', { path });
    return { path, name: path.split(/[\\/]/).pop() ?? path };
  });

  handleValidated('readMediaFile', async ({ path }) => {
    const data = await readFile(path);
    logger.info('media.read', 'Read media bytes for renderer preview.', { path, bytes: data.byteLength });
    return {
      path,
      name: basename(path),
      mimeType: mediaMimeType(path),
      data: data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)
    };
  });

  handleValidated('probeWithFfprobe', async ({ path }) => {
    logger.info('media.ffprobe.start', 'Running ffprobe diagnostics.', { path });
    const result = await probeWithFfprobe(path);
    logger.log(result.ok ? 'info' : 'error', 'media.ffprobe.done', 'ffprobe diagnostics completed.', {
      path,
      ok: result.ok,
      error: result.error
    });
    return result;
  });

  handleValidated('generateProxy', async ({ path, options }) => generateProxy(path, options, logger));

  handleValidated('startExport', async ({ project, options }) => exports.start(project, options));

  handleValidated('getExportJob', async ({ jobId }) => exports.get(jobId));

  handleValidated('cancelExport', async ({ jobId }) => exports.cancel(jobId));

  handleValidated('readLogs', async () => logger.read());

  handleValidated('exportDebugBundle', async ({ project }) => {
    const bundle = createDebugBundle({
      project,
      logs: logger.read(),
      errors: [],
      exportJobs: exports.list(),
      environment: {
        platform: process.platform,
        node: process.versions.node,
        electron: process.versions.electron,
        chromium: process.versions.chrome
      }
    });
    const debugDir = join(app.getPath('userData'), 'debug-bundles');
    await mkdir(debugDir, { recursive: true });
    const path = join(debugDir, `${project.id}-${Date.now()}-debug-bundle.json`);
    await writeFile(path, JSON.stringify(bundle, null, 2), 'utf8');
    logger.info('debug.bundle', 'Debug bundle exported.', { path, projectId: project.id });
    return { path };
  });

  handleValidated('getHealth', async (): Promise<HealthStatus> => {
    const provider = getMediaProcessingProvider();
    return {
      appVersion: app.getVersion(),
      electron: process.versions.electron,
      chromium: process.versions.chrome,
      node: process.versions.node,
      ffmpeg: (await checkExecutable(provider.ffmpegPath())) ? 'available' : 'missing',
      ffprobe: (await checkExecutable(provider.ffprobePath())) ? 'available' : 'missing',
      mediabunny: 'available',
      projectStore: 'available',
      providerMode: 'mock'
    };
  });
};
