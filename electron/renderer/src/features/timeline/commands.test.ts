import { describe, expect, it } from 'vitest';
import {
  addCaptionCommand,
  adjustSpeedCommand,
  applyTransitionCommand,
  deleteClipCommand,
  executeTimelineCommand,
  executeTimelineCommands,
  insertClipCommand,
  moveClipCommand,
  splitClipCommand,
  trimClipCommand
} from './commands';
import type { Timeline } from '../project/types';

const makeTimeline = (): Timeline => ({
  duration: 10,
  fps: 30,
  tracks: [
    {
      id: 'video-1',
      type: 'video',
      name: 'Video',
      clips: [
        {
          id: 'clip-1',
          assetId: 'asset-1',
          type: 'video',
          start: 0,
          duration: 10,
          sourceStart: 0,
          sourceDuration: 10
        }
      ]
    }
  ]
});

describe('timeline commands', () => {
  it('executes split_clip through the shared command pipeline', () => {
    const next = executeTimelineCommand(makeTimeline(), splitClipCommand('clip-1', 4));
    const clips = next.tracks[0].clips;

    expect(clips).toHaveLength(2);
    expect(clips[0]).toMatchObject({ id: 'clip-1', start: 0, duration: 4 });
    expect(clips[1]).toMatchObject({ start: 4, duration: 6, sourceStart: 4 });
  });

  it('executes trim_clip through the shared command pipeline', () => {
    const next = executeTimelineCommand(makeTimeline(), trimClipCommand('clip-1', 'right', 6));

    expect(next.tracks[0].clips[0]).toMatchObject({ id: 'clip-1', start: 0, duration: 6 });
  });

  it('creates command objects for all editor edit operations', () => {
    expect(insertClipCommand('video-1', makeTimeline().tracks[0].clips[0])).toMatchObject({ type: 'insert_clip', trackId: 'video-1' });
    expect(moveClipCommand('clip-1', 'video-1', 2)).toEqual({ type: 'move_clip', clipId: 'clip-1', toTrackId: 'video-1', start: 2 });
    expect(deleteClipCommand('clip-1')).toEqual({ type: 'delete_clip', clipId: 'clip-1' });
    expect(addCaptionCommand('caption-1', 1, 2, 'Hello')).toEqual({
      type: 'add_caption',
      trackId: 'caption-1',
      start: 1,
      duration: 2,
      text: 'Hello'
    });
    expect(adjustSpeedCommand('clip-1', 1.25)).toEqual({ type: 'adjust_speed', clipId: 'clip-1', speed: 1.25 });
    expect(applyTransitionCommand('a', 'b', 'fade', 0.5)).toEqual({
      type: 'apply_transition',
      fromClipId: 'a',
      toClipId: 'b',
      transition: 'fade',
      duration: 0.5
    });
  });

  it('executes command batches through the shared command pipeline', () => {
    const next = executeTimelineCommands(makeTimeline(), [moveClipCommand('clip-1', 'video-1', 1), trimClipCommand('clip-1', 'right', 5)]);

    expect(next.tracks[0].clips[0]).toMatchObject({ id: 'clip-1', start: 1, duration: 4 });
  });
});
