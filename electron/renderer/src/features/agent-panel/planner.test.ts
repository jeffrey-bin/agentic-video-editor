import { describe, expect, it } from 'vitest';
import { createPlanDiff } from './diff';
import { MockPlannerProvider } from './mock-provider';
import { validateAgentEditPlan } from './edit-operation-schema';
import type { AgentEditContext } from './llm-provider';
import type { Project } from '../project/types';

const project: Project = {
  id: 'project-1',
  name: 'Test',
  version: 1,
  createdAt: '2026-04-26T00:00:00.000Z',
  updatedAt: '2026-04-26T00:00:00.000Z',
  assets: [{ id: 'asset-1', type: 'video', name: 'clip.mp4', originalPath: '/tmp/clip.mp4', duration: 8 }],
  timeline: {
    duration: 8,
    fps: 30,
    tracks: [
      {
        id: 'v1',
        type: 'video',
        name: 'Video',
        clips: [{ id: 'clip-1', assetId: 'asset-1', type: 'video', start: 0, duration: 8, sourceStart: 0 }]
      },
      { id: 'c1', type: 'caption', name: 'Captions', clips: [] }
    ]
  }
};

const context = (prompt: string): AgentEditContext => ({
  userPrompt: prompt,
  projectSummary: {
    duration: project.timeline.duration,
    assetCount: project.assets.length,
    tracks: project.timeline.tracks.map((track) => ({ id: track.id, type: track.type, clipCount: track.clips.length }))
  },
  timeline: project.timeline,
  selectedClipId: 'clip-1',
  playheadTime: 3
});

describe('agent edit planning', () => {
  it('mock provider returns structured captions without mutating the timeline', async () => {
    const provider = new MockPlannerProvider();
    const plan = await provider.plan(context('Add a title caption for the first 3 seconds'));
    const validated = validateAgentEditPlan(plan, project.timeline);

    expect(validated.operations[0]).toMatchObject({ type: 'add_caption', trackId: 'c1', duration: 3 });
    expect(project.timeline.tracks[1].clips).toHaveLength(0);
  });

  it('rejects operations that reference missing tracks', () => {
    expect(() =>
      validateAgentEditPlan(
        {
          title: 'Bad plan',
          rationale: 'Invalid target',
          operations: [{ type: 'add_caption', trackId: 'missing', start: 0, duration: 1, text: 'Nope' }]
        },
        project.timeline
      )
    ).toThrow(/track/i);
  });

  it('creates a before and after diff for approval', async () => {
    const provider = new MockPlannerProvider();
    const plan = await provider.plan(context('Add a title caption for the first 3 seconds'));
    const diff = createPlanDiff(project, plan);

    expect(diff.before.clipCount).toBe(1);
    expect(diff.after.clipCount).toBe(2);
    expect(diff.operationSummaries[0]).toContain('Add caption');
  });
});
