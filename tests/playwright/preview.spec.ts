import { expect, test } from '@playwright/test';
import { expectPreviewHasVideoPixels, getPreviewFrameSignature, launchEditor, testFixturePath } from './helpers/editor-app';

test('playing fixture media advances real preview frames', async () => {
  const { app, page } = await launchEditor();

  try {
    await page.getByTestId('media-file-input').setInputFiles(testFixturePath);
    await expect(page.getByTestId('media-item')).toContainText('test', { timeout: 60_000 });
    await expectPreviewHasVideoPixels(page);

    const initialSignature = await getPreviewFrameSignature(page);
    await page.getByTestId('preview-play-toggle').click();
    await expect.poll(async () => await getPreviewFrameSignature(page), { timeout: 1_800 }).not.toBe(initialSignature);
  } finally {
    await app.close();
  }
});

test('scrubbing the playhead while playing rebases preview playback', async () => {
  const { app, page } = await launchEditor();

  try {
    await page.getByTestId('media-file-input').setInputFiles(testFixturePath);
    await expect(page.getByTestId('media-item')).toContainText('test', { timeout: 60_000 });
    await expect(page.locator('[data-clip-type="video"]')).toHaveCount(1);
    await expectPreviewHasVideoPixels(page);

    const videoClip = page.locator('[data-clip-type="video"]').first();
    const clipBox = await videoClip.boundingBox();
    const playheadBox = await page.getByTestId('timeline-playhead').boundingBox();
    expect(clipBox).not.toBeNull();
    expect(playheadBox).not.toBeNull();
    const pixelsPerSecond = clipBox!.width / 29.568;

    await page.getByTestId('preview-play-toggle').click();
    await expect
      .poll(async () => Number((await page.getByTestId('preview-time').textContent())?.replace('s', '') ?? 0), { timeout: 5_000 })
      .toBeGreaterThan(0.5);

    const timelineBox = await page.getByTestId('timeline-scroll').boundingBox();
    expect(timelineBox).not.toBeNull();
    await page.mouse.move(playheadBox!.x + pixelsPerSecond * 2, timelineBox!.y + 18);
    await page.mouse.down();
    await page.mouse.move(playheadBox!.x + pixelsPerSecond * 8, timelineBox!.y + 18, { steps: 8 });
    await page.mouse.up();

    await page.waitForTimeout(600);
    expect(Number((await page.getByTestId('preview-time').textContent())?.replace('s', '') ?? 0)).toBeGreaterThan(8);
  } finally {
    await app.close();
  }
});
