import { sql } from 'kysely';

import { policy } from '../config.ts';
import type { Database } from '../db/database.ts';
import type { ProjectScope } from '../projects/brand-profile.ts';
import type { Finding } from './detail.ts';
import { listedNames, ruleOn, type Rules } from './subjects.ts';

const { alerts } = policy;
const errorText = (value: string | null) => (value ?? '').slice(0, alerts.error_max_chars);

function objectionFinding(
  input: { sourceKind: 'probe_launch' | 'customer_voice_run'; sourceId: string; rules: Rules },
  names: readonly string[],
): Finding[] {
  const rule = ruleOn(input.rules, 'new_objection');
  if (!rule || !names.length) return [];
  return [
    {
      sourceKind: input.sourceKind,
      sourceId: input.sourceId,
      dedupeKey: `new_objection:${input.sourceId}`,
      subjectIds: [],
      detail: {
        kind: 'new_objection',
        origin: input.sourceKind === 'probe_launch' ? 'probe' : 'customer_voice',
        names: listedNames(names),
        total: new Set(names).size,
        threshold: rule.threshold,
      },
    },
  ];
}

export async function probeLaunchFindings(
  db: Database,
  scope: ProjectScope,
  input: { launchId: string; rules: Rules },
): Promise<Finding[]> {
  const groups = await db
    .selectFrom('probe_labellings as l')
    .innerJoin('probe_answer_items as i', (join) =>
      join.onRef('i.labelling_id', '=', 'l.id').onRef('i.workspace_id', '=', 'l.workspace_id'),
    )
    .innerJoin('probe_objection_groups as g', (join) =>
      join
        .onRef('g.id', '=', 'i.objection_group_id')
        .onRef('g.workspace_id', '=', 'i.workspace_id')
        .onRef('g.created_at', '>=', 'l.created_at'),
    )
    .select('g.name')
    .distinct()
    .where('l.workspace_id', '=', scope.workspaceId)
    .where('l.project_id', '=', scope.projectId)
    .where('l.launch_id', '=', input.launchId)
    .execute();
  return objectionFinding(
    { sourceKind: 'probe_launch', sourceId: input.launchId, rules: input.rules },
    groups.map((group) => group.name),
  );
}

export async function customerVoiceFindings(
  db: Database,
  scope: ProjectScope,
  input: { runId: string; rules: Rules },
): Promise<Finding[]> {
  const run = await db
    .selectFrom('customer_voice_runs')
    .select(['id', 'status', 'error_code', 'created_at'])
    .where('workspace_id', '=', scope.workspaceId)
    .where('project_id', '=', scope.projectId)
    .where('id', '=', input.runId)
    .executeTakeFirst();
  if (!run) return [];
  if (run.status === 'failed') {
    const rule = ruleOn(input.rules, 'run_failed');
    if (!rule) return [];
    return [
      {
        sourceKind: 'customer_voice_run',
        sourceId: run.id,
        dedupeKey: `run_failed:${run.id}`,
        subjectIds: [],
        detail: {
          kind: 'run_failed',
          run: 'customer_voice',
          run_id: run.id,
          error: errorText(run.error_code),
          threshold: rule.threshold,
        },
      },
    ];
  }
  if (run.status !== 'succeeded') return [];
  const groups = await db
    .selectFrom('customer_voice_mentions as m')
    .innerJoin('probe_objection_groups as g', (join) =>
      join
        .onRef('g.id', '=', 'm.objection_group_id')
        .onRef('g.workspace_id', '=', 'm.workspace_id'),
    )
    .select('g.name')
    .distinct()
    .where('m.workspace_id', '=', scope.workspaceId)
    .where('m.project_id', '=', scope.projectId)
    .where('m.run_id', '=', run.id)
    .where('g.created_at', '>=', run.created_at)
    .execute();
  return objectionFinding(
    { sourceKind: 'customer_voice_run', sourceId: run.id, rules: input.rules },
    groups.map((group) => group.name),
  );
}

export async function crawlFindings(
  db: Database,
  scope: ProjectScope,
  input: { crawlId: string; rules: Rules },
): Promise<Finding[]> {
  const rule = ruleOn(input.rules, 'crawl_failed');
  if (!rule) return [];
  const crawl = await db
    .selectFrom('site_crawls')
    .select(['id', 'status', 'error_message'])
    .where('workspace_id', '=', scope.workspaceId)
    .where('project_id', '=', scope.projectId)
    .where('id', '=', input.crawlId)
    .executeTakeFirst();
  if (crawl?.status !== 'failed') return [];
  return [
    {
      sourceKind: 'site_crawl',
      sourceId: crawl.id,
      dedupeKey: `crawl_failed:${crawl.id}`,
      subjectIds: [],
      detail: {
        kind: 'crawl_failed',
        crawl_id: crawl.id,
        error: errorText(crawl.error_message),
        threshold: rule.threshold,
      },
    },
  ];
}

async function stallFindings(db: Database, scope: ProjectScope, rules: Rules): Promise<Finding[]> {
  const rule = ruleOn(rules, 'log_source_stalled');
  if (!rule) return [];
  const sources = await db
    .selectFrom('crawl_log_sources')
    .select(['id', 'host', 'stall_reason', 'stalled_at'])
    .where('workspace_id', '=', scope.workspaceId)
    .where('project_id', '=', scope.projectId)
    .where('status', '=', 'active')
    .where('stall_reason', 'is not', null)
    .where('stalled_at', 'is not', null)
    .execute();
  return sources.flatMap(({ id, host, stall_reason: reason, stalled_at: at }) =>
    reason && at
      ? [
          {
            sourceKind: 'crawl_log_source',
            sourceId: id,
            dedupeKey: `log_source_stalled:${id}:${at.toISOString()}`,
            subjectIds: [],
            detail: {
              kind: 'log_source_stalled',
              source_name: host,
              reason,
              threshold: rule.threshold,
            },
          } satisfies Finding,
        ]
      : [],
  );
}

async function crawlerErrorFindings(
  db: Database,
  scope: ProjectScope,
  rules: Rules,
): Promise<Finding[]> {
  const rule = ruleOn(rules, 'crawler_errors');
  if (!rule) return [];
  const day = await db
    .selectFrom('bot_activity_daily')
    .select([
      sql<string>`reporting_date::text`.as('reporting_date'),
      sql<number>`sum(requests)::int`.as('requests'),
      sql<number>`(sum(requests) filter (where status_code >= ${alerts.crawler_error_status_from}))::int`.as(
        'errors',
      ),
    ])
    .where('workspace_id', '=', scope.workspaceId)
    .where('project_id', '=', scope.projectId)
    .groupBy('reporting_date')
    .orderBy('reporting_date', 'desc')
    .limit(1)
    .executeTakeFirst();
  if (!day || day.requests < alerts.crawler_errors_min_requests) return [];
  const errors = day.errors ?? 0;
  if ((errors / day.requests) * 100 < (rule.threshold ?? 0) || errors === 0) return [];
  return [
    {
      sourceKind: 'crawl_logs',
      sourceId: scope.projectId,
      dedupeKey: `crawler_errors:${day.reporting_date}`,
      subjectIds: [],
      detail: {
        kind: 'crawler_errors',
        reporting_date: day.reporting_date,
        errors,
        requests: day.requests,
        threshold: rule.threshold,
      },
    },
  ];
}

export async function crawlLogFindings(
  db: Database,
  scope: ProjectScope,
  rules: Rules,
): Promise<Finding[]> {
  const [stalls, errors] = await Promise.all([
    stallFindings(db, scope, rules),
    crawlerErrorFindings(db, scope, rules),
  ]);
  return [...stalls, ...errors];
}
