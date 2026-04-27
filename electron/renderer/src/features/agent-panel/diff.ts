import { applyEditOperations } from '../timeline/operations';
import type { AgentEditPlan, EditOperation, Project, Timeline } from '../project/types';

export type TimelineSummary = {
  duration: number;
  trackCount: number;
  clipCount: number;
  captionCount: number;
};

export type PlanDiff = {
  plan: AgentEditPlan;
  before: TimelineSummary;
  after: TimelineSummary;
  afterTimeline: Timeline;
  operationSummaries: string[];
};

const summarize = (timeline: Timeline): TimelineSummary => {
  const clips = timeline.tracks.flatMap((track) => track.clips);
  return {
    duration: timeline.duration,
    trackCount: timeline.tracks.length,
    clipCount: clips.length,
    captionCount: clips.filter((clip) => clip.type === 'caption').length
  };
};

export const summarizeOperation = (operation: EditOperation): string => {
  switch (operation.type) {
    case 'insert_clip':
      return `Insert ${operation.clip.type} clip on ${operation.trackId}`;
    case 'trim_clip':
      return `Trim ${operation.side} side of ${operation.clipId} to ${operation.time.toFixed(2)}s`;
    case 'split_clip':
      return `Split ${operation.clipId} at ${operation.time.toFixed(2)}s`;
    case 'move_clip':
      return `Move ${operation.clipId} to ${operation.toTrackId} at ${operation.start.toFixed(2)}s`;
    case 'delete_clip':
      return `Delete ${operation.clipId}`;
    case 'add_caption':
      return `Add caption "${operation.text}" at ${operation.start.toFixed(2)}s`;
    case 'adjust_speed':
      return `Set ${operation.clipId} speed to ${operation.speed}x`;
    case 'apply_transition':
      return `Apply ${operation.transition} transition between ${operation.fromClipId} and ${operation.toClipId}`;
  }
};

export const createPlanDiff = (project: Project, plan: AgentEditPlan): PlanDiff => {
  const afterTimeline = applyEditOperations(project.timeline, plan.operations);

  return {
    plan,
    before: summarize(project.timeline),
    after: summarize(afterTimeline),
    afterTimeline,
    operationSummaries: plan.operations.map(summarizeOperation)
  };
};
