import { lookup } from 'node:dns/promises';

import { asApiErrorCode } from '@citeladder/contracts/error-codes';
import type {
  CustomerVoiceSiteKind,
  CustomerVoiceSites,
} from '@citeladder/contracts/customer-voice';

import { policy } from '../config.ts';
import type { Database } from '../db/database.ts';
import { ApiError, notFound } from '../errors.ts';
import type { ProjectScope as Scope } from '../projects/brand-profile.ts';
import { defaultSites, SITE_KINDS } from './plan.ts';

const cv = policy.customer_voice;
const DOMAIN = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/u;
const SCHEME = /^[a-z][a-z0-9+.-]*:\/\//u;

export type Resolve = (host: string) => Promise<unknown>;

const LABEL = {
  review_site: 'review sites',
  forum: 'forums',
  blog: 'blogs',
} as const satisfies Record<CustomerVoiceSiteKind, string>;

export function siteDomain(raw: string): string | null {
  const text = raw.trim().toLowerCase();
  try {
    const url = new URL(SCHEME.test(text) ? text : `https://${text}`);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.port)
      return null;
    const host = url.hostname.replace(/^www\./u, '');
    return DOMAIN.test(host) ? host : null;
  } catch {
    return null;
  }
}

function invalid(message: string, details: { kind: CustomerVoiceSiteKind; site: string }) {
  return new ApiError(422, message, {
    code: asApiErrorCode('customer_voice_site_invalid'),
    details,
  });
}

async function reachable(host: string, resolve: Resolve) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timedOut = new Promise<false>((settle) => {
    timer = setTimeout(() => settle(false), cv.site_check_timeout_ms);
  });
  try {
    return await Promise.race([
      resolve(host).then(
        () => true,
        () => false,
      ),
      timedOut,
    ]);
  } finally {
    clearTimeout(timer);
  }
}

function savedRow(db: Database, scope: Scope) {
  return db
    .selectFrom('customer_voice_sites')
    .select(['review_sites', 'forums', 'blogs'])
    .where('workspace_id', '=', scope.workspaceId)
    .where('project_id', '=', scope.projectId)
    .executeTakeFirst();
}

export async function projectSites(
  db: Database,
  scope: Scope,
  countryCode: string,
): Promise<CustomerVoiceSites> {
  const row = await savedRow(db, scope);
  return row
    ? { review_site: row.review_sites, forum: row.forums, blog: row.blogs }
    : defaultSites(countryCode);
}

function normalisedList(kind: CustomerVoiceSiteKind, raw: readonly string[]) {
  const hosts: string[] = [];
  for (const site of raw) {
    const host = siteDomain(site);
    if (!host) throw invalid(`"${site.trim()}" is not a website address`, { kind, site });
    if (!hosts.includes(host)) hosts.push(host);
  }
  if (hosts.length > cv.max_sites_per_kind)
    throw invalid(`Keep up to ${cv.max_sites_per_kind} ${LABEL[kind]}`, {
      kind,
      site: hosts.at(-1) ?? '',
    });
  return hosts;
}

export async function saveSites(
  db: Database,
  scope: Scope,
  input: Readonly<{ sites: CustomerVoiceSites; userId: string; resolve?: Resolve }>,
): Promise<CustomerVoiceSites> {
  const project = await db
    .selectFrom('projects')
    .select('country_code')
    .where('workspace_id', '=', scope.workspaceId)
    .where('id', '=', scope.projectId)
    .executeTakeFirst();
  if (!project) throw notFound('Project');
  const current = await projectSites(db, scope, project.country_code);
  const next = {
    review_site: normalisedList('review_site', input.sites.review_site),
    forum: normalisedList('forum', input.sites.forum),
    blog: normalisedList('blog', input.sites.blog),
  } satisfies CustomerVoiceSites;
  const added = SITE_KINDS.flatMap((kind) =>
    next[kind].filter((host) => !current[kind].includes(host)).map((host) => ({ kind, host })),
  );
  const resolve = input.resolve ?? ((host: string) => lookup(host));
  const checked = await Promise.all(
    added.map(async (site) => ({ ...site, ok: await reachable(site.host, resolve) })),
  );
  const unreachable = checked.find((site) => !site.ok);
  if (unreachable)
    throw invalid(`Couldn't find ${unreachable.host}. Check the spelling.`, {
      kind: unreachable.kind,
      site: unreachable.host,
    });
  const at = new Date();
  const values = {
    review_sites: next.review_site,
    forums: next.forum,
    blogs: next.blog,
    updated_by_user_id: input.userId,
    updated_at: at,
  };
  await db
    .insertInto('customer_voice_sites')
    .values({ workspace_id: scope.workspaceId, project_id: scope.projectId, ...values })
    .onConflict((conflict) => conflict.columns(['workspace_id', 'project_id']).doUpdateSet(values))
    .execute();
  return next;
}
