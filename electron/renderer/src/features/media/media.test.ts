import { describe, expect, it } from 'vitest';
import { FrameCache, makeFrameCacheKey } from './frame-cache';
import { buildClipFilmstripCells, getFilmstripTimestamps, getThumbnailCountForClip } from './filmstrip';
import {
  createProxyBackedArtifacts,
  getFrameTimestampCandidates,
  getImportFilmstripTimestamps,
  getImportThumbnailTimestamp,
  getSafeFrameTimestamp,
  needsPreviewProxy,
  shouldResetSequentialFrameCursor
} from './mediabunny-adapter';

describe('media cache and filmstrip planning', () => {
  it('builds stable rounded frame cache keys', () => {
    expect(makeFrameCacheKey('asset-1', 1.23456, 320, 180)).toBe('asset-1:1.235:320x180');
  });

  it('evicts least-recently-used frames when the cache exceeds capacity', () => {
    const cache = new FrameCache<string>(2);
    cache.set('a', 'A');
    cache.set('b', 'B');
    expect(cache.get('a')).toBe('A');
    cache.set('c', 'C');
    expect(cache.get('b')).toBeUndefined();
    expect(cache.get('a')).toBe('A');
    expect(cache.get('c')).toBe('C');
  });

  it('limits filmstrip density by visible width and zoom', () => {
    expect(getThumbnailCountForClip({ clipWidth: 720, thumbWidth: 120 })).toBe(6);
    expect(getFilmstripTimestamps({ sourceStart: 2, sourceDuration: 10, count: 3 })).toEqual([2, 7, 12]);
  });

  it('plans enough timeline filmstrip cells to cover a wide clip', () => {
    const cells = buildClipFilmstripCells({
      clip: { id: 'clip-1', type: 'video', assetId: 'asset-1', start: 3, duration: 30, sourceStart: 0, sourceDuration: 30 },
      clipWidth: 2160,
      available: [
        { timestamp: 0, dataUrl: 'frame-0' },
        { timestamp: 15, dataUrl: 'frame-15' },
        { timestamp: 30, dataUrl: 'frame-30' }
      ],
      thumbWidth: 120
    });

    expect(cells).toHaveLength(16);
    expect(cells.at(0)?.dataUrl).toBe('frame-0');
    expect(cells.at(-1)?.dataUrl).toBe('frame-30');
  });

  it('uses the first decodable timestamp when preview asks before the first media sample', () => {
    expect(getSafeFrameTimestamp(0, 0.033)).toBe(0.033);
    expect(getSafeFrameTimestamp(1.25, 0.033)).toBe(1.25);
  });

  it('tries nearby timestamps when a decoder cannot return the exact preview frame', () => {
    expect(getFrameTimestampCandidates({ sourceTime: 0, firstTimestamp: 0.033, duration: 30, fps: 30 })).toEqual([0.033, 0.066]);
    expect(getFrameTimestampCandidates({ sourceTime: 29.99, firstTimestamp: 0.033, duration: 30, fps: 30 })).toEqual([
      29.967, 29.933, 0.033
    ]);
  });

  it('keeps the sequential preview cursor for normal playback and resets it for seeks', () => {
    expect(shouldResetSequentialFrameCursor({ sourceTime: 1.04, lastRequestTime: 1, fps: 25 })).toBe(false);
    expect(shouldResetSequentialFrameCursor({ sourceTime: 0.5, lastRequestTime: 1, fps: 25 })).toBe(true);
    expect(shouldResetSequentialFrameCursor({ sourceTime: 2, lastRequestTime: 1, fps: 25 })).toBe(true);
  });

  it('uses the first media timestamp for import thumbnails and filmstrips', () => {
    expect(getImportThumbnailTimestamp({ duration: 30, firstTimestamp: 1.2 })).toBe(1.2);
    expect(getImportFilmstripTimestamps({ duration: 5, firstTimestamp: 1.2, count: 3 })).toEqual([1.2, 3.1, 5]);
  });

  it('marks undecodable browser media for proxy-backed preview', () => {
    expect(
      needsPreviewProxy({
        asset: {
          id: 'asset-1',
          type: 'video',
          name: 'iphone.mov',
          originalPath: '/tmp/iphone.mov',
          duration: 10,
          metadata: { canDecode: false }
        },
        filmstrip: [],
        warnings: []
      })
    ).toBe(true);
  });

  it('marks media for proxy when metadata parses but preview frame extraction fails', () => {
    expect(
      needsPreviewProxy({
        asset: {
          id: 'asset-1',
          type: 'video',
          name: 'camera.mp4',
          originalPath: '/tmp/camera.mp4',
          duration: 10,
          metadata: { canDecode: true }
        },
        filmstrip: [],
        warnings: ['Mediabunny parsed metadata, but preview frame extraction failed: decode failed']
      })
    ).toBe(true);
  });

  it('preserves original source metadata when preview uses a proxy', () => {
    const original = {
      asset: {
        id: 'original-id',
        type: 'video' as const,
        name: 'iphone.mov',
        originalPath: '/Users/me/iphone.mov',
        duration: 10,
        codec: 'hvc1',
        metadata: { canDecode: false }
      },
      filmstrip: [],
      warnings: ['Cannot decode original']
    };
    const proxy = {
      asset: {
        id: 'proxy-id',
        type: 'video' as const,
        name: 'iphone-proxy.mp4',
        originalPath: '/tmp/iphone-proxy.mp4',
        duration: 10,
        codec: 'avc1',
        metadata: { canDecode: true }
      },
      thumbnail: 'thumb',
      filmstrip: [{ timestamp: 0, dataUrl: 'frame' }],
      warnings: []
    };

    const backed = createProxyBackedArtifacts(original, proxy, '/tmp/iphone-proxy.mp4');

    expect(backed.asset.id).toBe('original-id');
    expect(backed.asset.originalPath).toBe('/Users/me/iphone.mov');
    expect(backed.asset.proxyPath).toBe('/tmp/iphone-proxy.mp4');
    expect(backed.asset.codec).toBe('avc1');
    expect(backed.thumbnail).toBe('thumb');
    expect(backed.warnings).toContain(
      'Using an FFmpeg H.264 proxy for preview because the original video is not decodable by this Electron renderer.'
    );
  });
});
