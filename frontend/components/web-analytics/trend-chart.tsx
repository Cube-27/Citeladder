import { AreaChart } from '@/components/ui/area-chart';
import type { TrendPoint } from '@/components/ui/series-data';
import type { ReadyWebAnalyticsReport, WebAnalyticsSeries } from '@/lib/api/web-analytics';
import { formatCount, formatShortDate } from '@/lib/format';

export const MAX_CHART_LINES = 4;

export type TrendMetric = 'visitors' | 'visits' | 'views';

export const TREND_METRICS = [
  { value: 'visitors', label: 'Visitors' },
  { value: 'visits', label: 'Visits' },
  { value: 'views', label: 'Page views' },
] as const satisfies readonly { value: TrendMetric; label: string }[];

function points(
  trend: ReadyWebAnalyticsReport['trend'],
  values: readonly (number | null)[],
): TrendPoint[] {
  return trend.map((point, index) => ({
    label: formatShortDate(point.date),
    value: values[index] ?? null,
  }));
}

export function MetricTrend({
  report,
  metric,
}: Readonly<{ report: ReadyWebAnalyticsReport; metric: TrendMetric }>) {
  const label = TREND_METRICS.find((option) => option.value === metric)?.label ?? metric;
  return (
    <AreaChart
      label={label}
      data={points(
        report.trend,
        report.trend.map((point) => point[metric]),
      )}
      format={formatCount}
      you={false}
      legend={false}
      empty="Google Analytics 4 has no data for this period yet"
    />
  );
}

export function SeriesTrend({
  report,
  series,
  label,
}: Readonly<{
  report: ReadyWebAnalyticsReport;
  series: readonly WebAnalyticsSeries[];
  label: string;
}>) {
  const [first, ...rest] = series.slice(0, MAX_CHART_LINES);
  if (!first)
    return <AreaChart label={label} data={[]} you={false} empty="Pick a row below to chart it" />;
  return (
    <AreaChart
      label={label}
      name={first.label}
      data={points(report.trend, first.visits)}
      series={rest.map((line) => ({ label: line.label, identity: line.key, values: line.visits }))}
      format={formatCount}
      you={false}
    />
  );
}
