import { useMemo, useState } from 'react';
import { Check, Loader2, RotateCcw, Sparkles, X } from 'lucide-react';
import { createPlanDiff, type PlanDiff } from './diff';
import { createPlannerProvider, planStructuredEdits } from './planner';
import { rendererErrorStore } from '@shared/observability/error-store';
import { rendererLogger } from '@shared/observability/logger';
import type { Project, Timeline } from '../project/types';

type Props = {
  project: Project;
  selectedClipId?: string;
  playheadTime: number;
  onApproveTimeline: (timeline: Timeline) => void;
};

export const AgentPanel = ({ project, selectedClipId, playheadTime, onApproveTimeline }: Props) => {
  const provider = useMemo(() => createPlannerProvider(), []);
  const [prompt, setPrompt] = useState('Add a title caption for the first 3 seconds');
  const [pending, setPending] = useState(false);
  const [diff, setDiff] = useState<PlanDiff | null>(null);

  const createPlan = async () => {
    const runId = crypto.randomUUID();
    setPending(true);
    rendererLogger.info('agent.plan.start', 'Planning structured edit operations.', { prompt }, runId);
    try {
      const plan = await planStructuredEdits(provider, {
        userPrompt: prompt,
        projectSummary: {
          duration: project.timeline.duration,
          assetCount: project.assets.length,
          tracks: project.timeline.tracks.map((track) => ({ id: track.id, type: track.type, clipCount: track.clips.length }))
        },
        timeline: project.timeline,
        selectedClipId,
        playheadTime
      });
      const nextDiff = createPlanDiff(project, plan);
      setDiff(nextDiff);
      rendererLogger.info(
        'agent.plan.done',
        'Structured edit plan ready for approval.',
        { title: plan.title, operations: plan.operations.length },
        runId
      );
    } catch (error) {
      rendererErrorStore.capture('agent', error, { prompt });
      rendererLogger.error('agent.plan.fail', error instanceof Error ? error.message : String(error), { prompt }, runId);
    } finally {
      setPending(false);
    }
  };

  const approve = () => {
    if (!diff) return;
    onApproveTimeline(diff.afterTimeline);
    rendererLogger.info('agent.apply', 'User approved AI edit plan.', { title: diff.plan.title, operations: diff.plan.operations.length });
    setDiff(null);
  };

  return (
    <section className="h-full min-h-0 overflow-auto p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="m-0 text-[15px]">AI Edit Plan</h2>
          <p className="mt-[3px] mb-0 text-xs leading-[1.35] text-[#899dac]">Mock provider outputs validated operations only.</p>
        </div>
        <Sparkles size={18} />
      </div>

      <textarea data-testid="agent-prompt" value={prompt} onChange={(event) => setPrompt(event.target.value)} rows={4} />
      <button
        className="mt-2.5 w-full border-[#3f7f72] bg-[#1b5f58] text-white"
        data-testid="generate-diff"
        onClick={() => void createPlan()}
        disabled={pending || project.assets.length === 0}
      >
        {pending ? <Loader2 className="animate-spin" size={16} /> : <Sparkles size={16} />}
        Generate preview diff
      </button>

      {diff ? (
        <div className="grid min-h-screen content-center place-items-center gap-2 bg-[#0a0f13] text-[#edf6ff]">
          <div>
            <strong className="block">{diff.plan.title}</strong>
            <span className="mt-[5px] block text-xs leading-[1.4] text-[#9badba]">{diff.plan.rationale}</span>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="rounded-md bg-[#121e26] px-2 py-1.5 text-xs text-[#aebfc9]">
              Clips <b>{diff.before.clipCount}</b> {'->'} <b>{diff.after.clipCount}</b>
            </span>
            <span className="rounded-md bg-[#121e26] px-2 py-1.5 text-xs text-[#aebfc9]">
              Captions <b>{diff.before.captionCount}</b> {'->'} <b>{diff.after.captionCount}</b>
            </span>
          </div>
          <ol className="mt-3 mb-0 list-decimal pl-5 text-xs leading-[1.6] text-[#d7e5ef]">
            {diff.operationSummaries.map((summary) => (
              <li key={summary}>{summary}</li>
            ))}
          </ol>
          {diff.plan.warnings?.map((warning) => (
            <p className="rounded-[7px] border border-[#ffb84d3d] bg-[#ffb84d14] p-2 text-xs leading-[1.4] text-[#ffd18a]" key={warning}>
              {warning}
            </p>
          ))}
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="border-[#3f7f72] bg-[#1b5f58] text-white" data-testid="approve-diff" onClick={approve}>
              <Check size={15} />
              Approve
            </button>
            <button onClick={() => setDiff(null)}>
              <X size={15} />
              Reject
            </button>
          </div>
        </div>
      ) : (
        <div className="grid min-h-[154px] content-center place-items-center gap-2 rounded-lg border border-dashed border-[#2b3a45] p-[18px] text-center text-[#91a6b5]">
          <RotateCcw size={18} />
          <span className="text-xs leading-[1.45]">Plans appear here first. Timeline state changes only after approval.</span>
        </div>
      )}
    </section>
  );
};
