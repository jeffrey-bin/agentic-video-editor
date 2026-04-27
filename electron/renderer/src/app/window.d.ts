import type { VideoWorkbenchApi } from '@shared/ipc/video-workbench-api';

declare global {
  interface Window {
    videoWorkbench?: VideoWorkbenchApi;
  }
}

export {};
