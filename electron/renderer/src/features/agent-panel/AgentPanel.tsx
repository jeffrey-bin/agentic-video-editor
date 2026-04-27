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
    <section className="panel agent-panel">
      <div className="panel-heading">
        <div>
          <h2>AI Edit Plan</h2>
          <p>Mock provider outputs validated operations only.</p>
        </div>
        <Sparkles size={18} />
      </div>

      <textarea data-testid="agent-prompt" value={prompt} onChange={(event) => setPrompt(event.target.value)} rows={4} />
      <button
        className="primary wide-button"
        data-testid="generate-diff"
        onClick={() => void createPlan()}
        disabled={pending || project.assets.length === 0}
      >
        {pending ? <Loader2 className="spin" size={16} /> : <Sparkles size={16} />}
        Generate preview diff
      </button>

      {diff ? (
        <div className="diff-card">
          <div className="diff-title">
            <strong>{diff.plan.title}</strong>
            <span>{diff.plan.rationale}</span>
          </div>
          <div className="diff-metrics">
            <span>
              Clips <b>{diff.before.clipCount}</b> {'->'} <b>{diff.after.clipCount}</b>
            </span>
            <span>
              Captions <b>{diff.before.captionCount}</b> {'->'} <b>{diff.after.captionCount}</b>
            </span>
          </div>
          <ol className="operation-list">
            {diff.operationSummaries.map((summary) => (
              <li key={summary}>{summary}</li>
            ))}
          </ol>
          {diff.plan.warnings?.map((warning) => (
            <p className="warning-copy" key={warning}>
              {warning}
            </p>
          ))}
          <div className="approval-row">
            <button className="primary" data-testid="approve-diff" onClick={approve}>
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
        <div className="hint-block">
          <RotateCcw size={18} />
          <span>Plans appear here first. Timeline state changes only after approval.</span>
        </div>
      )}
    </section>
  );
};
