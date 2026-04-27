import { expect, test } from '@playwright/test';
import { fixturePath, launchEditor } from './helpers/editor-app';

test('starts a dry-run export through the desktop bridge', async () => {
  const { app, page } = await launchEditor();

  try {
    await page.getByTestId('media-file-input').setInputFiles(fixturePath);
    await expect(page.getByTestId('media-item')).toContainText('demo-source', { timeout: 30_000 });

    await page.getByRole('button', { name: 'Export' }).click();
    await page.getByRole('button', { name: 'Dry run' }).click();
    await expect(page.getByText(/Job /)).toBeVisible();
    await expect(page.getByText('succeeded')).toBeVisible();
    await expect(page.getByText(/Command:/)).toBeVisible();
  } finally {
    await app.close();
  }
});
