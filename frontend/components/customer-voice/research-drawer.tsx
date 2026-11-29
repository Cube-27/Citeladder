import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import type {
  CustomerVoiceCadence,
  CustomerVoiceDepth,
  CustomerVoiceEstimate,
  CustomerVoiceMonths,
  CustomerVoiceSchedule,
} from '@citeladder/contracts/customer-voice';
import { marketLabel } from '@citeladder/contracts/markets';

import { SitesEditor } from '@/components/customer-voice/voice-sites';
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
import { formatCount } from '@/lib/format';
import { useProjectMarkets } from '@/lib/project/use-project-markets';

export type ResearchIntent =
  | Readonly<{ kind: 'run' }>
  | Readonly<{
      kind: 'schedule';
      cadence: CustomerVoiceCadence;
      current: CustomerVoiceSchedule | null;
    }>;

export type SchedulePlan = Omit<Extract<ResearchIntent, { kind: 'schedule' }>, 'kind'>;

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

const PERIODS = [
  { value: '1', label: '1 mo', months: 1 },
  { value: '3', label: '3 mo', months: 3 },
  { value: '6', label: '6 mo', months: 6 },
  { value: '12', label: '12 mo', months: 12 },
  { value: '24', label: '2 yr', months: 24 },
] as const satisfies readonly { value: string; label: string; months: CustomerVoiceMonths }[];

type PeriodValue = (typeof PERIODS)[number]['value'];

const DEFAULT_MONTHS = 12;

const periodValue = (months: CustomerVoiceMonths): PeriodValue => `${months}`;
const monthsOf = (value: PeriodValue) =>
  PERIODS.find((each) => each.value === value)?.months ?? DEFAULT_MONTHS;

const initialMonths = (intent: ResearchIntent | null): CustomerVoiceMonths =>
  intent?.kind === 'schedule' && intent.current ? intent.current.months : DEFAULT_MONTHS;

const MODE = {
  run: {
    title: 'Run research',
    confirm: 'Run research',
    act: 'start the research',
    repeats: REPEATS,
  },
  schedule: {
    title: 'Schedule research',
    confirm: 'Save schedule',
    act: 'save the schedule',
    repeats: CADENCES,
  },
} as const;

const creditsShort = (estimate: CustomerVoiceEstimate | undefined) =>
  estimate !== undefined && estimate.balance !== null && estimate.credits > estimate.balance;

const seedOf = (intent: ResearchIntent | null): Picked | null =>
  intent?.kind === 'schedule' && intent.current
    ? { depth: intent.current.depth, groups: groupsOf(intent.current.sources) }
    : null;

const initialRepeat = (intent: ResearchIntent | null): Repeat =>
  intent?.kind === 'schedule' ? intent.cadence : 'once';

type Picked = Readonly<{ depth: CustomerVoiceDepth; groups: readonly SourceGroup[] }>;

export function ResearchDrawer({
  scope,
  intent,
  onClose,
}: Readonly<{ scope: ProjectScope; intent: ResearchIntent | null; onClose: () => void }>) {
  const start = useMutation(customerVoiceMutations.start(scope));
  const schedule = useMutation(customerVoiceMutations.schedule(scope));
  const research = useResearchChoice(scope, intent !== null, seedOf(intent));
  const [repeatPick, setRepeat] = useState<Repeat | null>(null);
  const [monthsPick, setMonths] = useState<CustomerVoiceMonths | null>(null);
  const months = monthsPick ?? initialMonths(intent);
  const scheduling = intent?.kind === 'schedule';
  const mode = MODE[scheduling ? 'schedule' : 'run'];
  const repeat = repeatPick ?? initialRepeat(intent);
  const pending = scheduling ? schedule : start;
  const { choice, estimate } = research;
  const short = creditsShort(estimate);
  const blocked =
    !choice?.sources.length ||
    estimate === undefined ||
    (short && !scheduling) ||
    research.unsettled;
  const close = () => {
    start.reset();
    schedule.reset();
    research.reset();
    setRepeat(null);
    setMonths(null);
    onClose();
  };
  const confirm = () => {
    if (!choice) return;
    const request = { depth: choice.depth, sources: [...choice.sources], months };
    if (scheduling && repeat !== 'once')
      schedule.mutate({ cadence: repeat, ...request }, { onSuccess: close });
    else start.mutate({ repeat, ...request }, { onSuccess: close });
  };
  return (
    <Drawer
      open={intent !== null}
      onOpenChange={(next) => (next ? undefined : close())}
      title={mode.title}
      footer={
        <>
          <Button variant="quiet" onClick={close}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={blocked}
            pending={pending.isPending}
            onClick={confirm}
          >
            {mode.confirm}
          </Button>
        </>
      }
    >
      <Notice kind="mutation" error={pending.error} act={mode.act} />
      {short ? (
        <Notice tone="warning" action={<TextLink href={PLANS_HREF}>See plans</TextLink>}>
          Not enough AI credits.
        </Notice>
      ) : null}
      <ResearchBody
        scope={scope}
        research={research}
        repeat={{ value: repeat, options: mode.repeats, onChange: setRepeat }}
        period={{ value: months, onChange: setMonths }}
      />
    </Drawer>
  );
}

function useResearchChoice(scope: ProjectScope, open: boolean, seed: Picked | null) {
  const defaults = useQuery({ ...customerVoiceQueries.estimate(scope, null), enabled: open });
  const [picked, setPicked] = useState<Picked | null>(null);
  const base = defaults.data;
  const start = picked ?? seed;
  const chosen: Picked | null =
    start ?? (base ? { depth: base.depth, groups: groupsOf(base.sources) } : null);
  const choice: CustomerVoiceChoice | null = chosen
    ? { depth: chosen.depth, sources: sourcesOf(chosen.groups) }
    : null;
  const narrowing = open && start !== null && start.groups.length > 0;
  const narrowed = useQuery({
    ...customerVoiceQueries.estimate(scope, choice),
    enabled: narrowing,
  });
  const live = narrowing ? narrowed : null;
  return {
    defaults,
    chosen,
    choice,
    estimate: start === null ? base : live?.data,
    unsettled: live ? live.isPlaceholderData || live.isFetching : defaults.isFetching,
    live,
    pick: setPicked,
    reset: () => setPicked(null),
  };
}

type Research = ReturnType<typeof useResearchChoice>;

function ResearchBody({
  scope,
  research,
  repeat,
  period,
}: Readonly<{
  scope: ProjectScope;
  research: Research;
  repeat: Readonly<{
    value: Repeat;
    options: readonly { value: Repeat; label: string }[];
    onChange: (repeat: Repeat) => void;
  }>;
  period: Readonly<{ value: CustomerVoiceMonths; onChange: (months: CustomerVoiceMonths) => void }>;
}>) {
  const { defaults, chosen } = research;
  const base = defaults.data;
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
          meta: base ? groupMeta(group.value, base) : undefined,
        }))}
        onToggle={toggle}
        note={chosen.groups.length ? undefined : 'Pick at least one source.'}
        empty={null}
      />
      {base ? <SitesEditor scope={scope} sites={base.sites} /> : null}
      <Field label="Period">
        {(props) => (
          <SegmentedControl<PeriodValue>
            id={props.id}
            aria-describedby={props['aria-describedby']}
            ariaLabel="Period"
            value={periodValue(period.value)}
            options={PERIODS}
            onChange={(value) => period.onChange(monthsOf(value))}
          />
        )}
      </Field>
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
      {research.live?.isError ? (
        <Notice
          kind="read"
          {...readErrorProps(research.live)}
          title="Couldn't update the estimate"
          fallback="The request failed or timed out."
        />
      ) : null}
      <EstimateFacts scope={scope} estimate={research.estimate ?? null} />
    </>
  );
}

function EstimateFacts({
  scope,
  estimate,
}: Readonly<{ scope: ProjectScope; estimate: CustomerVoiceEstimate | null }>) {
  const markets = useProjectMarkets(scope.projectId, scope.workspaceId);
  const market = markets.find((each) => each.is_default) ?? markets[0];
  return (
    <FactList
      layout="ruled"
      label="Estimate"
      facts={[
        { label: 'Market', value: market ? marketLabel(market) : <Absence state="not_set" /> },
        {
          label: 'Searches',
          value: estimate ? formatCount(estimate.searches) : <Absence state="unavailable" />,
        },
        {
          label: 'Pages read',
          value: estimate ? (
            `Up to ${formatCount(estimate.pages_max)}`
          ) : (
            <Absence state="unavailable" />
          ),
        },
        {
          label: 'AI credits',
          value: estimate ? formatCount(estimate.credits) : <Absence state="unavailable" />,
        },
        {
          label: 'Balance',
          value: balanceValue(estimate),
        },
      ]}
    />
  );
}

const SITES_SHOWN = 3;

const siteList = (sites: readonly string[]) =>
  sites.length > SITES_SHOWN ? `${sites.slice(0, SITES_SHOWN).join(', ')}…` : sites.join(', ');

function groupMeta(group: SourceGroup, base: CustomerVoiceEstimate): string | undefined {
  switch (group) {
    case 'review':
      return siteList(base.sites.review_site);
    case 'forum':
      return siteList(base.sites.forum);
    case 'blog':
      return base.sites.blog.length ? siteList(base.sites.blog) : 'Independent reviews';
    case 'social':
      return 'Public posts';
    case 'reddit':
      return base.sources.includes('reddit') ? undefined : 'Off by default';
    default: {
      const unreachable: never = group;
      return unreachable;
    }
  }
}

function balanceValue(estimate: CustomerVoiceEstimate | null) {
  if (!estimate) return <Absence state="unavailable" />;
  if (estimate.balance === null) return <Absence state="not_applicable" />;
  return formatCount(estimate.balance);
}
