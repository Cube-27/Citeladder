import { useMutation } from '@tanstack/react-query';

import type { CustomerVoiceRun } from '@citeladder/contracts/customer-voice';

import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { StateBlock } from '@/components/ui/state-block';
import { useToast } from '@/components/ui/toast';
import { countMeter, WorkProgress } from '@/components/ui/work-progress';
import { customerVoiceMutations } from '@/lib/api/customer-voice';
import { humanizeApiError } from '@/lib/api/errors';
import type { ProjectScope } from '@/lib/api/query-keys/scope';
import { STAGE_COUNT, stageOf } from '@/lib/customer-voice/view';
import { useDisplayTimeZone } from '@/lib/display-timezone';
import { formatCount, formatDisplayDate } from '@/lib/format';
import { useWorkspaceCapability } from '@/lib/project/project-scope';

export function ResearchProgress({
  scope,
  run,
}: Readonly<{ scope: ProjectScope; run: CustomerVoiceRun }>) {
  const stage = stageOf(run);
  const pages = `${formatCount(run.pages_read)} of ${formatCount(run.pages_planned)} pages read`;
  const stepsDone = stage ? stage.number - 1 : 0;
  return (
    <WorkProgress
      label="Research progress"
      narration={stage ? `Step ${stage.number} of ${STAGE_COUNT} · ${stage.label}` : 'Queued'}
      meter={
        run.stage === 'reading'
          ? countMeter({ done: run.pages_read, total: run.pages_planned, label: pages })
          : countMeter({
              done: stepsDone,
              total: STAGE_COUNT,
              label: `${stepsDone} of ${STAGE_COUNT} steps done`,
            })
      }
      action={<CancelRun scope={scope} runId={run.id} />}
    />
  );
}

function CancelRun({ scope, runId }: Readonly<{ scope: ProjectScope; runId: string }>) {
  const { notify } = useToast();
  const mayWrite = useWorkspaceCapability('write');
  const cancel = useMutation(customerVoiceMutations.cancel(scope));
  if (!mayWrite) return null;
  return (
    <Button
      variant="quiet"
      pending={cancel.isPending}
      onClick={() =>
        cancel.mutate(runId, {
          onError: (error) =>
            notify("Couldn't cancel the research", humanizeApiError(error).message, {
              tone: 'negative',
            }),
        })
      }
    >
      Cancel
    </Button>
  );
}

export function RunOutcome({ run }: Readonly<{ run: CustomerVoiceRun | null }>) {
  const timeZone = useDisplayTimeZone();
  if (!run) return null;
  const started = formatDisplayDate(run.created_at, timeZone);
  return run.status === 'failed' ? (
    <Notice tone="negative">Research started {started} failed. Showing the previous run.</Notice>
  ) : (
    <Notice tone="info">Research started {started} was cancelled. Showing the previous run.</Notice>
  );
}

export function ResearchEmpty({
  failed,
  onRun,
}: Readonly<{ failed: CustomerVoiceRun | null; onRun: () => void }>) {
  const mayRun = useWorkspaceCapability('run');
  return (
    <StateBlock
      kind="empty"
      heading={heading(failed)}
      description="Reads review sites, forums and blogs for what customers say. Paid from AI credits."
      action={mayRun ? <Button onClick={onRun}>Run research</Button> : undefined}
    />
  );
}

function heading(failed: CustomerVoiceRun | null) {
  if (failed?.status === 'failed') return 'The last research run failed';
  if (failed?.status === 'cancelled') return 'The last research run was cancelled';
  return 'No customer research yet';
}
