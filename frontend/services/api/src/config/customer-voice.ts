import {
  customerVoiceCadenceSchema,
  customerVoiceDepthSchema,
  customerVoicePeriodSchema,
  customerVoiceSourceSchema,
} from '@citeladder/contracts/customer-voice';
import { z } from 'zod';
import value from './customer-voice.json' with { type: 'json' };
import { ConfigError } from './config-error.ts';

const positive = z.int().positive();
const template = z.string().trim().min(1);
const domain = z.string().regex(/^[a-z0-9.-]+\.[a-z]{2,}$/u);
const sourceType = customerVoiceSourceSchema;
const depth = z.strictObject({ searches: positive, results_per_search: positive, pages: positive });
const cadence = z.strictObject({ days: z.int().nonnegative(), months: z.int().nonnegative() });
const marketplace = z.strictObject({ domain, name: z.string().trim().min(1).max(64) });
const market = z.strictObject({
  review_sites: z.array(domain).min(1),
  forums: z.array(domain),
  marketplaces: z.array(marketplace).min(1),
});
const pattern = z.string().min(1);
const products = z.strictObject({
  max_products: positive,
  window_days: positive,
  results_per_search: positive,
  page_text_max_chars: positive,
  min_name_overlap: z.number().gt(0).max(1),
  few_reviews_below: positive,
  query_template: template,
  review_tiers: z.array(z.array(pattern).min(1)).min(1),
  rating_patterns: z.array(pattern).min(1),
});
const query = z.strictObject({
  template,
  site: domain.optional(),
  market_list: z.enum(['review_sites', 'forums', 'blogs']).optional(),
});
const queries = z.array(query).min(1);

const schema = z.strictObject({
  task_kind: z.literal('customer_voice_run'),
  extraction_version: z.string().trim().min(1).max(64),
  default_sources: z.array(sourceType).min(1),
  depths: z.record(customerVoiceDepthSchema, depth),
  default_depth: customerVoiceDepthSchema,
  reuse_window_days: positive,
  period_months: z.record(customerVoicePeriodSchema.exclude(['all']), positive),
  quote_max_chars: positive,
  quote_min_chars: positive,
  page_text_max_chars: positive,
  pages_per_extraction: positive,
  max_mentions_per_page: positive,
  max_phrases_per_page: positive,
  max_new_groups_per_run: positive,
  classify_batch_size: positive,
  model_max_attempts: positive,
  research_concurrency: positive,
  task_max_attempts: positive,
  lease_ttl_seconds: positive,
  max_runtime_seconds: positive,
  history_runs: positive,
  trend_threshold_points: positive,
  max_quotes_per_group: positive,
  max_phrases: positive,
  max_sources: positive,
  max_sites_per_kind: positive,
  site_check_timeout_ms: positive,
  max_runs: positive,
  export_max_rows: positive,
  cadences: z.record(customerVoiceCadenceSchema, cadence),
  scheduler: z.strictObject({
    claim_batch_size: positive,
    lease_ttl_seconds: positive,
    active_run_retry_seconds: positive,
    failure_retry_seconds: positive,
    max_consecutive_failures: positive,
  }),
  markets: z.object({ default: market }).catchall(market),
  products,
  queries: z.record(sourceType, queries),
  domain_types: z.record(domain, sourceType),
  system_template: template,
  classify_template: template,
  extract_template: template,
});

const SLOTS = [
  ['classify_template', ['{domains}']],
  [
    'extract_template',
    [
      '{brand}',
      '{website}',
      '{groups}',
      '{praise}',
      '{quote_max}',
      '{max_items}',
      '{max_phrases}',
      '{pages}',
    ],
  ],
] as const;

type Config = z.infer<typeof schema>;
const SHORTEST_MONTH_DAYS = 28;

function checkTemplates(config: Config) {
  for (const [key, slots] of SLOTS)
    for (const slot of slots)
      if (!config[key].includes(slot))
        throw new ConfigError(`Customer voice ${key} is missing ${slot}`);
}

function checkQueries(config: Config) {
  for (const entry of Object.values(config.queries).flat()) {
    if (!entry.template.includes('{brand}'))
      throw new ConfigError('Customer voice query is missing {brand}');
    if (entry.site && entry.market_list)
      throw new ConfigError('Customer voice query names both a site and a market list');
  }
}

function checkPatterns(config: Config) {
  const { review_tiers, rating_patterns, query_template } = config.products;
  if (!query_template.includes('{brand}') || !query_template.includes('{product}'))
    throw new ConfigError('Customer voice product query needs {brand} and {product}');
  for (const source of [...review_tiers.flat(), ...rating_patterns]) {
    try {
      new RegExp(source, 'iu');
    } catch {
      throw new ConfigError(`Customer voice product pattern does not compile: ${source}`);
    }
  }
  if (rating_patterns.some((source) => !source.includes('(?<rating>')))
    throw new ConfigError('Customer voice rating pattern is missing its rating group');
}

function loadCustomerVoice(input: unknown) {
  const result = schema.safeParse(input);
  if (!result.success)
    throw new ConfigError('Invalid customer voice configuration: ' + result.error.message);
  const config = result.data;
  const shortest = Math.min(
    ...Object.values(config.cadences).map(
      (every) => every.days + every.months * SHORTEST_MONTH_DAYS,
    ),
  );
  if (config.reuse_window_days >= shortest)
    throw new ConfigError('Customer voice reuse_window_days must be shorter than every cadence');
  checkTemplates(config);
  checkQueries(config);
  checkPatterns(config);
  return config;
}

export const customerVoice = loadCustomerVoice(value);
