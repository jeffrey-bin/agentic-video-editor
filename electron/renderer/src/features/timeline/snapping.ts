import type { Clip, Timeline } from '../project/types';

export type SnapCandidate = {
  time: number;
  reason: 'zero' | 'playhead' | 'clip-edge';
};

export const collectSnapCandidates = (timeline: Timeline, playheadTime: number): SnapCandidate[] => {
  const candidates: SnapCandidate[] = [
    { time: 0, reason: 'zero' },
    { time: playheadTime, reason: 'playhead' }
  ];

  for (const track of timeline.tracks) {
    for (const clip of track.clips) {
      candidates.push({ time: clip.start, reason: 'clip-edge' });
      candidates.push({ time: clip.start + clip.duration, reason: 'clip-edge' });
    }
  }

  return candidates;
};

export const snapTime = (time: number, candidates: SnapCandidate[], thresholdSeconds = 0.1): number => {
  const nearest = candidates
    .map((candidate) => ({ ...candidate, distance: Math.abs(candidate.time - time) }))
    .sort((a, b) => a.distance - b.distance)[0];

  return nearest && nearest.distance <= thresholdSeconds ? nearest.time : Math.max(0, time);
};

export const timeToPixels = (time: number, pixelsPerSecond: number): number => time * pixelsPerSecond;
export const pixelsToTime = (pixels: number, pixelsPerSecond: number): number => pixels / pixelsPerSecond;

export const getClipBounds = (clip: Clip, pixelsPerSecond: number) => ({
  left: timeToPixels(clip.start, pixelsPerSecond),
  width: Math.max(1, timeToPixels(clip.duration, pixelsPerSecond))
});
