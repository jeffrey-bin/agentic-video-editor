import { describe, expect, it } from 'vitest';
import { buildFrameDescriptor, renderCanvas2DFrame } from './compositor';
import { getPreviewPlaybackFps, quantizeTimelineTime } from './clock';
import { renderTimelinePreview } from './render-loop';
import type { Timeline } from '../project/types';

describe('preview planning', () => {
  it('uses timeline time to resolve source frames and captions', () => {
    const timeline: Timeline = {
      duration: 6,
      fps: 30,
      tracks: [
        {
          id: 'v1',
          type: 'video',
          name: 'Video',
          clips: [{ id: 'clip-1', type: 'video', assetId: 'asset-1', start: 1, duration: 4, sourceStart: 10 }]
        },
        { id: 'c1', type: 'caption', name: 'Captions', clips: [{ id: 'cap-1', type: 'caption', start: 2, duration: 2, text: 'Caption' }] }
      ]
    };

    const plan = buildFrameDescriptor(timeline, 2.5);
    expect(plan.frames[0]).toMatchObject({ assetId: 'asset-1', sourceTime: 11.5 });
    expect(plan.captions[0].text).toBe('Caption');
  });

  it('keeps all visible video tracks in the preview plan for compositing', () => {
    const timeline: Timeline = {
      duration: 8,
      fps: 30,
      tracks: [
        {
          id: 'v1',
          type: 'video',
          name: 'Video 1',
          clips: [{ id: 'base', type: 'video', assetId: 'asset-1', start: 0, duration: 8, sourceStart: 0 }]
        },
        {
          id: 'v2',
          type: 'video',
          name: 'Video 2',
          clips: [{ id: 'upper', type: 'video', assetId: 'asset-2', start: 2, duration: 4, sourceStart: 10 }]
        },
        { id: 'c1', type: 'caption', name: 'Captions', clips: [] }
      ]
    };

    const plan = buildFrameDescriptor(timeline, 3);
    expect(plan.frames.map((frame) => frame.clipId)).toEqual(['base', 'upper']);
    expect(plan.frames.map((frame) => frame.sourceTime)).toEqual([3, 11]);
  });

  it('requests frames for every visible video track during preview rendering', async () => {
    const timeline: Timeline = {
      duration: 8,
      fps: 30,
      tracks: [
        {
          id: 'v1',
          type: 'video',
          name: 'Video 1',
          clips: [{ id: 'base', type: 'video', assetId: 'asset-1', start: 0, duration: 8, sourceStart: 0 }]
        },
        {
          id: 'v2',
          type: 'video',
          name: 'Video 2',
          clips: [{ id: 'upper', type: 'video', assetId: 'asset-2', start: 2, duration: 4, sourceStart: 10 }]
        }
      ]
    };
    const requested: string[] = [];
    const context = {
      clearRect: () => undefined,
      fillRect: () => undefined,
      drawImage: () => undefined,
      fillText: () => undefined,
      save: () => undefined,
      restore: () => undefined,
      translate: () => undefined,
      rotate: () => undefined,
      beginPath: () => undefined,
      moveTo: () => undefined,
      arcTo: () => undefined,
      closePath: () => undefined,
      fill: () => undefined,
      measureText: (text: string) => ({ width: text.length * 10 }),
      set fillStyle(_value: string) {},
      set font(_value: string) {},
      set textAlign(_value: string) {},
      set textBaseline(_value: string) {},
      set globalAlpha(_value: number) {}
    };
    const canvas = { width: 640, height: 360, getContext: () => context } as unknown as HTMLCanvasElement;

    await renderTimelinePreview({
      canvas,
      timeline,
      time: 3,
      getFrame: async (assetId, sourceTime) => {
        requested.push(`${assetId}:${sourceTime}`);
        return { width: 2, height: 2 } as unknown as CanvasImageSource;
      }
    });

    expect(requested).toEqual(['asset-1:3', 'asset-2:11']);
  });

  it('quantizes playback preview time to a bounded frame rate', () => {
    expect(getPreviewPlaybackFps(60)).toBe(24);
    expect(getPreviewPlaybackFps(12)).toBe(12);
    expect(quantizeTimelineTime(1.049, 24)).toBe(1.042);
  });

  it('does not draw stale preview frames after a newer render request supersedes them', async () => {
    const timeline: Timeline = {
      duration: 8,
      fps: 30,
      tracks: [
        {
          id: 'v1',
          type: 'video',
          name: 'Video 1',
          clips: [{ id: 'base', type: 'video', assetId: 'asset-1', start: 0, duration: 8, sourceStart: 0 }]
        }
      ]
    };
    let drawCalls = 0;
    const context = {
      clearRect: () => undefined,
      fillRect: () => undefined,
      drawImage: () => {
        drawCalls += 1;
      },
      fillText: () => undefined,
      save: () => undefined,
      restore: () => undefined,
      beginPath: () => undefined,
      moveTo: () => undefined,
      arcTo: () => undefined,
      closePath: () => undefined,
      fill: () => undefined,
      measureText: (text: string) => ({ width: text.length * 10 }),
      set fillStyle(_value: string) {},
      set font(_value: string) {},
      set textAlign(_value: string) {},
      set textBaseline(_value: string) {},
      set globalAlpha(_value: number) {}
    };
    const canvas = { width: 640, height: 360, getContext: () => context } as unknown as HTMLCanvasElement;

    await renderTimelinePreview({
      canvas,
      timeline,
      time: 1,
      shouldRender: () => false,
      getFrame: async () => ({ width: 2, height: 2 }) as unknown as CanvasImageSource
    });

    expect(drawCalls).toBe(0);
  });

  it('includes overlay sticker clips in the preview plan', () => {
    const timeline: Timeline = {
      duration: 8,
      fps: 30,
      tracks: [
        {
          id: 'v1',
          type: 'video',
          name: 'Video 1',
          clips: [{ id: 'base', type: 'video', assetId: 'asset-1', start: 0, duration: 8, sourceStart: 0 }]
        },
        {
          id: 'o1',
          type: 'overlay',
          name: 'Stickers',
          clips: [{ id: 'sticker', type: 'overlay', assetId: 'asset-2', start: 2, duration: 4, sourceStart: 0 }]
        }
      ]
    };

    const plan = buildFrameDescriptor(timeline, 3);
    expect(plan.frames.map((frame) => frame.clipId)).toEqual(['base', 'sticker']);
  });

  it('draws transformed clips with opacity, explicit size, and rotation', () => {
    const calls: string[] = [];
    const context = {
      clearRect: () => undefined,
      fillRect: () => undefined,
      drawImage: (_image: CanvasImageSource, x: number, y: number, width: number, height: number) => {
        calls.push(`draw:${x}:${y}:${width}:${height}`);
      },
      fillText: () => undefined,
      save: () => calls.push('save'),
      restore: () => calls.push('restore'),
      translate: (x: number, y: number) => calls.push(`translate:${x}:${y}`),
      rotate: (angle: number) => calls.push(`rotate:${Number(angle.toFixed(3))}`),
      beginPath: () => undefined,
      moveTo: () => undefined,
      arcTo: () => undefined,
      closePath: () => undefined,
      fill: () => undefined,
      measureText: (text: string) => ({ width: text.length * 10 }),
      set fillStyle(_value: string) {},
      set font(_value: string) {},
      set textAlign(_value: string) {},
      set textBaseline(_value: string) {},
      set globalAlpha(value: number) {
        calls.push(`alpha:${value}`);
      }
    };
    const canvas = { width: 640, height: 360, getContext: () => context } as unknown as HTMLCanvasElement;

    renderCanvas2DFrame({
      canvas,
      frames: [
        {
          clip: {
            id: 'sticker',
            type: 'overlay',
            start: 0,
            duration: 2,
            transform: { x: 10, y: 20, width: 100, height: 50, rotate: 90, opacity: 0.5 }
          },
          image: { width: 200, height: 100 } as unknown as CanvasImageSource
        }
      ],
      captions: [],
      time: 0
    });

    expect(calls).toContain('alpha:0.5');
    expect(calls).toContain(`rotate:${Number((Math.PI / 2).toFixed(3))}`);
    expect(calls).toContain('draw:-50:-25:100:50');
  });
});
