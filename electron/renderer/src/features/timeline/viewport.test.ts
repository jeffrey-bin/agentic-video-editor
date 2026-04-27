import { describe, expect, it } from 'vitest';
import { buildRulerTicks, formatRulerTime, getRulerConfig, getTimelinePaddingPx, getTimelineZoomMin } from './viewport';

describe('timeline viewport planning', () => {
  it('fits content with editing space after the last clip at minimum zoom', () => {
    const minZoom = getTimelineZoomMin({ duration: 30, containerWidth: 1200 });
    const pixelsPerSecond = 50 * minZoom;
    const padding = getTimelinePaddingPx({ containerWidth: 1200, zoomLevel: minZoom, minZoom });
    const visibleDuration = (30 * pixelsPerSecond + padding) / pixelsPerSecond;

    expect(visibleDuration).toBeGreaterThanOrEqual(119);
  });

  it('uses readable ruler labels and denser unlabeled ticks as zoom changes', () => {
    expect(formatRulerTime(0)).toBe('00:00');
    expect(formatRulerTime(90)).toBe('01:30');

    const zoomedOut = getRulerConfig({ pixelsPerSecond: 12 });
    const zoomedIn = getRulerConfig({ pixelsPerSecond: 120 });
    expect(zoomedOut.labelIntervalSeconds).toBeGreaterThan(zoomedIn.labelIntervalSeconds);
    expect(zoomedOut.tickIntervalSeconds).toBeGreaterThanOrEqual(zoomedOut.labelIntervalSeconds / 10);
  });

  it('builds ruler ticks through the effective visible duration', () => {
    const ticks = buildRulerTicks({ duration: 125, pixelsPerSecond: 12, fps: 30 });
    expect(ticks[0]).toMatchObject({ time: 0, label: '00:00', showLabel: true });
    expect(ticks.some((tick) => tick.label === '02:00')).toBe(true);
  });
});
