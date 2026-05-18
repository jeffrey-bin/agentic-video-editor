import { app, BrowserWindow } from 'electron';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ExportService } from './ffmpeg';
import { registerIpcHandlers } from './ipc-handlers';
import { mainLogger } from './logs';
import { registerUpdaterStub } from './updater';

const __dirname = fileURLToPath(new URL('.', import.meta.url));

let mainWindow: BrowserWindow | null = null;

const createWindow = async (): Promise<void> => {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 960,
    minWidth: 1120,
    minHeight: 760,
    title: 'Agentic Video Workbench',
    backgroundColor: '#0b1014',
    webPreferences: {
      preload: join(__dirname, '../preload/preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  if (process.env.ELECTRON_RENDERER_URL) {
    await mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else if (process.env.VITE_DEV_SERVER_URL) {
    await mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    await mainWindow.loadFile(join(__dirname, '../renderer/index.html'));
  }

  mainLogger.info('app.window.ready', 'Main window loaded.');
};

app.whenReady().then(async () => {
  mainLogger.info('app.start', 'Agentic Video Workbench starting.', {
    electron: process.versions.electron,
    chromium: process.versions.chrome,
    node: process.versions.node
  });

  const exportService = new ExportService(mainLogger);
  registerIpcHandlers(mainLogger, exportService);
  registerUpdaterStub(mainLogger);
  await createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) void createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
