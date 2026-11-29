import { Fragment, useState } from 'react';

import { ExpandToggle } from '@/components/perception/probe-sources';
import { Absence } from '@/components/ui/absence';
import { Button } from '@/components/ui/button';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { useShownSpan } from '@/components/ui/data-table-fit';
import { Icon } from '@/components/ui/icon';
import { Inline } from '@/components/ui/layout';
import { ProjectLink } from '@/components/ui/project-link';
import { SectionContent, TitledSection } from '@/components/ui/section';
import { ShareBar, ShareLegend, ShareSwatch } from '@/components/ui/share-bar';
import { TableActionsCell, TableCell, TableRow } from '@/components/ui/table';
import { Tag } from '@/components/ui/tag';
import { TextLink } from '@/components/ui/text-link';
import { Text } from '@/components/ui/typography';
import { agentHandoffHref } from '@/lib/agent/handoff';
import {
  GROUP_TONE,
  SOURCE_GROUPS,
  SOURCE_LABEL,
  sourceTone,
  trendView,
  type CustomerVoiceValue,
  type ThemeKind,
  type Trend,
} from '@/lib/customer-voice/view';
import { ArrowDown, ArrowUp, Minus } from '@/lib/icons';

type Theme = CustomerVoiceValue['objections'][number] | CustomerVoiceValue['praise'][number];
type Quote = Theme['quotes'][number];

const OBJECTION_SKILL = 'objection_sources';
const PERCEPTION_OBJECTIONS = '/perception?tab=objections';

const LEGEND = SOURCE_GROUPS.map((group) => ({
  key: group.value,
  label: group.label,
  tone: GROUP_TONE[group.value],
}));

const BASE_COLUMNS: readonly DataTableColumn[] = [
  { key: 'pages', label: 'Pages', kind: 'number', width: 'shortMetric' },
  { key: 'mix', label: 'Source mix', width: 'category' },
  { key: 'trend', label: 'Trend', width: 'metric' },
];

const AI_COLUMN: DataTableColumn = {
  key: 'ai',
  label: 'AI raises it',
  kind: 'number',
  width: 'metric',
  hint: 'Position score of the same objection in AI answers, from Perception › Objections.',
};

const ACTIONS_COLUMN: DataTableColumn = { key: 'actions', label: 'Actions', kind: 'actions' };

const COPY = {
  objection: {
    title: 'Objections customers raise',
    head: 'Objection',
    empty: 'No objections found.',
  },
  praise: { title: 'What customers value', head: 'Praise', empty: 'No praise found.' },
} as const satisfies Record<ThemeKind, { title: string; head: string; empty: string }>;

export function ThemeTable({
  kind,
  themes,
  probed,
}: Readonly<{ kind: ThemeKind; themes: readonly Theme[]; probed: boolean }>) {
  const [open, setOpen] = useState<string | null>(null);
  const copy = COPY[kind];
  const columns: readonly DataTableColumn[] = [
    { key: 'theme', label: copy.head },
    ...BASE_COLUMNS,
    ...(kind === 'objection' ? [AI_COLUMN] : []),
    ACTIONS_COLUMN,
  ];
  return (
    <DataTable
      title={copy.title}
      columns={columns}
      actions={<ShareLegend label="Source types" items={LEGEND} />}
      state={themes.length ? undefined : { kind: 'empty', inline: true, message: copy.empty }}
    >
      {themes.map((theme) => {
        const expanded = open === theme.id;
        return (
          <Fragment key={theme.id}>
            <TableRow>
              <TableCell>
                <ExpandToggle open={expanded} onToggle={() => setOpen(expanded ? null : theme.id)}>
                  {theme.name}
                </ExpandToggle>
              </TableCell>
              <TableCell numeric>{theme.pages}</TableCell>
              <TableCell>
                <ShareBar
                  label={theme.source_mix
                    .map((part) => `${SOURCE_LABEL[part.source_type]} ${part.pages}`)
                    .join(', ')}
                  parts={theme.source_mix.map((part) => ({
                    key: part.source_type,
                    label: SOURCE_LABEL[part.source_type],
                    value: part.pages,
                    tone: sourceTone(part.source_type),
                  }))}
                />
              </TableCell>
              <TableCell>
                <TrendCell trend={theme.trend} kind={kind} />
              </TableCell>
              {kind === 'objection' ? (
                <TableCell numeric>
                  <AiScore score={'ai_score' in theme ? theme.ai_score : null} probed={probed} />
                </TableCell>
              ) : null}
              <TableActionsCell>
                <Button variant="quiet" asChild>
                  <ProjectLink
                    href={askHref(kind, theme)}
                    aria-label={`Ask agent about ${theme.name}`}
                  >
                    Ask agent
                  </ProjectLink>
                </Button>
              </TableActionsCell>
            </TableRow>
            {expanded ? (
              <QuotesRow
                label={`What customers said about ${theme.name}`}
                quotes={theme.quotes}
                columns={columns}
              />
            ) : null}
          </Fragment>
        );
      })}
    </DataTable>
  );
}

function askHref(kind: ThemeKind, theme: Theme) {
  if (kind === 'objection')
    return agentHandoffHref({
      objectionGroupId: theme.id,
      skillId: OBJECTION_SKILL,
      prompt: `Help me answer the objection "${theme.name}".`,
    });
  return agentHandoffHref({
    prompt: `Help me use what customers value, "${theme.name}", on my pages.`,
  });
}

const TREND_ICON = { up: ArrowUp, down: ArrowDown, flat: Minus } as const;

function TrendCell({ trend, kind }: Readonly<{ trend: Trend; kind: ThemeKind }>) {
  const view = trendView(trend, kind);
  if (view.kind === 'unknown') return <Absence state="too_few" />;
  return (
    <Inline as="span" gap="tight">
      {view.direction === 'new' ? null : (
        <Icon icon={TREND_ICON[view.direction]} tone={view.tone} />
      )}
      <Text variant="body" tone={view.tone}>
        {view.label}
      </Text>
    </Inline>
  );
}

function AiScore({ score, probed }: Readonly<{ score: number | null; probed: boolean }>) {
  if (!probed) return <Absence state="not_run" />;
  if (score === null) return <Absence state="not_applicable" label="Not raised" />;
  return (
    <TextLink href={PERCEPTION_OBJECTIONS} text="inherit" underline="hover">
      {score}
    </TextLink>
  );
}

const QUOTE_COLUMNS: readonly DataTableColumn[] = [
  { key: 'said', label: 'What customers said' },
  { key: 'type', label: 'Source type', width: 'category' },
  { key: 'site', label: 'Site', width: 'name' },
];

function QuotesRow({
  label,
  quotes,
  columns,
}: Readonly<{ label: string; quotes: readonly Quote[]; columns: readonly DataTableColumn[] }>) {
  const span = useShownSpan(columns.map((column) => column.key));
  return (
    <TableRow>
      <TableCell nested colSpan={span}>
        <DataTable
          label={label}
          columns={QUOTE_COLUMNS}
          state={
            quotes.length ? undefined : { kind: 'empty', inline: true, message: 'No quotes kept.' }
          }
        >
          {quotes.map((quote) => (
            <TableRow key={`${quote.url}:${quote.text}`}>
              <TableCell wrap="normal">“{quote.text}”</TableCell>
              <TableCell>
                <Inline as="span" gap="tight">
                  <ShareSwatch tone={sourceTone(quote.source_type)} />
                  {SOURCE_LABEL[quote.source_type]}
                </Inline>
              </TableCell>
              <TableCell>
                <TextLink variant="external" href={quote.url} text="inherit" underline="hover">
                  {quote.domain}
                </TextLink>
              </TableCell>
            </TableRow>
          ))}
        </DataTable>
      </TableCell>
    </TableRow>
  );
}

export function BuyerPhrases({ phrases }: Readonly<{ phrases: CustomerVoiceValue['phrases'] }>) {
  if (!phrases.length) return null;
  return (
    <TitledSection title="Buyer phrases">
      <SectionContent>
        <Inline wrap gap="tight">
          {phrases.map((phrase) => (
            <Tag key={phrase.text}>{phrase.text}</Tag>
          ))}
        </Inline>
      </SectionContent>
    </TitledSection>
  );
}
