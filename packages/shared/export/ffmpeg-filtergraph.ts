import type { Clip, ExportOptions, Project } from '../project/types';

export type ExportCommand = {
  executable: string;
  args: string[];
  display: string;
  outputPath: string;
  subtitleText?: string;
  limitations: string[];
};

type BuildOptions = ExportOptions & {
  outputPath: string;
  subtitlePath?: string;
  ffmpegPath?: string;
};

const seconds = (value: number): string => value.toFixed(3);

const escapeFilterPath = (path: string): string => path.replaceAll('\\', '\\\\').replaceAll(':', '\\:').replaceAll("'", "\\'");

const formatSrtTime = (time: number): string => {
  const clamped = Math.max(0, time);
  const hours = Math.floor(clamped / 3600);
  const minutes = Math.floor((clamped % 3600) / 60);
  const secondsWhole = Math.floor(clamped % 60);
  const millis = Math.round((clamped - Math.floor(clamped)) * 1000);
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secondsWhole).padStart(2, '0')},${String(millis).padStart(3, '0')}`;
};

export const buildSrt = (captions: Clip[]): string =>
  captions
    .filter((clip) => clip.type === 'caption' && clip.text)
    .sort((a, b) => a.start - b.start)
    .map((caption, index) => {
      const start = formatSrtTime(caption.start);
      const end = formatSrtTime(caption.start + caption.duration);
      return `${index + 1}\n${start} --> ${end}\n${caption.text}\n`;
    })
    .join('\n');

export const buildExportCommand = (project: Project, options: BuildOptions): ExportCommand => {
  const limitations: string[] = [];
  const videoTrack = project.timeline.tracks.find((track) => track.type === 'video');
  const captionTrack = project.timeline.tracks.find((track) => track.type === 'caption');
  const videoClips = (videoTrack?.clips ?? []).filter((clip) => clip.type === 'video');
  const captions = (captionTrack?.clips ?? []).filter((clip) => clip.type === 'caption');

  if (videoClips.length === 0) throw new Error('Export requires one video clip.');
  if (videoClips.length > 1) limitations.push('MVP export supports the first video clip only; additional video clips are ignored.');

  const clip = videoClips[0];
  const asset = project.assets.find((candidate) => candidate.id === clip.assetId);
  if (!asset) throw new Error(`Export asset not found for clip ${clip.id}.`);

  const rangeStart = options.rangeStart ?? clip.start;
  const rangeEnd = options.rangeEnd ?? clip.start + clip.duration;
  const relativeStart = Math.max(0, rangeStart - clip.start);
  const duration = Math.max(0.01, Math.min(clip.duration - relativeStart, rangeEnd - rangeStart));
  const sourceStart = (clip.sourceStart ?? 0) + relativeStart;

  const args = ['-y', '-ss', seconds(sourceStart), '-t', seconds(duration), '-i', asset.originalPath];
  const subtitleText = captions.length > 0 ? buildSrt(captions) : undefined;

  if (subtitleText && options.subtitlePath) {
    args.push('-vf', `subtitles='${escapeFilterPath(options.subtitlePath)}'`);
  } else if (subtitleText) {
    limitations.push('Caption burn-in requires a subtitlePath; command was generated without subtitle filter.');
  }

  args.push('-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-movflags', '+faststart', options.outputPath);

  const executable = options.ffmpegPath ?? 'ffmpeg';
  const display = [executable, ...args.map((arg) => (arg.includes(' ') ? JSON.stringify(arg) : arg))].join(' ');

  return {
    executable,
    args,
    display,
    outputPath: options.outputPath,
    subtitleText,
    limitations
  };
};
