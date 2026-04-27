import { buildFrameDescriptor, canvas2DCompositor } from './compositor';
import type { Timeline } from '../project/types';

export type FrameProvider = (
  assetId: string,
  sourceTime: number,
  size: { width: number; height: number }
) => Promise<CanvasImageSource | null>;

export const renderTimelinePreview = async (input: {
  canvas: HTMLCanvasElement;
  timeline: Timeline;
  time: number;
  getFrame: FrameProvider;
  shouldRender?: () => boolean;
}): Promise<void> => {
  const { canvas, timeline, time, getFrame, shouldRender } = input;
  const descriptor = buildFrameDescriptor(timeline, time);
  const frames = [];
  const clipsById = new Map(timeline.tracks.flatMap((track) => track.clips.map((clip) => [clip.id, clip])));

  for (const frame of descriptor.frames) {
    const image = await getFrame(frame.assetId, frame.sourceTime, { width: canvas.width, height: canvas.height });
    const clip = clipsById.get(frame.clipId);
    if (image && clip) frames.push({ clip, image });
  }

  if (shouldRender && !shouldRender()) return;
  canvas2DCompositor.render({ canvas, time, frames, captions: descriptor.captions });
};
