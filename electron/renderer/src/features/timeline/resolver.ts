import type { Clip, Timeline } from '../project/types';

export type VisibleVideoClip = {
  clip: Clip;
  trackId: string;
  sourceTime: number;
};

export type VisibleClipResolution = {
  video: VisibleVideoClip[];
  audio: VisibleVideoClip[];
  overlays: VisibleVideoClip[];
  captions: Clip[];
};

const isActiveAt = (clip: Clip, time: number): boolean => time >= clip.start && time < clip.start + clip.duration;

const sourceTimeFor = (clip: Clip, time: number): number => {
  const speed = clip.speed ?? 1;
  return (clip.sourceStart ?? 0) + (time - clip.start) * speed;
};

export const resolveVisibleClips = (timeline: Timeline, time: number): VisibleClipResolution => {
  const resolution: VisibleClipResolution = {
    video: [],
    audio: [],
    overlays: [],
    captions: []
  };

  for (const track of timeline.tracks) {
    if (track.muted) continue;

    for (const clip of track.clips) {
      if (!isActiveAt(clip, time)) continue;

      if (clip.type === 'caption') {
        resolution.captions.push(clip);
        continue;
      }

      const visibleClip = { clip, trackId: track.id, sourceTime: sourceTimeFor(clip, time) };
      if (clip.type === 'video') resolution.video.push(visibleClip);
      if (clip.type === 'audio') resolution.audio.push(visibleClip);
      if (clip.type === 'overlay') resolution.overlays.push(visibleClip);
    }
  }

  return resolution;
};
