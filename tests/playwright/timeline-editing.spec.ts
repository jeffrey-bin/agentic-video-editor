import { expect, test } from '@playwright/test';
import { expectPreviewHasVideoPixels, fixturePath, launchEditor } from './helpers/editor-app';

test('edits timeline clips, captions, tracks, and selection state', async () => {
  const { app, page } = await launchEditor();

  try {
    await page.getByTestId('media-file-input').setInputFiles(fixturePath);
    await expect(page.getByTestId('media-item')).toContainText('demo-source', { timeout: 30_000 });
    await expect(page.locator('[data-clip-type="video"]')).toHaveCount(1);
    await expect(page.getByTestId('timeline-duration')).toContainText('4.0s');
    await expect(page.getByTestId('ruler-label').filter({ hasText: '00:10' })).toBeVisible();
    await expectPreviewHasVideoPixels(page);

    let videoClip = page.locator('[data-clip-type="video"]').first();
    const clipAtZeroBox = await videoClip.boundingBox();
    const playheadAtZeroBox = await page.getByTestId('timeline-playhead').boundingBox();
    expect(clipAtZeroBox).not.toBeNull();
    expect(playheadAtZeroBox).not.toBeNull();
    expect(Math.abs(clipAtZeroBox!.x - playheadAtZeroBox!.x)).toBeLessThan(3);

    await videoClip.click();
    await expect(videoClip).toHaveClass(/selected/);
    await page.getByTestId('timeline-scroll').click({ position: { x: 520, y: 180 } });
    await expect(videoClip).not.toHaveClass(/selected/);
    videoClip = page.locator('[data-clip-type="video"]').first();
    await videoClip.scrollIntoViewIfNeeded();
    await videoClip.click();

    const moveBox = await videoClip.boundingBox();
    expect(moveBox).not.toBeNull();
    await page.mouse.move(moveBox!.x + moveBox!.width / 2, moveBox!.y + moveBox!.height / 2);
    await page.mouse.down();
    await page.mouse.move(moveBox!.x + moveBox!.width / 2 + 216, moveBox!.y + moveBox!.height / 2, { steps: 8 });
    await page.mouse.up();
    await expect(videoClip).not.toHaveAttribute('data-clip-start', '0.000');

    const shiftedBox = await videoClip.boundingBox();
    expect(shiftedBox).not.toBeNull();
    await page.mouse.move(shiftedBox!.x + shiftedBox!.width / 2, shiftedBox!.y + shiftedBox!.height / 2);
    await page.mouse.down();
    await page.mouse.move(shiftedBox!.x + shiftedBox!.width / 2 - 260, shiftedBox!.y + shiftedBox!.height / 2, { steps: 8 });
    await page.mouse.up();
    await expect(videoClip).toHaveAttribute('data-clip-start', '0.000');

    await page.getByTestId('zoom-in').click();
    await page.getByTestId('zoom-in').click();
    await page.getByTestId('zoom-out').click();

    const trimBox = await videoClip.boundingBox();
    expect(trimBox).not.toBeNull();
    await page.mouse.move(trimBox!.x + trimBox!.width - 4, trimBox!.y + trimBox!.height / 2);
    await page.mouse.down();
    await page.mouse.move(trimBox!.x + trimBox!.width - 80, trimBox!.y + trimBox!.height / 2, { steps: 6 });
    await page.mouse.up();

    await page.getByTestId('add-caption').click();
    await expect(page.locator('[data-clip-type="caption"]')).toHaveCount(1);

    await page.getByTestId('generate-diff').click();
    await expect(page.getByTestId('approve-diff')).toBeVisible();
    await page.getByTestId('approve-diff').click();
    await expect(page.locator('[data-clip-type="caption"]')).toHaveCount(2);

    await page.getByTestId('add-video-track').click();
    await expect(page.getByTestId('timeline-track')).toHaveCount(4);
    await page.getByTestId('delete-track').last().click();
    await expect(page.getByTestId('timeline-track')).toHaveCount(3);

    await videoClip.click();
    await page.getByTestId('delete-selected-clip').click();
    await expect(page.locator('[data-clip-type="video"]')).toHaveCount(0);
    await expect(page.getByTestId('clip-count')).toContainText('2 clips');
  } finally {
    await app.close();
  }
});
