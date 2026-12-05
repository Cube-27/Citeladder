import { useMutation, useQuery } from '@tanstack/react-query';

import type {
  CustomerVoiceCadence,
  CustomerVoiceSchedule,
} from '@citeladder/contracts/customer-voice';

import type { SchedulePlan } from '@/components/customer-voice/research-drawer';
import { JoinMark } from '@/components/ui/joined';
import { Absence } from '@/components/ui/absence';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { DisplayTime } from '@/components/ui/display-time';
import { Inline } from '@/components/ui/layout';
import { readErrorProps } from '@/components/ui/notice';
import { Select } from '@/components/ui/select';
import { StateBlock } from '@/components/ui/state-block';
import { StatusMark } from '@/components/ui/status-mark';
import { TableCell, TableRow, TableTime } from '@/components/ui/table';
import { useToast } from '@/components/ui/toast';
import { Text } from '@/components/ui/typography';
import { customerVoiceMutations, customerVoiceQueries } from '@/lib/api/customer-voice';
import { mutationNoticeForError } from '@/lib/api/mutation-notice';
import type { ProjectScope } from '@/lib/api/query-keys/scope';
import { RUN_STATUS, sourcesLabel } from '@/lib/customer-voice/view';
import { useWorkspaceCapability } from '@/lib/project/project-scope';

type Repeat = 'off' | CustomerVoiceCadence;

const REPEATS = [
  { value: 'off', label: 'Repeat: Off' },
  { value: 'monthly', label: 'Repeat: Monthly' },
  { value: 'quarterly', label: 'Repeat: Quarterly' },
] as const satisfies readonly { value: Repeat; label: string }[];

const COLUMNS: readonly DataTableColumn[] = [
  { key: 'started', label: 'Started', kind: 'date', width: 'stamp' },
  { key: 'sources', label: 'Sources' },
  { key: 'pages', label: 'Pages', kind: 'number', width: 'shortMetric' },
  { key: 'objections', label: 'Objections', kind: 'number', width: 'metric' },
  { key: 'new', label: 'New', kind: 'number', width: 'shortMetric' },
  { key: 'credits', label: 'Credits', kind: 'number', width: 'shortMetric' },
  { key: 'status', label: 'Status', kind: 'status' },
];

const repeatOf = (schedule: CustomerVoiceSchedule | null): Repeat =>
  schedule?.enabled ? schedule.cadence : 'off';

export function RunsTable({
  scope,
  onSchedule,
}: Readonly<{ scope: ProjectScope; onSchedule: (plan: SchedulePlan) => void }>) {
  const runs = useQuery(customerVoiceQueries.runs(scope));
  if (runs.isPending)
    return <StateBlock kind="loading" label="Loading runs" shape={{ kind: 'table', columns: 7 }} />;
  if (runs.isError)
    return (
      <StateBlock
        kind="error"
        {...readErrorProps(runs)}
        title="Couldn't load research runs"
        fallback="The request failed or timed out."
      />
    );
  const { schedule } = runs.data;
  return (
    <DataTable
      paging={{ noun: 'runs' }}
      title="Research runs"
      columns={COLUMNS}
      actions={
        <Inline gap="tight">
          <ScheduleStatus schedule={schedule} />
          <RepeatSelect scope={scope} schedule={schedule} onSchedule={onSchedule} />
        </Inline>
      }
      state={
        runs.data.runs.length ? undefined : { kind: 'empty', inline: true, message: 'No runs yet.' }
      }
    >
      {runs.data.runs.map((run) => (
        <TableRow key={run.id}>
          <TableCell>
            <TableTime value={run.created_at} />
          </TableCell>
          <TableCell>{sourcesLabel(run.sources)}</TableCell>
          <TableCell numeric>{run.pages_read}</TableCell>
          <TableCell numeric>{run.objections}</TableCell>
          <TableCell numeric>{run.new_objections}</TableCell>
          <TableCell numeric>
            {run.credits_charged === null ? <Absence state="not_measured" /> : run.credits_charged}
          </TableCell>
          <TableCell>
            <StatusMark variant="run-status" value={RUN_STATUS[run.status].value}>
              {RUN_STATUS[run.status].label}
            </StatusMark>
          </TableCell>
        </TableRow>
      ))}
    </DataTable>
  );
}

const OUTCOME_NOTE = {
  created: null,
  customer_voice_run_active: 'Skipped: run active',
  ai_credits_exhausted: 'Skipped: no credits',
  failed: 'Start failed, retrying',
} as const satisfies Record<NonNullable<CustomerVoiceSchedule['last_outcome']>, string | null>;

function outcomeNote(schedule: CustomerVoiceSchedule) {
  if (!schedule.last_outcome) return null;
  if (schedule.last_outcome === 'failed' && !schedule.enabled) return 'Off after failures';
  return schedule.enabled ? OUTCOME_NOTE[schedule.last_outcome] : null;
}

function ScheduleStatus({ schedule }: Readonly<{ schedule: CustomerVoiceSchedule | null }>) {
  if (!schedule) return null;
  const next = schedule.enabled ? schedule.next_run_at : null;
  const note = outcomeNote(schedule);
  if (!next && !note) return null;
  return (
    <Text variant="caption">
      {next ? (
        <>
          Next run <DisplayTime value={next} dateOnly />
        </>
      ) : null}
      {next && note ? <JoinMark /> : null}
      {note}
    </Text>
  );
}

function RepeatSelect({
  scope,
  schedule,
  onSchedule,
}: Readonly<{
  scope: ProjectScope;
  schedule: CustomerVoiceSchedule | null;
  onSchedule: (plan: SchedulePlan) => void;
}>) {
  const { notify } = useToast();
  const mayWrite = useWorkspaceCapability('write');
  const save = useMutation(customerVoiceMutations.schedule(scope));
  return (
    <Select<Repeat>
      ariaLabel="Repeat"
      value={repeatOf(schedule)}
      options={REPEATS}
      disabled={!mayWrite || save.isPending}
      onValueChange={(next) => {
        if (next !== 'off') return onSchedule({ cadence: next, current: schedule });
        if (!schedule) return;
        save.mutate(
          { cadence: null, depth: schedule.depth, sources: schedule.sources },
          {
            onError: (error) =>
              notify(
                "Couldn't save the schedule",
                mutationNoticeForError(error, { action: 'save the schedule' }).message,
                { tone: 'negative' },
              ),
          },
        );
      }}
    />
  );
}
