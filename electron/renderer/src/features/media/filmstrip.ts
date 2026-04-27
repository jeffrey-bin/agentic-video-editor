import type { Clip } from '../project/types';

export type FilmstripPlanInput = {
  sourceStart: number;
  sourceDuration: number;
  count: number;
};

export type ThumbnailCountInput = {
  clipWidth: number;
  thumbWidth?: number;
  min?: number;
  max?: number;
};

export const getThumbnailCountForClip = ({ clipWidth, thumbWidth = 128, min = 1, max = 16 }: ThumbnailCountInput): number => {
  if (clipWidth <= 0) return min;
  return Math.max(min, Math.min(max, Math.ceil(clipWidth / thumbWidth)));
};

export const getFilmstripTimestamps = ({ sourceStart, sourceDuration, count }: FilmstripPlanInput): number[] => {
  if (count <= 1) return [Number(sourceStart.toFixed(3))];
  const step = sourceDuration / (count - 1);

  return Array.from({ length: count }, (_, index) => Number((sourceStart + step * index).toFixed(3)));
};

export type FilmstripFrame = {
  timestamp: number;
  dataUrl: string;
};

export type ClipFilmstripCell = FilmstripFrame & {
  targetTimestamp: number;
};

export const buildClipFilmstripCells = (input: {
  clip: Clip;
  clipWidth: number;
  available: FilmstripFrame[];
  thumbWidth?: number;
}): ClipFilmstripCell[] => {
  const { clip, clipWidth, available, thumbWidth } = input;
  if (available.length === 0) return [];

  const count = getThumbnailCountForClip({ clipWidth, thumbWidth });
  const sourceStart = clip.sourceStart ?? 0;
  const sourceDuration = clip.sourceDuration ?? clip.duration;
  const targetTimestamps = getFilmstripTimestamps({
    sourceStart,
    sourceDuration: Math.max(0.001, sourceDuration),
    count
  });

  return targetTimestamps.map((targetTimestamp) => {
    const closest = available.reduce((best, candidate) =>
      Math.abs(candidate.timestamp - targetTimestamp) < Math.abs(best.timestamp - targetTimestamp) ? candidate : best
    );
    return {
      ...closest,
      targetTimestamp
    };
  });
};
