import { useMutation, useQuery, type UseQueryResult } from '@tanstack/react-query';
import { useState } from 'react';

import type { CustomerVoiceOverview, CustomerVoiceRun } from '@citeladder/contracts/customer-voice';

import { ResearchDrawer, type ResearchIntent } from '@/components/customer-voice/research-drawer';
import {
  ResearchEmpty,
  ResearchProgress,
  RunOutcome,
} from '@/components/customer-voice/voice-progress';
import { RunsTable } from '@/components/customer-voice/voice-runs';
import { SourcesTable } from '@/components/customer-voice/voice-sources';
import { BuyerPhrases, ThemeTable } from '@/components/customer-voice/voice-themes';
import { PageTabEnd } from '@/components/templates/page-tab-end';
import { ReportPage } from '@/components/templates/report-page';
import { Button } from '@/components/ui/button';
import { ClampText } from '@/components/ui/clamp-text';
import { DisplayTime } from '@/components/ui/display-time';
import { ExportAction } from '@/components/ui/export-action';
import { FigureStrip, type FigureSegment } from '@/components/ui/figure-strip';
import { readErrorProps } from '@/components/ui/notice';
import { StateBlock } from '@/components/ui/state-block';
import { TabPanel, TabRow, TabsRoot } from '@/components/ui/tabs';
import { customerVoiceMutations, customerVoiceQueries, runActive } from '@/lib/api/customer-voice';
import type { ProjectScope } from '@/lib/api/query-keys/scope';
import { CUSTOMER_VOICE_TABS, type CustomerVoiceTab } from '@/lib/customer-voice/tabs';
import { failedSince, pagesByTypeLine, type CustomerVoiceValue } from '@/lib/customer-voice/view';
import { useDisplayTimeZone } from '@/lib/display-timezone';
import { formatCount, formatDisplayDate } from '@/lib/format';
import { stringUrlCodec, useUrlState } from '@/lib/navigation/url-state';
import { useProjectScope } from '@/lib/project/active-project-scope';
import { useWorkspaceCapability } from '@/lib/project/project-scope';

const TAB_CODEC = stringUrlCodec<CustomerVoiceTab>(
  CUSTOMER_VOICE_TABS.map((item) => item.value),
  'objections',
);

export function CustomerVoiceScreen() {
  const { workspaceId, projectId } = useProjectScope();
  const scope = { workspaceId, projectId };
  const [tab, setTab] = useUrlState('tab', TAB_CODEC);
  const [intent, setIntent] = useState<ResearchIntent | null>(null);
  const overview = useQuery(customerVoiceQueries.overview(scope));
  const runs = useQuery(customerVoiceQueries.runs(scope));
  const exportCsv = useMutation(customerVoiceMutations.exportCsv(scope));
  const mayRun = useWorkspaceCapability('run');
  const results = overview.data?.results;
  const openRun = () => setIntent({ kind: 'run' });
  const emptyOffer =
    results?.state === 'none' && tab !== 'runs' && !runActive(overview.data?.active);
  return (
    <TabsRoot value={tab} onValueChange={setTab}>
      <ReportPage
        tabs={<TabRow items={CUSTOMER_VOICE_TABS} ariaLabel="Customer voice views" />}
        actions={
          <>
            {results?.state === 'value' ? (
              <ExportAction
                scope="page"
                formats={['csv']}
                onExport={() => exportCsv.mutateAsync()}
              />
            ) : null}
            {mayRun && !emptyOffer ? (
              <Button
                variant="primary"
                disabled={!overview.data || runActive(overview.data.active)}
                onClick={openRun}
              >
                Run research
              </Button>
            ) : null}
          </>
        }
      >
        <TabPanel value={tab}>
          <OverviewRead
            scope={scope}
            tab={tab}
            overview={overview}
            runs={runs.data?.runs ?? null}
            onRun={openRun}
            onSchedule={(cadence) => setIntent({ kind: 'schedule', cadence })}
          />
        </TabPanel>
        <ResearchDrawer scope={scope} intent={intent} onClose={() => setIntent(null)} />
      </ReportPage>
    </TabsRoot>
  );
}

function OverviewRead({
  overview,
  ...body
}: Readonly<
  Omit<Parameters<typeof VoiceBody>[0], 'data'> & {
    overview: UseQueryResult<CustomerVoiceOverview>;
  }
>) {
  if (overview.isPending)
    return <StateBlock kind="loading" label="Loading customer voice" shape={{ kind: 'figures' }} />;
  if (overview.isError)
    return (
      <StateBlock
        kind="error"
        {...readErrorProps(overview)}
        title="Couldn't load customer voice"
        fallback="The request failed or timed out."
      />
    );
  return <VoiceBody {...body} data={overview.data} />;
}

function VoiceBody({
  scope,
  tab,
  data,
  runs,
  onRun,
  onSchedule,
}: Readonly<{
  scope: ProjectScope;
  tab: CustomerVoiceTab;
  data: CustomerVoiceOverview;
  runs: readonly CustomerVoiceRun[] | null;
  onRun: () => void;
  onSchedule: Parameters<typeof RunsTable>[0]['onSchedule'];
}>) {
  const { active, results } = data;
  const latest = results.state === 'value' ? results.run : null;
  const failed = runs ? failedSince(runs, latest) : null;
  const progress =
    active && runActive(active) ? <ResearchProgress scope={scope} run={active} /> : null;
  if (tab === 'runs')
    return (
      <>
        {progress}
        <RunsTable scope={scope} onSchedule={onSchedule} />
      </>
    );
  if (results.state === 'none') return progress ?? <ResearchEmpty failed={failed} onRun={onRun} />;
  return (
    <>
      <LatestRun run={results.run} />
      {progress ?? <RunOutcome run={failed} />}
      <ResultsTab tab={tab} data={results} />
    </>
  );
}

function LatestRun({ run }: Readonly<{ run: CustomerVoiceRun }>) {
  const date = run.completed_at ?? run.created_at;
  return (
    <PageTabEnd fallback={null}>
      <ClampText>
        Latest run <DisplayTime value={date} dateOnly />
      </ClampText>
    </PageTabEnd>
  );
}

function ResultsTab({
  tab,
  data,
}: Readonly<{ tab: Exclude<CustomerVoiceTab, 'runs'>; data: CustomerVoiceValue }>) {
  const probed = data.figures.ai_raised.probe_created_at !== null;
  switch (tab) {
    case 'objections':
      return (
        <>
          <VoiceFigures data={data} />
          <ThemeTable kind="objection" themes={data.objections} probed={probed} />
          <BuyerPhrases phrases={data.phrases} />
        </>
      );
    case 'praise':
      return <ThemeTable kind="praise" themes={data.praise} probed={probed} />;
    case 'sources':
      return <SourcesTable data={data} />;
    default: {
      const unreachable: never = tab;
      return unreachable;
    }
  }
}

function VoiceFigures({ data }: Readonly<{ data: CustomerVoiceValue }>) {
  const timeZone = useDisplayTimeZone();
  const { pages, objections, ai_raised: ai, quotes } = data.figures;
  const segments: FigureSegment[] = [
    {
      key: 'pages',
      label: 'Pages read',
      value: formatCount(pages.total),
      sub: pagesByTypeLine(pages.by_type),
    },
    {
      key: 'objections',
      label: 'Objections found',
      value: formatCount(objections.found),
      sub: `${formatCount(objections.rising)} rising`,
    },
    ai.probe_created_at === null
      ? { key: 'ai', label: 'Also raised by AI', value: null, missingState: 'not_run' }
      : {
          key: 'ai',
          label: 'Also raised by AI',
          value: `${formatCount(ai.raised)} of ${formatCount(ai.of)}`,
          sub: `Latest probe ${formatDisplayDate(ai.probe_created_at, timeZone)}`,
        },
    {
      key: 'quotes',
      label: 'Quotes checked',
      value: `${formatCount(quotes.verified)} / ${formatCount(quotes.total)}`,
      sub: 'Found on the cited page',
    },
  ];
  return <FigureStrip label="Customer voice figures" segments={segments} subLine />;
}
