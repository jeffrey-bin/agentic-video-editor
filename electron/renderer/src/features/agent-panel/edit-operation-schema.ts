import { agentEditPlanSchema } from '../project/schema';
import type { AgentEditPlan, Timeline } from '../project/types';

const allClipIds = (timeline: Timeline): Set<string> => new Set(timeline.tracks.flatMap((track) => track.clips.map((clip) => clip.id)));
const allTrackIds = (timeline: Timeline): Set<string> => new Set(timeline.tracks.map((track) => track.id));

export const validateAgentEditPlan = (plan: AgentEditPlan, timeline: Timeline): AgentEditPlan => {
  const validated = agentEditPlanSchema.parse(plan);
  const clipIds = allClipIds(timeline);
  const trackIds = allTrackIds(timeline);

  if (validated.operations.length > 12) {
    throw new Error('Agent plan has too many operations.');
  }

  for (const operation of validated.operations) {
    switch (operation.type) {
      case 'insert_clip':
      case 'add_caption':
        if (!trackIds.has(operation.trackId)) throw new Error(`Agent operation references missing track: ${operation.trackId}`);
        break;
      case 'trim_clip':
      case 'split_clip':
      case 'delete_clip':
      case 'adjust_speed':
        if (!clipIds.has(operation.clipId)) throw new Error(`Agent operation references missing clip: ${operation.clipId}`);
        break;
      case 'move_clip':
        if (!clipIds.has(operation.clipId)) throw new Error(`Agent operation references missing clip: ${operation.clipId}`);
        if (!trackIds.has(operation.toTrackId)) throw new Error(`Agent operation references missing track: ${operation.toTrackId}`);
        break;
      case 'apply_transition':
        if (!clipIds.has(operation.fromClipId) || !clipIds.has(operation.toClipId)) {
          throw new Error('Agent transition references missing clips.');
        }
        break;
    }
  }

  return validated;
};
