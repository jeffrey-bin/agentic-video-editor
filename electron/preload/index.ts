import { contextBridge } from 'electron';
import { videoWorkbenchApi } from './ipc-client';

contextBridge.exposeInMainWorld('videoWorkbench', videoWorkbenchApi);
