import { describe, expect, it } from 'vitest';
import { MockPlannerProvider } from '../../electron/renderer/src/features/agent-panel/mock-provider';
import { planStructuredEdits } from '../../electron/renderer/src/features/agent-panel/planner';
import { createPlanDiff } from '../../electron/renderer/src/features/agent-panel/diff';
import { buildExportCommand } from '@shared/export/ffmpeg-filtergraph';
import { createEmptyProject } from '../../electron/renderer/src/features/project/migrations';
import { applyEditOperation } from '../../electron/renderer/src/features/timeline/operations';
import type { Project } from '@shared/project/types';

describe('MVP happy path without remote services', () => {
  it('imports a modeled asset, applies a mock AI caption after approval, and builds an export command', async () => {
    const empty = createEmptyProject('E2E dry run');
    const asset = {
      id: 'asset-1',
      type: 'video' as const,
      name: 'fixture.mp4',
      originalPath: '/tmp/fixture.mp4',
      duration: 6,
      width: 1280,
      height: 720,
      fps: 30,
      codec: 'avc',
      hasAudio: true
    };
    const videoTrack = empty.timeline.tracks.find((track) => track.type === 'video');
    expect(videoTrack).toBeTruthy();

    const project: Project = {
      ...empty,
      assets: [asset],
      timeline: applyEditOperation(empty.timeline, {
        type: 'insert_clip',
        trackId: videoTrack!.id,
        clip: {
          id: 'clip-1',
          type: 'video',
          assetId: asset.id,
          start: 0,
          duration: asset.duration,
          sourceStart: 0,
          sourceDuration: asset.duration
        }
      })
    };

    const provider = new MockPlannerProvider();
    const plan = await planStructuredEdits(provider, {
      userPrompt: 'Add a title caption for the first 3 seconds',
      projectSummary: {
        duration: project.timeline.duration,
        assetCount: 1,
        tracks: project.timeline.tracks.map((track) => ({ id: track.id, type: track.type, clipCount: track.clips.length }))
      },
      timeline: project.timeline,
      selectedClipId: 'clip-1',
      playheadTime: 0
    });

    const diff = createPlanDiff(project, plan);
    expect(diff.before.captionCount).toBe(0);
    expect(diff.after.captionCount).toBe(1);

    const approvedProject = { ...project, timeline: diff.afterTimeline };
    const command = buildExportCommand(approvedProject, {
      outputPath: '/tmp/out.mp4',
      subtitlePath: '/tmp/captions.srt',
      ffmpegPath: 'ffmpeg'
    });

    expect(command.display).toContain('ffmpeg');
    expect(command.subtitleText).toContain('Opening title');
  });
});
