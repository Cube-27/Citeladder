import { z } from 'zod';

const uuid = () => z.uuid();
const count = z.int().nonnegative();
const score = z.int().min(0).max(100);

export const customerVoiceSourceSchema = z.enum([
  'review_site',
  'forum',
  'blog',
  'social',
  'video',
  'reddit',
]);
export type CustomerVoiceSource = z.infer<typeof customerVoiceSourceSchema>;
export const customerVoiceDepthSchema = z.enum(['quick', 'standard', 'deep']);
export type CustomerVoiceDepth = z.infer<typeof customerVoiceDepthSchema>;
export const customerVoiceCadenceSchema = z.enum(['monthly', 'quarterly']);
export type CustomerVoiceCadence = z.infer<typeof customerVoiceCadenceSchema>;
export const customerVoicePeriodSchema = z.enum([
  'all',
  'month',
  'three_months',
  'six_months',
  'year',
  'two_years',
]);
export type CustomerVoicePeriod = z.infer<typeof customerVoicePeriodSchema>;
const sourcesSchema = z.array(customerVoiceSourceSchema).min(1);
export const customerVoiceMonthsSchema = z.literal([1, 3, 6, 12, 24]);
export type CustomerVoiceMonths = z.infer<typeof customerVoiceMonthsSchema>;
const monthsChoice = customerVoiceMonthsSchema.default(12);

const siteListSchema = z.array(z.string().trim().min(1).max(2048)).max(50);
export const customerVoiceSitesSchema = z.object({
  review_site: siteListSchema,
  forum: siteListSchema,
  blog: siteListSchema,
});
export type CustomerVoiceSites = z.infer<typeof customerVoiceSitesSchema>;
export type CustomerVoiceSiteKind = keyof CustomerVoiceSites;

export const customerVoiceRunRequestSchema = z.object({
  depth: customerVoiceDepthSchema,
  sources: sourcesSchema,
  months: monthsChoice,
  repeat: z.enum(['once', ...customerVoiceCadenceSchema.options]).default('once'),
});

export const customerVoiceScheduleRequestSchema = z.object({
  cadence: customerVoiceCadenceSchema.nullable(),
  depth: customerVoiceDepthSchema,
  sources: sourcesSchema,
  months: monthsChoice,
});

export const customerVoiceEstimateSchema = z.object({
  depth: customerVoiceDepthSchema,
  sources: sourcesSchema,
  searches: count,
  pages_max: count,
  sites: customerVoiceSitesSchema,
  credits: count,
  balance: z.int().nullable(),
});
export type CustomerVoiceEstimate = z.infer<typeof customerVoiceEstimateSchema>;

export const customerVoiceRunStatusSchema = z.enum([
  'queued',
  'running',
  'succeeded',
  'failed',
  'cancelled',
]);
export const customerVoiceStageSchema = z.enum(['searching', 'reading', 'grouping', 'matching']);

export const customerVoiceRunSchema = z.object({
  id: uuid(),
  status: customerVoiceRunStatusSchema,
  stage: customerVoiceStageSchema.nullable(),
  depth: customerVoiceDepthSchema,
  sources: sourcesSchema,
  months: customerVoiceMonthsSchema,
  created_at: z.string(),
  completed_at: z.string().nullable(),
  pages_planned: count,
  pages_read: count,
  objections: count,
  new_objections: count,
  credits_charged: count.nullable(),
});
export type CustomerVoiceRun = z.infer<typeof customerVoiceRunSchema>;

export const customerVoiceScheduleOutcomeSchema = z.enum([
  'created',
  'customer_voice_run_active',
  'ai_credits_exhausted',
  'failed',
]);

export const customerVoiceScheduleSchema = z.object({
  cadence: customerVoiceCadenceSchema,
  depth: customerVoiceDepthSchema,
  sources: sourcesSchema,
  months: customerVoiceMonthsSchema,
  enabled: z.boolean(),
  next_run_at: z.string().nullable(),
  last_outcome: customerVoiceScheduleOutcomeSchema.nullable(),
});
export type CustomerVoiceSchedule = z.infer<typeof customerVoiceScheduleSchema>;

export const customerVoiceRunsSchema = z.object({
  runs: z.array(customerVoiceRunSchema),
  schedule: customerVoiceScheduleSchema.nullable(),
});
export type CustomerVoiceRuns = z.infer<typeof customerVoiceRunsSchema>;

const sourceCountSchema = z.object({ source_type: customerVoiceSourceSchema, pages: count });
const quoteSchema = z.object({
  text: z.string(),
  source_type: customerVoiceSourceSchema,
  domain: z.string(),
  url: z.string(),
  published_at: z.string().nullable(),
});
const trendSchema = z.enum(['new', 'rising', 'steady', 'fading', 'unknown']);
const themeSchema = z.object({
  id: uuid(),
  name: z.string(),
  pages: count,
  source_mix: z.array(sourceCountSchema),
  trend: trendSchema,
  quotes: z.array(quoteSchema),
});

const listingCellSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('listed'),
    url: z.string(),
    reviews: count.nullable(),
    rating: z.number().nullable(),
  }),
  z.object({ kind: z.literal('not_listed') }),
  z.object({ kind: z.literal('unavailable') }),
]);
const customerVoiceGapSchema = z.enum([
  'none_anywhere',
  'none_on_site',
  'few_on_site',
  'unknown',
  'no_gap',
]);
const customerVoiceProductsSchema = z.object({
  few_below: count,
  channels: z.array(
    z.object({
      kind: z.enum(['brand_site', 'marketplace']),
      domain: z.string(),
      name: z.string(),
    }),
  ),
  rows: z.array(
    z.object({
      id: uuid(),
      name: z.string(),
      url: z.string(),
      cells: z.array(listingCellSchema),
      rating: z.number().nullable(),
      gap: customerVoiceGapSchema,
      complete: z.boolean(),
      rated: z.boolean(),
    }),
  ),
  figures: z.object({
    reviews: count,
    average_rating: z.number().nullable(),
    complete: z.boolean(),
    rated: z.boolean(),
    none_on_site: count,
    under_few: count,
  }),
});
export type CustomerVoiceProducts = z.infer<typeof customerVoiceProductsSchema>;

const customerVoiceResultsSchema = z.discriminatedUnion('state', [
  z.object({ state: z.literal('none') }),
  z.object({
    state: z.literal('value'),
    run: customerVoiceRunSchema,
    figures: z.object({
      pages: z.object({ total: count, by_type: z.array(sourceCountSchema) }),
      objections: z.object({ found: count, rising: count }),
      ai_raised: z.object({
        raised: count,
        of: count,
        probe_created_at: z.string().nullable(),
      }),
      quotes: z.object({ verified: count, total: count }),
    }),
    objections: z.array(themeSchema.extend({ ai_score: score.nullable() })),
    praise: z.array(themeSchema),
    phrases: z.array(z.object({ text: z.string(), pages: count })),
    products: customerVoiceProductsSchema,
    sources: z.array(
      z.object({
        domain: z.string(),
        source_type: customerVoiceSourceSchema,
        pages: count,
        themes: count,
        latest_published_at: z.string().nullable(),
        urls: z.array(
          z.object({ url: z.string(), title: z.string(), published_at: z.string().nullable() }),
        ),
      }),
    ),
  }),
]);
export type CustomerVoiceResults = z.infer<typeof customerVoiceResultsSchema>;

export const customerVoiceOverviewSchema = z.object({
  active: customerVoiceRunSchema.nullable(),
  schedule: customerVoiceScheduleSchema.nullable(),
  results: customerVoiceResultsSchema,
});
export type CustomerVoiceOverview = z.infer<typeof customerVoiceOverviewSchema>;
