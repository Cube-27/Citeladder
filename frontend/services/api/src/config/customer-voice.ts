import { customerVoiceSourceSchema } from '@citeladder/contracts/customer-voice';
import { z } from 'zod';
import value from './customer-voice.json' with { type: 'json' };
import { ConfigError } from './config-error.ts';

const positive = z.int().positive();
const template = z.string().trim().min(1);
const domain = z.string().regex(/^[a-z0-9.-]+\.[a-z]{2,}$/u);
const sourceType = customerVoiceSourceSchema;
const depth = z.strictObject({ searches: positive, results_per_search: positive, pages: positive });
const cadence = z.strictObject({ days: z.int().nonnegative(), months: z.int().nonnegative() });
const market = z.strictObject({ review_sites: z.array(domain).min(1), forums: z.array(domain) });
const query = z.strictObject({
  template,
  site: domain.optional(),
  market_list: z.enum(['review_sites', 'forums']).optional(),
});
const queries = z.array(query).min(1);

const schema = z.strictObject({
  task_kind: z.literal('customer_voice_run'),
  extraction_version: z.string().trim().min(1).max(64),
  default_sources: z.array(sourceType).min(1),
  depths: z.strictObject({ quick: depth, standard: depth, deep: depth }),
  default_depth: z.enum(['quick', 'standard', 'deep']),
  reuse_window_days: positive,
  quote_max_chars: positive,
  quote_match_chars: positive,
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
  history_runs: positive,
  trend_threshold_points: positive,
  max_quotes_per_group: positive,
  max_phrases: positive,
  max_sources: positive,
  max_runs: positive,
  export_max_rows: positive,
  cadences: z.strictObject({ monthly: cadence, quarterly: cadence }),
  scheduler: z.strictObject({
    claim_batch_size: positive,
    lease_ttl_seconds: positive,
    active_run_retry_seconds: positive,
    failure_retry_seconds: positive,
    max_consecutive_failures: positive,
  }),
  markets: z.object({ default: market }).catchall(market),
  queries: z.strictObject({
    review_site: queries,
    forum: queries,
    blog: queries,
    social: queries,
    video: queries,
    reddit: queries,
  }),
  domain_types: z.record(domain, sourceType),
  system_template: template,
  classify_template: template,
  extract_template: template,
});

const SLOTS = [
  ['classify_template', ['{domains}']],
  [
    'extract_template',
    ['{brand}', '{groups}', '{praise}', '{quote_max}', '{max_items}', '{max_phrases}', '{pages}'],
  ],
] as const;

type Config = z.infer<typeof schema>;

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

function loadCustomerVoice(input: unknown) {
  const result = schema.safeParse(input);
  if (!result.success)
    throw new ConfigError('Invalid customer voice configuration: ' + result.error.message);
  const config = result.data;
  if (config.quote_match_chars > config.quote_max_chars)
    throw new ConfigError('Customer voice quote_match_chars exceeds quote_max_chars');
  checkTemplates(config);
  checkQueries(config);
  return config;
}

export const customerVoice = loadCustomerVoice(value);
