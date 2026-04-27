import type { AgentEditContext, PlannerProvider } from './llm-provider';
import type { AgentEditPlan, Track } from '../project/types';

const findTrack = (tracks: Track[], type: Track['type']) => tracks.find((track) => track.type === type);

export class MockPlannerProvider implements PlannerProvider {
  readonly mode = 'mock' as const;

  async plan(context: AgentEditContext): Promise<AgentEditPlan> {
    const prompt = context.userPrompt.toLowerCase();
    const captionTrack = findTrack(context.timeline.tracks, 'caption');
    const videoTrack = findTrack(context.timeline.tracks, 'video');
    const selectedClip = context.selectedClipId
      ? context.timeline.tracks.flatMap((track) => track.clips).find((clip) => clip.id === context.selectedClipId)
      : videoTrack?.clips[0];

    if ((prompt.includes('caption') || prompt.includes('title') || prompt.includes('subtitle')) && captionTrack) {
      const duration =
        prompt.includes('first 3') || prompt.includes('3 seconds') ? 3 : Math.min(4, Math.max(2, context.timeline.duration / 5));
      return {
        title: 'Add opening caption',
        rationale: 'The mock planner maps title/caption prompts to a safe add_caption operation for review.',
        operations: [
          {
            type: 'add_caption',
            trackId: captionTrack.id,
            start: 0,
            duration,
            text: prompt.includes('subtitle') ? 'Subtitle placeholder from mock planner' : 'Opening title'
          }
        ],
        warnings: ['Mock planner used; no remote model or media understanding was required.']
      };
    }

    if (prompt.includes('split') && selectedClip) {
      const time =
        context.playheadTime && context.playheadTime > selectedClip.start
          ? context.playheadTime
          : selectedClip.start + selectedClip.duration / 2;
      return {
        title: 'Split selected clip',
        rationale: 'The prompt requested a split, so the mock planner proposes a split at the current playhead.',
        operations: [{ type: 'split_clip', clipId: selectedClip.id, time }],
        warnings: ['Review the split point before applying.']
      };
    }

    if ((prompt.includes('highlight') || prompt.includes('cut')) && selectedClip) {
      const targetDuration = Math.min(15, selectedClip.duration);
      return {
        title: 'Create a short highlight',
        rationale: 'The mock planner trims the selected clip to a conservative highlight window.',
        operations: [{ type: 'trim_clip', clipId: selectedClip.id, side: 'right', time: selectedClip.start + targetDuration }],
        warnings: ['Mock mode cannot detect the most interesting moment; it preserves the opening segment.']
      };
    }

    if (captionTrack) {
      return {
        title: 'Add review marker caption',
        rationale: 'The mock planner defaults to a visible, reversible caption operation.',
        operations: [
          {
            type: 'add_caption',
            trackId: captionTrack.id,
            start: context.playheadTime ?? 0,
            duration: 3,
            text: 'AI edit preview'
          }
        ],
        warnings: ['The mock provider is deterministic and safe for offline demos.']
      };
    }

    throw new Error('No caption track is available for mock planning.');
  }
}
