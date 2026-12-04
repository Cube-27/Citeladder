import type { CommerceMarketplaces } from '@citeladder/contracts/commerce-suite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createApp } from '../src/app.ts';
import { auditRuntime } from '../src/audits/config.ts';
import { importCatalog } from './commerce-support.ts';
import { auditTenant } from './audit-fixtures.ts';
import { addCompetitor, recordAnswer } from './commerce-answer-fixtures.ts';
import { asOwner, sessionToken, testConfig, testDatabase } from './support.ts';
import { VisibilityFixtures } from './visibility-fixtures.ts';

const db = testDatabase(),
  fixtures = new VisibilityFixtures(db),
  runtime = { ...auditRuntime({}), activeLimit: 10 },
  config = testConfig(),
  app = createApp(config, db);
const tasks: string[] = [];

type Tenant = Awaited<ReturnType<typeof auditTenant>>;
const CATALOG = [
  'link,title,brand,price,currency,category',
  'https://shop.example/products/road,Acme Road Runner,Acme,120,USD,Road',
  'https://shop.example/products/trail,Acme Trail Climber,Acme,,,Trail',
].join('\n');

async function answer(t: Tenant, text: string, merchants: Record<string, string>) {
  const { taskId } = await recordAnswer(db, t, text, { runtime, worker: 'marketplaces-worker' });
  tasks.push(taskId);
  for (const [product, host] of Object.entries(merchants))
    await asOwner((owner) =>
      owner
        .updateTable('commerce_recommendation_observations')
        .set({ merchant_domain: host })
        .where('task_id', '=', taskId)
        .where('observed_product', '=', product)
        .execute(),
    );
}

async function read(t: Tenant, workspace = t.workspaceId) {
  const token = await sessionToken({ sub: t.userId, ver: 0 });
  const response = await app.request(`/api/v1/projects/${t.projectId}/commerce/marketplaces`, {
    headers: { 'x-workspace-id': workspace, cookie: `${config.session.cookieName}=${token}` },
  });
  return { status: response.status, body: (await response.json()) as CommerceMarketplaces };
}

let t: Tenant;
let foreign: Tenant;

beforeAll(async () => {
  t = await auditTenant(db, fixtures);
  foreign = await auditTenant(db, fixtures);
  for (const tenant of [t, foreign])
    await importCatalog(
      db,
      { workspaceId: tenant.workspaceId, projectId: tenant.projectId },
      CATALOG,
    );
  await addCompetitor(db, t, 'Rival Pacer');
  await answer(t, '1. Rival Pacer for tempo days\n2. Acme Road Runner for daily miles', {
    'Acme Road Runner': 'amazon.in',
    'Rival Pacer': 'flipkart.com',
  });
  await answer(t, '1. Acme Road Runner is the pick\n2. Rival Pacer close behind', {
    'Acme Road Runner': 'amazon.in',
    'Rival Pacer': 'flipkart.com',
  });
  await answer(t, '1. Rival Pacer is the best value', { 'Rival Pacer': 'myntra.com' });
  await answer(foreign, '1. Acme Road Runner for daily miles', {
    'Acme Road Runner': 'foreign.example',
  });
});

afterAll(async () => {
  if (tasks.length) {
    await db.deleteFrom('execution_cost_projections').where('task_id', 'in', tasks).execute();
    await asOwner((owner) =>
      owner.deleteFrom('provider_attempts').where('task_id', 'in', tasks).execute(),
    );
  }
  await fixtures.cleanup();
  await db.destroy();
});

describe('Marketplaces read', () => {
  it('ranks the brand per prompt and merchant, with the brand holding the top slot', async () => {
    const { status, body } = await read(t);
    expect(status).toBe(200);
    expect(body).toMatchObject({
      window_days: 30,
      executions: 3,
      top_rank: 10,
      prompt_total: 1,
      prompts_in_top: 1,
      merchants: [
        { domain: 'amazon.in', answers: 2 },
        { domain: 'flipkart.com', answers: 2 },
        { domain: 'myntra.com', answers: 1 },
      ],
    });
    expect(body.prompts).toHaveLength(1);
    expect(body.prompts[0]).toMatchObject({
      prompt_id: t.promptId,
      answers: 3,
      ranks: [{ domain: 'amazon.in', rank: 1 }],
      leader: { brand: 'Rival', owned: false },
    });
  });

  it('reads only the authorized workspace’s answers', async () => {
    const theirs = await read(foreign);
    expect(theirs.body.merchants).toEqual([{ domain: 'foreign.example', answers: 1 }]);
    expect(theirs.body.prompts[0]).toMatchObject({
      ranks: [{ domain: 'foreign.example', rank: 1 }],
      leader: { brand: 'Acme', owned: true },
    });
    expect((await read(t, foreign.workspaceId)).status).toBe(404);
  });
});
