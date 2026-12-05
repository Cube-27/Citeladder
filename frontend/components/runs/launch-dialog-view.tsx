import { useId } from 'react';

import { ProviderList } from '@/components/providers/provider-list';
import { ACTIONS } from '@/components/ui/actions';
import { Button, IconButton } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { ChoiceTile, ChoiceTileGroup } from '@/components/ui/choice-tile';
import { EngineBrandMark } from '@/components/ui/engine-mark';
import { Field } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { Columns, Inline, Stack } from '@/components/ui/layout';
import { Select } from '@/components/ui/select';
import { Check, Minus, Plus, X } from '@/lib/icons';
import type { MutationNotice as MutationNoticeData } from '@/lib/api/mutation-notice';
import type { LogicalEngine, Prompt, PromptSet, TransportProvider } from '@citeladder/contracts';
import type { ProjectMarket } from '@citeladder/contracts/markets';
import { useEngineCatalog } from '@/lib/providers/engines';
import {
  batchLabel,
  clampRepetitions,
  stepRepetitions,
  toggleEngine,
  toggleMarket,
  type RepetitionLimits,
} from '@/lib/runs/launch';
import { Text } from '@/components/ui/typography';
import { Notice, readErrorProps, type RetryableRead } from '@/components/ui/notice';
import { Section, SectionHeader, SectionTitle } from '@/components/ui/section';
import { ProviderConnectSheet } from '@/components/providers/provider-connect-sheet';
import { TRANSPORT_LOGOS } from '@/components/providers/provider-row';
import { BrandMark } from '@/components/ui/brand-mark';
import { StatusMark } from '@/components/ui/status-mark';
import { Tag } from '@/components/ui/tag';
import { pluralCount } from '@/lib/format';
import { TRANSPORT_DOMAINS, TRANSPORT_LABELS } from '@/lib/providers/catalog';

const CONSUMER_GROUPS = [
  { transport: 'dataforseo', label: 'Consumer apps' },
  { transport: 'cloro', label: 'cloro' },
] as const satisfies readonly { transport: TransportProvider; label: string }[];
const CONSUMER_TRANSPORTS: readonly (TransportProvider | null)[] = CONSUMER_GROUPS.map(
  (group) => group.transport,
);

type PromptSetsRead = RetryableRead & Readonly<{ status: 'pending' | 'error' | 'success' }>;

type Estimate = {
  execution_count: number;
  prompt_count: number;
  repetition_count: number;
  engine_count: number;
  market_count: number;
};

function PromptSetField({
  promptSets,
  promptSetsRead,
  promptSetId,
  setPromptSetId,
  promptSetLocked,
  promptSelectionLabel,
}: Readonly<{
  promptSets: PromptSet[];
  promptSetsRead: PromptSetsRead;
  promptSetId: string | null;
  setPromptSetId: (id: string) => void;
  promptSetLocked?: boolean;
  promptSelectionLabel?: string;
}>) {
  const locked = Boolean(promptSetLocked) || Boolean(promptSelectionLabel);
  const label =
    promptSelectionLabel ??
    promptSets.find((set) => set.id === promptSetId)?.name ??
    'Commerce Product Visibility';
  return (
    <Field label="Prompt set" required>
      {(props) => {
        if (locked) {
          return (
            <Text as="p" variant="description">
              {label}
            </Text>
          );
        }
        if (promptSetsRead.status === 'error') {
          return (
            <Notice
              kind="read"
              {...readErrorProps(promptSetsRead)}
              title="Couldn't load this project's prompt sets"
              fallback="The request failed or timed out."
            />
          );
        }
        if (promptSetsRead.status === 'success' && !promptSets.length) {
          return (
            <Text as="p" variant="description">
              No prompt set yet. Add prompts on the Prompts screen first.
            </Text>
          );
        }
        return (
          <Select
            {...props}
            value={promptSetId ?? ''}
            onValueChange={setPromptSetId}
            options={promptSets.map((set) => ({
              value: set.id,
              label: promptSetLabel(set),
            }))}
          />
        );
      }}
    </Field>
  );
}

function BatchField({
  batches,
  batchIndex,
  setBatchIndex,
}: Readonly<{
  batches: Prompt[][];
  batchIndex: number | null;
  setBatchIndex: (index: number | null) => void;
}>) {
  if (batches.length < 2 && batchIndex === null) return null;
  const total = batches.reduce((count, batch) => count + batch.length, 0);
  return (
    <Field label="Prompts to run">
      {(props) => (
        <Select
          {...props}
          value={batchIndex === null ? 'all' : String(batchIndex)}
          onValueChange={(value) => setBatchIndex(value === 'all' ? null : Number(value))}
          options={[
            { value: 'all', label: `All ${total} prompts` },
            ...batches.map((batch, index) => ({
              value: String(index),
              label: batchLabel(index, batch),
            })),
          ]}
        />
      )}
    </Field>
  );
}

export function InlineProviderSetup({ onClose }: Readonly<{ onClose: () => void }>) {
  return (
    <Section aria-label="Connect a provider">
      <SectionHeader
        actions={
          <IconButton icon={X} shape="close" label="Close provider setup" onClick={onClose} />
        }
      >
        <SectionTitle level={3}>Connect a provider</SectionTitle>
      </SectionHeader>
      <ProviderList />
    </Section>
  );
}

function MarketsField({
  markets,
  marketIds,
  setMarketIds,
}: Readonly<{
  markets: readonly ProjectMarket[];
  marketIds: (string | null)[];
  setMarketIds: React.Dispatch<React.SetStateAction<(string | null)[]>>;
}>) {
  if (markets.length < 2) return null;
  return (
    <ChoiceRow label="Markets">
      <Inline wrap>
        {markets.map((market) => (
          <ChoiceChip
            key={market.id ?? 'default'}
            selected={marketIds.includes(market.id)}
            onClick={() => setMarketIds((current) => toggleMarket(current, market.id))}
          >
            {market.label}
          </ChoiceChip>
        ))}
      </Inline>
      <Text as="p" variant="caption">
        Each market runs separately. An engine that cannot measure a market is skipped there.
      </Text>
    </ChoiceRow>
  );
}

function ChoiceRow({ label, children }: Readonly<{ label: string; children: React.ReactNode }>) {
  const labelId = useId();
  return (
    <Stack as="fieldset" gap="item" aria-labelledby={labelId}>
      <Text as="span" id={labelId} variant="label">
        {label} *
      </Text>
      {children}
    </Stack>
  );
}

function ChoiceChip({
  selected,
  onClick,
  children,
}: Readonly<{
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
}>) {
  return (
    <Button variant="secondary" aria-pressed={selected} onClick={onClick}>
      {selected ? <Icon icon={Check} /> : null}
      {children}
    </Button>
  );
}

function LaunchFooter({
  blocker,
  pending,
  estimate,
  onLaunch,
  onCancel,
}: Readonly<{
  blocker: string | null;
  pending: boolean;
  estimate?: Estimate;
  onLaunch: () => void;
  onCancel: () => void;
}>) {
  const reasonId = useId();
  return (
    <>
      <Stack gap="none" box="fill">
        {estimate && !blocker ? <EstimateNote estimate={estimate} /> : null}
        {blocker ? (
          <Text as="p" id={reasonId} variant="caption">
            {blocker}
          </Text>
        ) : null}
      </Stack>
      <Button variant="quiet" onClick={onCancel}>
        Cancel
      </Button>
      <Button
        pending={pending}
        pendingLabel="Launching…"
        variant="primary"
        onClick={onLaunch}
        disabled={blocker !== null || pending}
        aria-describedby={blocker ? reasonId : undefined}
      >
        {ACTIONS.launchRun.label}
      </Button>
    </>
  );
}

function RepetitionsField({
  repetitions,
  setRepetitions,
  limits,
}: Readonly<{
  repetitions: number;
  setRepetitions: React.Dispatch<React.SetStateAction<number>>;
  limits: RepetitionLimits | null;
}>) {
  return (
    <Field label="Repetitions">
      {(props) => (
        <Inline gap="tight" nowrap>
          <IconButton
            icon={Minus}
            label="Fewer repetitions"
            variant="secondary"
            disabled={repetitions <= (limits?.audit_repetitions_min ?? 1)}
            onClick={() => setRepetitions((current) => stepRepetitions(current, -1, limits))}
          />
          <Input
            {...props}
            type="number"
            width="quantity"
            min={limits?.audit_repetitions_min}
            max={limits?.audit_repetitions_max}
            value={repetitions}
            onChange={(event) => setRepetitions(Number(event.target.value))}
            onBlur={() => {
              if (limits) setRepetitions((current) => clampRepetitions(current, limits));
            }}
          />
          <IconButton
            icon={Plus}
            label="More repetitions"
            variant="secondary"
            disabled={limits !== null && repetitions >= limits.audit_repetitions_max}
            onClick={() => setRepetitions((current) => stepRepetitions(current, 1, limits))}
          />
        </Inline>
      )}
    </Field>
  );
}

function runMathLabel(estimate: Estimate) {
  return [
    pluralCount(estimate.prompt_count, 'prompt'),
    estimate.repetition_count === 1 ? '1 rep' : `${estimate.repetition_count} reps`,
    pluralCount(estimate.engine_count, 'engine'),
    estimate.market_count > 1 ? pluralCount(estimate.market_count, 'market') : null,
  ]
    .filter((part) => part !== null)
    .join(' × ');
}

function EstimateNote({ estimate }: Readonly<{ estimate: Estimate }>) {
  return (
    <Stack gap="none">
      <Text variant="caption-value">
        {pluralCount(estimate.execution_count, 'total execution')}
      </Text>
      <Text variant="caption">{runMathLabel(estimate)}</Text>
    </Stack>
  );
}

function promptSetLabel(set: Readonly<{ name: string; prompt_count?: number | null }>): string {
  const count = typeof set.prompt_count === 'number' ? ` (${set.prompt_count})` : '';
  return `${set.name}${count}`;
}

export function LaunchDialogView({
  open,
  onOpenChange,
  promptSets,
  promptSetsRead,
  configuredEngines,
  promptSetId,
  setPromptSetId,
  batches,
  batchIndex,
  setBatchIndex,
  engines,
  setEngines,
  repetitions,
  setRepetitions,
  repetitionLimits,
  markets,
  marketIds,
  setMarketIds,
  estimate,
  launchPending,
  launchNotice,
  onLaunch,
  connecting,
  setConnecting,
  promptSetLocked,
  promptSelectionLabel,
  blocker,
}: Readonly<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
  promptSets: PromptSet[];
  promptSetsRead: PromptSetsRead;
  configuredEngines: LogicalEngine[];
  promptSetId: string | null;
  setPromptSetId: (id: string) => void;
  batches: Prompt[][];
  batchIndex: number | null;
  setBatchIndex: (index: number | null) => void;
  engines: LogicalEngine[];
  setEngines: React.Dispatch<React.SetStateAction<LogicalEngine[]>>;
  repetitions: number;
  setRepetitions: React.Dispatch<React.SetStateAction<number>>;
  repetitionLimits: RepetitionLimits | null;
  markets: readonly ProjectMarket[];
  marketIds: (string | null)[];
  setMarketIds: React.Dispatch<React.SetStateAction<(string | null)[]>>;
  estimate?: Estimate;
  launchPending: boolean;
  launchNotice: MutationNoticeData | null;
  onLaunch: () => void;
  connecting: LogicalEngine | null;
  setConnecting: (target: LogicalEngine | null) => void;
  promptSetLocked?: boolean;
  promptSelectionLabel?: string;
  blocker: string | null;
}>) {
  const catalog = useEngineCatalog();
  const sheetId = useId();
  const labelId = useId();
  const selected = new Set(engines);
  const consumer = CONSUMER_GROUPS.map((group) => ({
    ...group,
    engines: catalog.order.filter((engine) => catalog.transport(engine) === group.transport),
  })).filter((group) => group.engines.length > 0);
  const direct = catalog.order.filter(
    (engine) => !CONSUMER_TRANSPORTS.includes(catalog.transport(engine)),
  );
  const connected = catalog.order.filter((engine) => configuredEngines.includes(engine));
  const allSelected = connected.length > 0 && connected.every((engine) => selected.has(engine));
  const tile = (engine: LogicalEngine, connect: 'pill' | 'lock') => {
    const ready = configuredEngines.includes(engine);
    const transport = catalog.transport(engine);
    const caption = ready ? 'Ready' : transport && TRANSPORT_LABELS[transport];
    return (
      <ChoiceTile
        key={engine}
        lead={<EngineBrandMark engine={engine} />}
        label={catalog.label(engine)}
        caption={connect === 'pill' ? caption : undefined}
        status={engineStatus(ready, selected.has(engine))}
        connect={connect}
        srStatus={ready ? undefined : 'not connected'}
        expanded={ready ? undefined : connecting === engine}
        controls={sheetId}
        onClick={() => {
          if (ready) setEngines((current) => toggleEngine(current, engine));
          else setConnecting(engine);
        }}
      />
    );
  };
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Launch a run"
      description="Configure your prompt set and select AI engines to evaluate."
      width="detail"
      sheet={
        connecting
          ? {
              content: (
                <ProviderConnectSheet
                  key={connecting}
                  id={sheetId}
                  engine={connecting}
                  onClose={() => setConnecting(null)}
                />
              ),
              onClose: () => setConnecting(null),
            }
          : null
      }
      footer={
        <LaunchFooter
          blocker={blocker}
          pending={launchPending}
          estimate={estimate}
          onLaunch={onLaunch}
          onCancel={() => onOpenChange(false)}
        />
      }
    >
      {launchNotice ? <Notice kind="mutation" notice={launchNotice} onRetry={onLaunch} /> : null}
      <Stack gap="workspace">
        <Columns template="fields-stepper" gap="compact" align="start">
          <PromptSetField
            promptSets={promptSets}
            promptSetsRead={promptSetsRead}
            promptSetId={promptSetId}
            setPromptSetId={setPromptSetId}
            promptSetLocked={promptSetLocked}
            promptSelectionLabel={promptSelectionLabel}
          />
          <BatchField batches={batches} batchIndex={batchIndex} setBatchIndex={setBatchIndex} />
          <RepetitionsField
            repetitions={repetitions}
            setRepetitions={setRepetitions}
            limits={repetitionLimits}
          />
        </Columns>
        <Stack as="fieldset" gap="compact" aria-labelledby={labelId}>
          <Inline gap="compact" justify="between">
            <Inline gap="compact">
              <Text as="span" id={labelId} variant="label">
                Engines *
              </Text>
              <Tag strong={selected.size > 0}>{`${selected.size} selected`}</Tag>
            </Inline>
            <Button
              variant="quiet"
              disabled={connected.length === 0}
              onClick={() => setEngines(allSelected ? [] : connected)}
            >
              {allSelected ? 'Deselect all' : 'Select all connected'}
            </Button>
          </Inline>
          {consumer.map((group) => (
            <ChoiceTileGroup
              key={group.transport}
              label={group.label}
              banner={
                <ScrapedBanner
                  transport={group.transport}
                  count={group.engines.length}
                  connected={group.engines.some((engine) => configuredEngines.includes(engine))}
                  onConnect={() => setConnecting(group.engines[0] ?? null)}
                />
              }
            >
              {group.engines.map((engine) => tile(engine, 'lock'))}
            </ChoiceTileGroup>
          ))}
          {direct.length ? (
            <ChoiceTileGroup label="Direct APIs" aside="Bring your own API key">
              {direct.map((engine) => tile(engine, 'pill'))}
            </ChoiceTileGroup>
          ) : null}
        </Stack>
        <MarketsField markets={markets} marketIds={marketIds} setMarketIds={setMarketIds} />
      </Stack>
    </Dialog>
  );
}

function ScrapedBanner({
  transport,
  count,
  connected,
  onConnect,
}: Readonly<{
  transport: TransportProvider;
  count: number;
  connected: boolean;
  onConnect: () => void;
}>) {
  const name = TRANSPORT_LABELS[transport];
  if (connected)
    return (
      <Inline gap="compact">
        <StatusMark tone="positive">{name} connected</StatusMark>
        <Button variant="quiet" onClick={onConnect}>
          Edit
        </Button>
      </Inline>
    );
  return (
    <Inline gap="compact" justify="between" box="fill">
      <Inline gap="compact">
        <BrandMark
          name={name}
          logoUrl={TRANSPORT_LOGOS[transport]}
          websiteUrl={TRANSPORT_DOMAINS[transport]}
        />
        <Text as="p" variant="caption">
          <Text as="span" variant="caption-value">
            Powered by {name}.
          </Text>{' '}
          Connect once to unlock all {count} consumer apps.
        </Text>
      </Inline>
      <Button variant="primary" onClick={onConnect}>
        Connect
      </Button>
    </Inline>
  );
}

function engineStatus(connected: boolean, selected: boolean) {
  if (!connected) return 'connect';
  return selected ? 'selected' : 'available';
}
