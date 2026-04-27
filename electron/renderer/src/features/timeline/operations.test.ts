import { describe, expect, it } from 'vitest';
import { addTimelineTrack, applyEditOperation, applyEditOperations, deleteTimelineTrack } from './operations';
import { resolveVisibleClips } from './resolver';
import type { Timeline } from '../project/types';

const baseTimeline = (): Timeline => ({
  duration: 12,
  fps: 30,
  tracks: [
    {
      id: 'v1',
      type: 'video',
      name: 'Video',
      clips: [
        {
          id: 'clip-1',
          assetId: 'asset-1',
          type: 'video',
          start: 0,
          duration: 10,
          sourceStart: 2,
          sourceDuration: 10
        }
      ]
    },
    { id: 'c1', type: 'caption', name: 'Captions', clips: [] }
  ]
});

describe('timeline operations', () => {
  it('trims a clip from the left while preserving source timing', () => {
    const timeline = applyEditOperation(baseTimeline(), {
      type: 'trim_clip',
      clipId: 'clip-1',
      side: 'left',
      time: 3
    });

    const clip = timeline.tracks[0].clips[0];
    expect(clip.start).toBe(3);
    expect(clip.duration).toBe(7);
    expect(clip.sourceStart).toBe(5);
  });

  it('splits a clip at the playhead into two source-contiguous clips', () => {
    const timeline = applyEditOperation(baseTimeline(), {
      type: 'split_clip',
      clipId: 'clip-1',
      time: 4
    });

    expect(timeline.tracks[0].clips).toHaveLength(2);
    expect(timeline.tracks[0].clips[0]).toMatchObject({
      id: 'clip-1',
      start: 0,
      duration: 4,
      sourceStart: 2
    });
    expect(timeline.tracks[0].clips[1]).toMatchObject({
      start: 4,
      duration: 6,
      sourceStart: 6
    });
  });

  it('rejects trims that would make a clip too short', () => {
    expect(() =>
      applyEditOperation(baseTimeline(), {
        type: 'trim_clip',
        clipId: 'clip-1',
        side: 'right',
        time: 0.01
      })
    ).toThrow(/minimum duration/i);
  });

  it('adds captions through operations and resolves visible clips by timeline time', () => {
    const timeline = applyEditOperations(baseTimeline(), [
      { type: 'add_caption', trackId: 'c1', start: 1, duration: 3, text: 'Opening title' }
    ]);

    const visible = resolveVisibleClips(timeline, 2.5);
    expect(visible.video[0].clip.id).toBe('clip-1');
    expect(visible.video[0].sourceTime).toBe(4.5);
    expect(visible.captions[0].text).toBe('Opening title');
  });

  it('extends timeline duration to the moved clip end', () => {
    const timeline = applyEditOperation(
      {
        ...baseTimeline(),
        duration: 30,
        tracks: [
          {
            id: 'v1',
            type: 'video',
            name: 'Video',
            clips: [
              {
                id: 'clip-1',
                assetId: 'asset-1',
                type: 'video',
                start: 0,
                duration: 30,
                sourceStart: 0,
                sourceDuration: 30
              }
            ]
          },
          { id: 'c1', type: 'caption', name: 'Captions', clips: [] }
        ]
      },
      { type: 'move_clip', clipId: 'clip-1', toTrackId: 'v1', start: 3 }
    );

    expect(timeline.tracks[0].clips[0].start).toBe(3);
    expect(timeline.duration).toBe(33);
  });

  it('shrinks timeline duration after deleting the last long clip', () => {
    const timeline = applyEditOperation(
      {
        ...baseTimeline(),
        duration: 33,
        tracks: [
          {
            id: 'v1',
            type: 'video',
            name: 'Video',
            clips: [
              { id: 'clip-1', assetId: 'asset-1', type: 'video', start: 3, duration: 30, sourceStart: 0, sourceDuration: 30 },
              { id: 'clip-2', assetId: 'asset-2', type: 'video', start: 0, duration: 5, sourceStart: 0, sourceDuration: 5 }
            ]
          },
          { id: 'c1', type: 'caption', name: 'Captions', clips: [] }
        ]
      },
      { type: 'delete_clip', clipId: 'clip-1' }
    );

    expect(timeline.duration).toBe(5);
  });

  it('adds and deletes extra video tracks without removing the final track of a type', () => {
    const withTrack = addTimelineTrack(baseTimeline(), 'video', 'Video 2');
    expect(withTrack.tracks.filter((track) => track.type === 'video')).toHaveLength(2);

    const deleted = deleteTimelineTrack(withTrack, withTrack.tracks.find((track) => track.name === 'Video 2')!.id);
    expect(deleted.tracks.filter((track) => track.type === 'video')).toHaveLength(1);

    expect(() => deleteTimelineTrack(deleted, 'v1')).toThrow(/last video track/i);
  });
});
