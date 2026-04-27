import type { Clip, EditOperation, Timeline, Track } from '../project/types';

const MIN_CLIP_DURATION = 0.05;

const cloneTimeline = (timeline: Timeline): Timeline => structuredClone(timeline);

const findTrack = (timeline: Timeline, trackId: string): Track => {
  const track = timeline.tracks.find((candidate) => candidate.id === trackId);
  if (!track) throw new Error(`Track not found: ${trackId}`);
  if (track.locked) throw new Error(`Track is locked: ${trackId}`);
  return track;
};

const findClip = (timeline: Timeline, clipId: string): { track: Track; clip: Clip; index: number } => {
  for (const track of timeline.tracks) {
    const index = track.clips.findIndex((clip) => clip.id === clipId);
    if (index !== -1) return { track, clip: track.clips[index], index };
  }

  throw new Error(`Clip not found: ${clipId}`);
};

const assertDuration = (duration: number): void => {
  if (duration < MIN_CLIP_DURATION) {
    throw new Error(`Clip duration must be at least the minimum duration of ${MIN_CLIP_DURATION}s.`);
  }
};

const nextSplitId = (clipId: string, timeline: Timeline): string => {
  let suffix = 1;
  let id = `${clipId}-split-${suffix}`;
  const ids = new Set(timeline.tracks.flatMap((track) => track.clips.map((clip) => clip.id)));
  while (ids.has(id)) {
    suffix += 1;
    id = `${clipId}-split-${suffix}`;
  }
  return id;
};

const sortTrackClips = (track: Track): void => {
  track.clips.sort((a, b) => a.start - b.start || a.id.localeCompare(b.id));
};

const recalculateDuration = (timeline: Timeline): void => {
  const lastClipEnd = Math.max(0, ...timeline.tracks.flatMap((track) => track.clips.map((clip) => clip.start + clip.duration)));
  timeline.duration = Number(lastClipEnd.toFixed(3));
};

const nextTrackId = (timeline: Timeline, type: Track['type']): string => {
  let suffix = timeline.tracks.filter((track) => track.type === type).length + 1;
  let id = `${type}-track-${suffix}`;
  const ids = new Set(timeline.tracks.map((track) => track.id));
  while (ids.has(id)) {
    suffix += 1;
    id = `${type}-track-${suffix}`;
  }
  return id;
};

export const addTimelineTrack = (timeline: Timeline, type: Track['type'], name?: string): Timeline => {
  const next = cloneTimeline(timeline);
  const trackNumber = next.tracks.filter((track) => track.type === type).length + 1;
  next.tracks.push({
    id: nextTrackId(next, type),
    type,
    name: name ?? `${type[0].toUpperCase()}${type.slice(1)} ${trackNumber}`,
    clips: []
  });
  return next;
};

export const deleteTimelineTrack = (timeline: Timeline, trackId: string): Timeline => {
  const next = cloneTimeline(timeline);
  const track = findTrack(next, trackId);
  const tracksOfType = next.tracks.filter((candidate) => candidate.type === track.type);
  if (tracksOfType.length <= 1) {
    throw new Error(`Cannot delete the last ${track.type} track.`);
  }

  next.tracks = next.tracks.filter((candidate) => candidate.id !== trackId);
  recalculateDuration(next);
  return next;
};

export const applyEditOperation = (timeline: Timeline, operation: EditOperation): Timeline => {
  const next = cloneTimeline(timeline);

  switch (operation.type) {
    case 'insert_clip': {
      const track = findTrack(next, operation.trackId);
      if (operation.clip.type !== track.type && !(track.type === 'caption' && operation.clip.type === 'caption')) {
        throw new Error(`Clip type ${operation.clip.type} cannot be inserted into ${track.type} track.`);
      }
      assertDuration(operation.clip.duration);
      track.clips.push({ ...operation.clip, start: Math.max(0, operation.clip.start) });
      sortTrackClips(track);
      break;
    }

    case 'add_caption': {
      const track = findTrack(next, operation.trackId);
      if (track.type !== 'caption') throw new Error(`Track ${track.id} is not a caption track.`);
      assertDuration(operation.duration);
      track.clips.push({
        id: `caption-${crypto.randomUUID()}`,
        type: 'caption',
        start: operation.start,
        duration: operation.duration,
        text: operation.text,
        style: operation.style
      });
      sortTrackClips(track);
      break;
    }

    case 'trim_clip': {
      const { clip } = findClip(next, operation.clipId);
      if (operation.side === 'left') {
        if (operation.time <= clip.start) break;
        if (operation.time >= clip.start + clip.duration) throw new Error('Left trim is outside clip bounds.');
        const delta = operation.time - clip.start;
        const duration = clip.duration - delta;
        assertDuration(duration);
        clip.start = Number(operation.time.toFixed(3));
        clip.duration = Number(duration.toFixed(3));
        clip.sourceStart = Number(((clip.sourceStart ?? 0) + delta).toFixed(3));
        clip.sourceDuration = clip.sourceDuration ? Number((clip.sourceDuration - delta).toFixed(3)) : clip.sourceDuration;
      } else {
        if (operation.time <= clip.start) throw new Error('Right trim is outside clip bounds.');
        const duration = Math.min(operation.time - clip.start, clip.sourceDuration ?? Number.POSITIVE_INFINITY);
        assertDuration(duration);
        clip.duration = Number(duration.toFixed(3));
        clip.sourceDuration = clip.sourceDuration ? Number(duration.toFixed(3)) : clip.sourceDuration;
      }
      break;
    }

    case 'split_clip': {
      const { track, clip, index } = findClip(next, operation.clipId);
      if (operation.time <= clip.start || operation.time >= clip.start + clip.duration) {
        throw new Error('Split time must be inside clip bounds.');
      }
      const leftDuration = Number((operation.time - clip.start).toFixed(3));
      const rightDuration = Number((clip.duration - leftDuration).toFixed(3));
      assertDuration(leftDuration);
      assertDuration(rightDuration);
      const rightClip: Clip = {
        ...clip,
        id: nextSplitId(clip.id, next),
        start: Number(operation.time.toFixed(3)),
        duration: rightDuration,
        sourceStart: Number(((clip.sourceStart ?? 0) + leftDuration).toFixed(3)),
        sourceDuration: clip.sourceDuration ? Number((clip.sourceDuration - leftDuration).toFixed(3)) : clip.sourceDuration
      };
      clip.duration = leftDuration;
      clip.sourceDuration = clip.sourceDuration ? leftDuration : clip.sourceDuration;
      track.clips.splice(index + 1, 0, rightClip);
      sortTrackClips(track);
      break;
    }

    case 'move_clip': {
      const { track, clip, index } = findClip(next, operation.clipId);
      const toTrack = findTrack(next, operation.toTrackId);
      if (toTrack.type !== clip.type) throw new Error(`Cannot move ${clip.type} clip to ${toTrack.type} track.`);
      track.clips.splice(index, 1);
      toTrack.clips.push({ ...clip, start: Math.max(0, Number(operation.start.toFixed(3))) });
      sortTrackClips(toTrack);
      break;
    }

    case 'delete_clip': {
      const { track, index } = findClip(next, operation.clipId);
      track.clips.splice(index, 1);
      break;
    }

    case 'adjust_speed': {
      const { clip } = findClip(next, operation.clipId);
      if (operation.speed <= 0) throw new Error('Speed must be positive.');
      clip.speed = operation.speed;
      break;
    }

    case 'apply_transition': {
      const from = findClip(next, operation.fromClipId).clip;
      const to = findClip(next, operation.toClipId).clip;
      if (operation.duration <= 0 || operation.duration > Math.min(from.duration, to.duration)) {
        throw new Error('Transition duration must fit inside both clips.');
      }
      from.style = { ...from.style, outTransition: operation.transition, transitionDuration: operation.duration };
      to.style = { ...to.style, inTransition: operation.transition, transitionDuration: operation.duration };
      break;
    }

    default: {
      const exhaustive: never = operation;
      throw new Error(`Unsupported operation ${(exhaustive as EditOperation).type}`);
    }
  }

  recalculateDuration(next);
  return next;
};

export const applyEditOperations = (timeline: Timeline, operations: EditOperation[]): Timeline =>
  operations.reduce((current, operation) => applyEditOperation(current, operation), timeline);
