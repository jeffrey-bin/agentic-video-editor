import { validateAgentEditPlan } from './edit-operation-schema';
import { MockPlannerProvider } from './mock-provider';
import type { AgentEditContext, PlannerProvider } from './llm-provider';
import type { AgentEditPlan } from '../project/types';

export const createPlannerProvider = (): PlannerProvider => {
  return new MockPlannerProvider();
};

export const planStructuredEdits = async (provider: PlannerProvider, context: AgentEditContext): Promise<AgentEditPlan> => {
  const plan = await provider.plan(context);
  return validateAgentEditPlan(plan, context.timeline);
};
