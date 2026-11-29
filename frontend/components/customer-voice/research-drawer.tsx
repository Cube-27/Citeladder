import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import type {
  CustomerVoiceCadence,
  CustomerVoiceDepth,
  CustomerVoiceEstimate,
} from '@citeladder/contracts/customer-voice';
import { marketLabel } from '@citeladder/contracts/markets';

import { Absence } from '@/components/ui/absence';
import { Button } from '@/components/ui/button';
import { ChecklistField } from '@/components/ui/checklist-field';
import { Drawer } from '@/components/ui/drawer';
import { FactList } from '@/components/ui/facts';
import { Field } from '@/components/ui/field';
import { Notice, readErrorProps } from '@/components/ui/notice';
import { ShareSwatch } from '@/components/ui/share-bar';
import { StateBlock } from '@/components/ui/state-block';
import { SegmentedControl } from '@/components/ui/tabs';
import { TextLink } from '@/components/ui/text-link';
import {
  customerVoiceMutations,
  customerVoiceQueries,
  type CustomerVoiceChoice,
} from '@/lib/api/customer-voice';
import type { ProjectScope } from '@/lib/api/query-keys/scope';
import { PLANS_HREF } from '@/lib/billing/plan-limit';
import {
  GROUP_TONE,
  SOURCE_GROUPS,
  groupsOf,
  sourcesOf,
  type SourceGroup,
} from '@/lib/customer-voice/view';
import { useDisplayTimeZone } from '@/lib/display-timezone';
import { formatCount, formatDisplayDate } from '@/lib/format';
import { useProjectMarkets } from '@/lib/project/use-project-markets';

export type ResearchIntent =
  | Readonly<{ kind: 'run' }>
  | Readonly<{ kind: 'schedule'; cadence: CustomerVoiceCadence }>;

type Repeat = 'once' | CustomerVoiceCadence;

const DEPTHS = [
  { value: 'quick', label: 'Quick' },
  { value: 'standard', label: 'Standard' },
  { value: 'deep', label: 'Deep' },
] as const satisfies readonly { value: CustomerVoiceDepth; label: string }[];

const CADENCES = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
] as const satisfies readonly { value: CustomerVoiceCadence; label: string }[];

const REPEATS = [{ value: 'once', label: 'Once' }, ...CADENCES] as const satisfies readonly {
  value: Repeat;
  label: string;
}[];

type Picked = Readonly<{ depth: CustomerVoiceDepth; groups: readonly SourceGroup[] }>;

export function ResearchDrawer({
  scope,
  intent,
  onClose,
}: Readonly<{ scope: ProjectScope; intent: ResearchIntent | null; onClose: () => void }>) {
  const start = useMutation(customerVoiceMutations.start(scope));
  const schedule = useMutation(customerVoiceMutations.schedule(scope));
  const research = useResearchChoice(scope, intent !== null);
  const [repeatPick, setRepeat] = useState<Repeat | null>(null);
  const scheduling = intent?.kind === 'schedule';
  const repeat = repeatPick ?? (intent?.kind === 'schedule' ? intent.cadence : 'once');
  const pending = scheduling ? schedule : start;
  const { choice, estimate } = research;
  const short = estimate ? estimate.balance !== null && estimate.credits > estimate.balance : false;
  const ready = choice !== null && choice.sources.length > 0 && estimate !== undefined;
  const close = () => {
    start.reset();
    schedule.reset();
    research.reset();
    setRepeat(null);
    onClose();
  };
  const confirm = () => {
    if (!choice) return;
    const request = { depth: choice.depth, sources: [...choice.sources] };
    if (scheduling && repeat !== 'once')
      schedule.mutate({ cadence: repeat, ...request }, { onSuccess: close });
    else start.mutate({ repeat, ...request }, { onSuccess: close });
  };
  return (
    <Drawer
      open={intent !== null}
      onOpenChange={(next) => (next ? undefined : close())}
      title={scheduling ? 'Schedule research' : 'Run research'}
      footer={
        <>
          <Button variant="quiet" onClick={close}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={!ready || short || research.unsettled}
            pending={pending.isPending}
            onClick={confirm}
          >
            {scheduling ? 'Save schedule' : 'Run research'}
          </Button>
        </>
      }
    >
      <Notice
        kind="mutation"
        error={pending.error}
        act={scheduling ? 'save the schedule' : 'start the research'}
      />
      {short ? (
        <Notice tone="warning" action={<TextLink href={PLANS_HREF}>See plans</TextLink>}>
          Not enough AI credits.
        </Notice>
      ) : null}
      <ResearchBody
        scope={scope}
        research={research}
        repeat={{ value: repeat, options: scheduling ? CADENCES : REPEATS, onChange: setRepeat }}
      />
    </Drawer>
  );
}

function useResearchChoice(scope: ProjectScope, open: boolean) {
  const defaults = useQuery({ ...customerVoiceQueries.estimate(scope, null), enabled: open });
  const [picked, setPicked] = useState<Picked | null>(null);
  const base = defaults.data;
  const chosen: Picked | null =
    picked ?? (base ? { depth: base.depth, groups: groupsOf(base.sources) } : null);
  const choice: CustomerVoiceChoice | null = chosen
    ? { depth: chosen.depth, sources: sourcesOf(chosen.groups) }
    : null;
  const narrowing = open && picked !== null && picked.groups.length > 0;
  const narrowed = useQuery({
    ...customerVoiceQueries.estimate(scope, choice),
    enabled: narrowing,
  });
  const narrowedEstimate = narrowing ? narrowed.data : undefined;
  return {
    defaults,
    chosen,
    choice,
    estimate: picked === null ? base : narrowedEstimate,
    unsettled: narrowing && (narrowed.isPlaceholderData || narrowed.isFetching),
    pick: setPicked,
    reset: () => setPicked(null),
  };
}

type Research = ReturnType<typeof useResearchChoice>;

function ResearchBody({
  scope,
  research,
  repeat,
}: Readonly<{
  scope: ProjectScope;
  research: Research;
  repeat: Readonly<{
    value: Repeat;
    options: readonly { value: Repeat; label: string }[];
    onChange: (repeat: Repeat) => void;
  }>;
}>) {
  const { defaults, chosen } = research;
  if (defaults.isError)
    return (
      <StateBlock
        kind="error"
        {...readErrorProps(defaults)}
        title="Couldn't load the estimate"
        fallback="The request failed or timed out."
      />
    );
  if (!chosen)
    return <StateBlock kind="loading" label="Loading estimate" shape={{ kind: 'facts' }} />;
  const toggle = (id: string) => {
    const group = SOURCE_GROUPS.find((each) => each.value === id);
    if (!group) return;
    const groups = chosen.groups.includes(group.value)
      ? chosen.groups.filter((each) => each !== group.value)
      : groupsOf(sourcesOf([...chosen.groups, group.value]));
    research.pick({ depth: chosen.depth, groups });
  };
  return (
    <>
      <ChecklistField
        label="Sources"
        items={SOURCE_GROUPS.map((group) => ({
          id: group.value,
          label: group.label,
          leading: <ShareSwatch tone={GROUP_TONE[group.value]} />,
          checked: chosen.groups.includes(group.value),
        }))}
        onToggle={toggle}
        note={chosen.groups.length ? undefined : 'Pick at least one source.'}
        empty={null}
      />
      <Field label="Depth">
        {(props) => (
          <SegmentedControl
            id={props.id}
            aria-describedby={props['aria-describedby']}
            ariaLabel="Depth"
            value={chosen.depth}
            options={DEPTHS}
            onChange={(depth) => research.pick({ depth, groups: chosen.groups })}
          />
        )}
      </Field>
      <Field label="Repeat">
        {(props) => (
          <SegmentedControl<Repeat>
            id={props.id}
            aria-describedby={props['aria-describedby']}
            ariaLabel="Repeat"
            value={repeat.value}
            options={repeat.options}
            onChange={repeat.onChange}
          />
        )}
      </Field>
      <EstimateFacts scope={scope} estimate={research.estimate ?? null} />
    </>
  );
}

function EstimateFacts({
  scope,
  estimate,
}: Readonly<{ scope: ProjectScope; estimate: CustomerVoiceEstimate | null }>) {
  const timeZone = useDisplayTimeZone();
  const markets = useProjectMarkets(scope.projectId, scope.workspaceId);
  const market = markets.find((each) => each.is_default) ?? markets[0];
  const reused = estimate?.reused_since
    ? `Pages reused since ${formatDisplayDate(estimate.reused_since, timeZone)}`
    : 'Pages reused';
  return (
    <FactList
      layout="ruled"
      label="Estimate"
      facts={[
        { label: 'Market', value: market ? marketLabel(market) : <Absence state="not_set" /> },
        {
          label: 'Searches',
          value: estimate ? formatCount(estimate.searches) : <Absence state="none" />,
        },
        {
          label: 'Pages read',
          value: estimate ? `Up to ${formatCount(estimate.pages_max)}` : <Absence state="none" />,
        },
        {
          key: 'reused',
          label: reused,
          value: estimate ? formatCount(estimate.reused_pages) : <Absence state="none" />,
        },
        {
          label: 'AI credits',
          value: estimate ? formatCount(estimate.credits) : <Absence state="none" />,
        },
        {
          label: 'Balance',
          value:
            estimate?.balance == null ? (
              <Absence state="not_applicable" />
            ) : (
              formatCount(estimate.balance)
            ),
        },
      ]}
    />
  );
}
