import { describe, expect, it } from 'vitest';
import { buildExportCommand, buildSrt } from './ffmpeg-filtergraph';
import type { Project } from '../project/types';

const project: Project = {
  id: 'project-1',
  name: 'Export test',
  version: 1,
  createdAt: '2026-04-26T00:00:00.000Z',
  updatedAt: '2026-04-26T00:00:00.000Z',
  assets: [{ id: 'asset-1', type: 'video', name: 'source.mp4', originalPath: '/media/source.mp4', duration: 10 }],
  timeline: {
    duration: 10,
    fps: 30,
    tracks: [
      {
        id: 'v1',
        type: 'video',
        name: 'Video',
        clips: [{ id: 'clip-1', type: 'video', assetId: 'asset-1', start: 0, duration: 5, sourceStart: 2 }]
      },
      {
        id: 'c1',
        type: 'caption',
        name: 'Captions',
        clips: [{ id: 'cap-1', type: 'caption', start: 1, duration: 2, text: 'Hello export' }]
      }
    ]
  }
};

describe('ffmpeg export builder', () => {
  it('builds a single-source trim command with subtitle burn-in', () => {
    const command = buildExportCommand(project, {
      outputPath: '/exports/out.mp4',
      subtitlePath: '/tmp/captions.srt',
      ffmpegPath: 'ffmpeg'
    });

    expect(command.args).toContain('-ss');
    expect(command.args).toContain('2.000');
    expect(command.args).toContain('-t');
    expect(command.args).toContain('5.000');
    expect(command.args.join(' ')).toContain('subtitles=');
    expect(command.limitations).toEqual([]);
  });

  it('writes captions in SRT time format', () => {
    expect(buildSrt(project.timeline.tracks[1].clips)).toContain('00:00:01,000 --> 00:00:03,000');
  });
});
