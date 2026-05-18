import { expect, test } from '@playwright/test';
import { launchEditor } from './helpers/editor-app';

test('refreshes diagnostics and exports a debug bundle', async () => {
  const { app, page } = await launchEditor();

  try {
    await page.getByRole('button', { name: 'Logs' }).click();
    await expect(page.getByRole('heading', { name: 'Diagnostics' })).toBeVisible();
    await page.getByRole('button', { name: 'Refresh' }).click();
    await expect(page.getByText(/FFmpeg:/)).toBeVisible();
    await expect(page.getByText(/ffprobe:/)).toBeVisible();

    await page.getByRole('button', { name: 'Debug bundle' }).click();
    await expect(page.getByTestId('debug-bundle-path')).toContainText('debug-bundle.json');
  } finally {
    await app.close();
  }
});
