import { z } from 'zod';

const count = z.number().int().nonnegative();
const share = z.number().min(0).max(1);

export const webAnalyticsRangeSchema = z.enum(['30d', '90d', '1y']);

export const webAnalyticsBreakdownKindSchema = z.enum([
  'channel',
  'source',
  'medium',
  'campaign',
  'term',
  'content',
  'page',
  'country',
  'city',
  'browser',
  'operating_system',
  'device',
]);

export const webAnalyticsRowSchema = z.object({
  key: z.string(),
  label: z.string(),
  visitors: count.nullable(),
  visits: count,
  views: count.nullable(),
  engagement_rate: share.nullable(),
});

const readyBreakdownSchema = z.object({
  kind: z.literal('ready'),
  rows: z.array(webAnalyticsRowSchema),
  total_rows: count,
  capped: z.boolean(),
});

export const webAnalyticsBreakdownSchema = z.discriminatedUnion('kind', [
  readyBreakdownSchema,
  z.object({ kind: z.literal('not_synced') }),
]);

const trendPointSchema = z.object({
  date: z.iso.date(),
  visitors: count.nullable(),
  visits: count.nullable(),
  views: count.nullable(),
});

export const webAnalyticsSeriesSchema = z.object({
  key: z.string(),
  label: z.string(),
  visits: z.array(count.nullable()),
});

const totalsSchema = z.object({
  visitors: count.nullable(),
  visits: count.nullable(),
  views: count.nullable(),
  engagement_rate: share.nullable(),
  average_session_seconds: z.number().nonnegative().nullable(),
});

export const webAnalyticsReportSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('not_synced'),
    project_id: z.uuid(),
    range: webAnalyticsRangeSchema,
  }),
  z.object({
    kind: z.literal('ready'),
    project_id: z.uuid(),
    range: webAnalyticsRangeSchema,
    window_start: z.iso.date(),
    window_end: z.iso.date(),
    synced_at: z.iso.datetime({ offset: true }),
    capped: z.boolean(),
    totals: totalsSchema,
    trend: z.array(trendPointSchema),
    channel_trend: z.array(webAnalyticsSeriesSchema),
    source_trend: z.array(webAnalyticsSeriesSchema),
    breakdowns: z.record(webAnalyticsBreakdownKindSchema, webAnalyticsBreakdownSchema),
  }),
]);
