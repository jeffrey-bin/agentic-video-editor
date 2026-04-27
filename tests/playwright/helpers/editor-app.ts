import { _electron as electron, expect, type ElectronApplication, type Page } from '@playwright/test';
import electronPath from 'electron';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
export const fixturePath = resolve(projectRoot, 'tests/fixtures/demo-source.mp4');
export const testFixturePath = resolve(projectRoot, 'tests/fixtures/test.mp4');

export type LaunchedEditor = {
  app: ElectronApplication;
  page: Page;
};

export const launchEditor = async (): Promise<LaunchedEditor> => {
  const app = await electron.launch({
    executablePath: electronPath as unknown as string,
    args: [projectRoot],
    env: {
      ...process.env,
      ELECTRON_DISABLE_SECURITY_WARNINGS: '1'
    }
  });

  const page = await app.firstWindow();
  await page.waitForLoadState('domcontentloaded');
  await expect(page.getByText('Agentic Video Workbench')).toBeVisible();
  return { app, page };
};

export const expectPreviewHasVideoPixels = async (page: Page) => {
  await expect
    .poll(
      async () => {
        const stats = await page.getByTestId('preview-canvas').evaluate((canvas: HTMLCanvasElement) => {
          const ctx = canvas.getContext('2d');
          if (!ctx) return { brightPixels: 0, uniqueColors: 0 };
          const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
          let brightPixels = 0;
          const uniqueColors = new Set<string>();
          for (let index = 0; index < data.length; index += 16) {
            const red = data[index];
            const green = data[index + 1];
            const blue = data[index + 2];
            if (red + green + blue > 80) brightPixels += 1;
            if (red + green + blue > 45) uniqueColors.add(`${red >> 4}:${green >> 4}:${blue >> 4}`);
          }
          return { brightPixels, uniqueColors: uniqueColors.size };
        });
        return stats.brightPixels > 5000 && stats.uniqueColors > 30;
      },
      { timeout: 20_000 }
    )
    .toBe(true);
};

export const getPreviewFrameSignature = async (page: Page) =>
  page.getByTestId('preview-canvas').evaluate((canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let hash = 2166136261;
    for (let index = 0; index < data.length; index += 97) {
      hash ^= data[index] >> 3;
      hash = Math.imul(hash, 16777619);
      hash ^= data[index + 1] >> 3;
      hash = Math.imul(hash, 16777619);
      hash ^= data[index + 2] >> 3;
      hash = Math.imul(hash, 16777619);
    }
    return String(hash >>> 0);
  });
