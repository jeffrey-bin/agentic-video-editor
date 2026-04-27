import type { AgentEditPlan, Timeline } from '../project/types';

export type AgentEditContext = {
  userPrompt: string;
  projectSummary: {
    duration: number;
    assetCount: number;
    tracks: Array<{ id: string; type: string; clipCount: number }>;
  };
  timeline: Timeline;
  selectedClipId?: string;
  playheadTime?: number;
};

export interface PlannerProvider {
  readonly mode: 'mock' | 'openai-compatible';
  plan(context: AgentEditContext): Promise<AgentEditPlan>;
}
