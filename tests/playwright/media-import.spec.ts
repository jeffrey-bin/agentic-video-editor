import { expect, test } from '@playwright/test';
import { expectPreviewHasVideoPixels, launchEditor, testFixturePath } from './helpers/editor-app';

test('imports fixture media and renders preview pixels', async () => {
  const { app, page } = await launchEditor();

  try {
    await page.getByTestId('media-file-input').setInputFiles(testFixturePath);
    await expect(page.getByTestId('media-item')).toContainText('test', { timeout: 60_000 });
    await expect(page.locator('[data-clip-type="video"]')).toHaveCount(1);
    await expect(page.getByTestId('timeline-duration')).toContainText('29.6s');
    await expectPreviewHasVideoPixels(page);
  } finally {
    await app.close();
  }
});
