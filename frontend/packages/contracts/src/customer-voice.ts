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
const sourcesSchema = z.array(customerVoiceSourceSchema).min(1);

export const customerVoiceRunRequestSchema = z.object({
  depth: customerVoiceDepthSchema,
  sources: sourcesSchema,
  repeat: z.enum(['once', 'monthly', 'quarterly']),
});
export type CustomerVoiceRunRequest = z.infer<typeof customerVoiceRunRequestSchema>;

export const customerVoiceScheduleRequestSchema = z.object({
  cadence: customerVoiceCadenceSchema.nullable(),
  depth: customerVoiceDepthSchema,
  sources: sourcesSchema,
});
export type CustomerVoiceScheduleRequest = z.infer<typeof customerVoiceScheduleRequestSchema>;

export const customerVoiceEstimateSchema = z.object({
  depth: customerVoiceDepthSchema,
  sources: sourcesSchema,
  searches: count,
  pages_max: count,
  reused_pages: count,
  reused_since: z.string().nullable(),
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
  trigger: z.enum(['manual', 'scheduled']),
  status: customerVoiceRunStatusSchema,
  stage: customerVoiceStageSchema.nullable(),
  depth: customerVoiceDepthSchema,
  sources: sourcesSchema,
  created_at: z.string(),
  completed_at: z.string().nullable(),
  searches: count,
  pages_planned: count,
  pages_read: count,
  pages_reused: count,
  objections: count,
  new_objections: count,
  quotes_total: count,
  quotes_verified: count,
  credits_estimated: count,
  credits_charged: count.nullable(),
  error_code: z.string().nullable(),
});
export type CustomerVoiceRun = z.infer<typeof customerVoiceRunSchema>;

export const customerVoiceScheduleSchema = z.object({
  cadence: customerVoiceCadenceSchema,
  depth: customerVoiceDepthSchema,
  sources: sourcesSchema,
  enabled: z.boolean(),
  next_run_at: z.string().nullable(),
  last_outcome: z.string().nullable(),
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
  history: z.array(count.nullable()),
  quotes: z.array(quoteSchema),
});

export const customerVoiceResultsSchema = z.discriminatedUnion('state', [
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
    sources: z.array(
      z.object({
        domain: z.string(),
        source_type: customerVoiceSourceSchema,
        pages: count,
        themes: count,
        latest_published_at: z.string().nullable(),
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
