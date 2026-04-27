import { contextBridge, ipcRenderer, webUtils } from 'electron';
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
} from '@shared/project/types';
import type { VideoWorkbenchApi } from '@shared/ipc/video-workbench-api';
import { videoWorkbenchContracts, videoWorkbenchIpcContracts, type VideoWorkbenchIpcMethod } from '@shared/ipc/contracts';
import type { z } from 'zod';

type IpcRequest<TMethod extends VideoWorkbenchIpcMethod> = z.input<(typeof videoWorkbenchIpcContracts)[TMethod]['requestSchema']>;
type IpcResponse<TMethod extends VideoWorkbenchIpcMethod> = z.output<(typeof videoWorkbenchIpcContracts)[TMethod]['responseSchema']>;

const invokeValidated = async <TMethod extends VideoWorkbenchIpcMethod>(
  method: TMethod,
  request: IpcRequest<TMethod>
): Promise<IpcResponse<TMethod>> => {
  const contract = videoWorkbenchIpcContracts[method];
  const parsedRequest = contract.requestSchema.parse(request);
  const response = await ipcRenderer.invoke(contract.channel, parsedRequest);
  return contract.responseSchema.parse(response) as IpcResponse<TMethod>;
};

const api: VideoWorkbenchApi = {
  selectMediaFile: (): Promise<SelectedFile | null> => invokeValidated('selectMediaFile', {}),
  getPathForFile: (file: File): string => {
    const contract = videoWorkbenchContracts.getPathForFile;
    contract.requestSchema.parse({ name: file.name });
    return contract.responseSchema.parse(webUtils.getPathForFile(file));
  },
  readMediaFile: (path: string): Promise<MediaFileBytes> => invokeValidated('readMediaFile', { path }),
  probeWithFfprobe: (path: string): Promise<FfprobeResult> => invokeValidated('probeWithFfprobe', { path }),
  generateProxy: (path: string, options: ProxyOptions): Promise<{ proxyPath: string }> =>
    invokeValidated('generateProxy', { path, options }),
  startExport: (project: Project, options: ExportOptions): Promise<{ jobId: string }> =>
    invokeValidated('startExport', { project, options }),
  getExportJob: (jobId: string): Promise<ExportJob> => invokeValidated('getExportJob', { jobId }),
  cancelExport: (jobId: string): Promise<void> => invokeValidated('cancelExport', { jobId }),
  readLogs: (): Promise<LogEntry[]> => invokeValidated('readLogs', {}),
  exportDebugBundle: (project: Project): Promise<{ path: string }> => invokeValidated('exportDebugBundle', { project }),
  getHealth: (): Promise<HealthStatus> => invokeValidated('getHealth', {})
};

contextBridge.exposeInMainWorld('videoWorkbench', api);
