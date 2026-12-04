import { LaunchAuditButton } from '@/components/runs/launch-audit-button';
import { Absence } from '@/components/ui/absence';
import { Button } from '@/components/ui/button';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { ProjectLink } from '@/components/ui/project-link';
import { SkeletonBlock } from '@/components/ui/skeleton-block';
import { StatusMark } from '@/components/ui/status-mark';
import { TableCell, TableRow } from '@/components/ui/table';
import { TextLink } from '@/components/ui/text-link';
import { Text } from '@/components/ui/typography';
import { useDisplayTimeZone } from '@/lib/display-timezone';
import { availabilityLabel, formatDisplayShortDate, formatShortDate } from '@/lib/format';
import type {
  ChannelAction,
  ChannelRow,
  ChannelStamp,
  ChannelState,
} from '@/lib/overview/channels';
import { useWorkspaceCapability } from '@/lib/project/project-context';

function columns(brand: string): readonly DataTableColumn[] {
  return [
    { key: 'channel', label: 'Channel', kind: 'identity' },
    { key: 'module', label: 'Module', width: 'status' },
    { key: 'measure', label: 'Measure', width: 'category', priority: 'low' },
    { key: 'brand', label: brand, width: 'category' },
    { key: 'leader', label: 'Leader', width: 'status' },
    { key: 'state', label: 'State', width: 'button' },
  ];
}

function StampText({ stamp }: Readonly<{ stamp: ChannelStamp }>) {
  const timeZone = useDisplayTimeZone();
  switch (stamp.kind) {
    case 'at':
      return `${stamp.verb} ${formatDisplayShortDate(stamp.at, timeZone)}`;
    case 'day':
      return `${stamp.verb} ${formatShortDate(stamp.day)}`;
    case 'window':
      return `Last ${stamp.days} days`;
    default:
      return stamp satisfies never;
  }
}

function ActionControl({ action }: Readonly<{ action: ChannelAction }>) {
  const canWrite = useWorkspaceCapability('write');
  if (action.kind === 'launch') return <LaunchAuditButton secondary />;
  if (!canWrite) return null;
  return (
    <Button asChild variant="secondary">
      <ProjectLink href={action.href}>{action.label}</ProjectLink>
    </Button>
  );
}

function ValueCell({ state }: Readonly<{ state: ChannelState }>) {
  switch (state.kind) {
    case 'loading':
      return <SkeletonBlock width="1/2" />;
    case 'failed':
      return <Absence state="unavailable" />;
    case 'live':
      return state.value;
    case 'working':
      return <Absence state="not_run" label={state.label} />;
    case 'missing':
      return state.action ? (
        <Text variant="body" tone="ink-2">
          {availabilityLabel(state.absence)}
        </Text>
      ) : (
        <Absence state={state.absence} />
      );
    default:
      return state satisfies never;
  }
}

function StateCell({ state }: Readonly<{ state: ChannelState }>) {
  switch (state.kind) {
    case 'live':
      return (
        <StatusMark tone="positive">
          <StampText stamp={state.stamp} />
        </StatusMark>
      );
    case 'working':
      return <StatusMark tone="info">{state.label}</StatusMark>;
    case 'missing':
      return state.action ? (
        <ActionControl action={state.action} />
      ) : (
        <Absence state={state.absence} />
      );
    case 'loading':
      return <SkeletonBlock width="1/2" />;
    case 'failed':
      return <Absence state="unavailable" />;
    default:
      return state satisfies never;
  }
}

export function OverviewChannels({
  brand,
  rows,
}: Readonly<{ brand: string; rows: readonly ChannelRow[] }>) {
  return (
    <DataTable title={`Where buyers find ${brand}`} columns={columns(brand)}>
      {rows.map((row) => (
        <TableRow key={row.key} data-channel={row.key}>
          <TableCell>{row.channel}</TableCell>
          <TableCell>
            <TextLink href={row.href} underline="hover" text="inherit" tone="muted">
              {row.module}
            </TextLink>
          </TableCell>
          <TableCell>{row.measure}</TableCell>
          <TableCell>
            <ValueCell state={row.state} />
          </TableCell>
          <TableCell>
            {row.state.kind === 'live' && row.state.leader ? row.state.leader : <Absence />}
          </TableCell>
          <TableCell>
            <StateCell state={row.state} />
          </TableCell>
        </TableRow>
      ))}
    </DataTable>
  );
}
