import {
  customerVoiceDepthSchema,
  customerVoiceEstimateSchema,
  customerVoiceOverviewSchema,
  customerVoicePeriodSchema,
  customerVoiceRunRequestSchema,
  customerVoiceRunSchema,
  customerVoiceRunsSchema,
  customerVoiceScheduleRequestSchema,
  customerVoiceScheduleSchema,
  customerVoiceSitesSchema,
  customerVoiceSourceSchema,
} from '@citeladder/contracts/customer-voice';
import { z } from 'zod';

import { policy } from '../config.ts';
import {
  CUSTOMER_VOICE_EXPORT_COLUMNS,
  customerVoiceExportRows,
} from '../customer-voice/export.ts';
import { customerVoiceOverview, customerVoiceRuns } from '../customer-voice/reads.ts';
import { cancelRun, createRun, estimateRun } from '../customer-voice/runs.ts';
import { setSchedule } from '../customer-voice/schedule.ts';
import { saveSites } from '../customer-voice/sites.ts';
import { inTransaction } from '../db/database.ts';
import { readBody } from '../http/body.ts';
import { csvDownload } from '../http/table-export.ts';
import { defineGetRoute, definePostRoute, definePutRoute, projectScopeOf } from './define.ts';

const activeProject = { family: 'customer-voice', authorize: 'active-project' } as const;
const root = '/api/v1/projects/{project_id}/customer-voice';
const uuid = { scalar: { kind: 'uuid' }, required: true } as const;
const projectPath = { project_id: uuid } as const;
const runPath = { ...projectPath, run_id: uuid } as const;
const cv = policy.customer_voice;

export const customerVoiceRoutes = [
  defineGetRoute({
    ...activeProject,
    path: root,
    params: {
      path: projectPath,
      query: {
        sources: {
          scalar: { kind: 'literal', values: customerVoiceSourceSchema.options },
          list: true,
        },
        period: { scalar: { kind: 'literal', values: customerVoicePeriodSchema.options } },
      },
    },
    response: customerVoiceOverviewSchema,
    handle: ({ c, db }, { path, query }) =>
      customerVoiceOverview(db, projectScopeOf(c, path.project_id), {
        sources: query.sources?.length ? query.sources : null,
        period: query.period ?? 'all',
      }),
  }),
  defineGetRoute({
    ...activeProject,
    path: `${root}/runs`,
    params: { path: projectPath, query: {} },
    response: customerVoiceRunsSchema,
    handle: ({ c, db }, { path }) => customerVoiceRuns(db, projectScopeOf(c, path.project_id)),
  }),
  defineGetRoute({
    ...activeProject,
    path: `${root}/estimate`,
    params: {
      path: projectPath,
      query: {
        depth: { scalar: { kind: 'literal', values: customerVoiceDepthSchema.options } },
        sources: {
          scalar: { kind: 'literal', values: customerVoiceSourceSchema.options },
          list: true,
        },
      },
    },
    response: customerVoiceEstimateSchema,
    handle: ({ c, db }, { path, query }) =>
      estimateRun(db, projectScopeOf(c, path.project_id), {
        depth: query.depth ?? cv.default_depth,
        sources: query.sources?.length ? query.sources : cv.default_sources,
      }),
  }),
  definePostRoute({
    ...activeProject,
    path: `${root}/runs`,
    capability: 'run',
    status: 201,
    params: { path: projectPath, query: {} },
    body: customerVoiceRunRequestSchema,
    response: customerVoiceRunSchema,
    async handle({ c, db }, { path }) {
      const scope = projectScopeOf(c, path.project_id);
      const input = await readBody(c, customerVoiceRunRequestSchema);
      const userId = c.get('user').id;
      return inTransaction(db, async (trx) => {
        const run = await createRun(trx, scope, { ...input, trigger: { kind: 'manual', userId } });
        if (input.repeat !== 'once')
          await setSchedule(trx, scope, { ...input, cadence: input.repeat, userId });
        return run;
      });
    },
  }),
  definePostRoute({
    ...activeProject,
    path: `${root}/runs/{run_id}/cancel`,
    capability: 'write',
    params: { path: runPath, query: {} },
    response: customerVoiceRunSchema,
    handle: ({ c, db }, { path }) => cancelRun(db, projectScopeOf(c, path.project_id), path.run_id),
  }),
  definePutRoute({
    ...activeProject,
    path: `${root}/schedule`,
    capability: 'write',
    params: { path: projectPath, query: {} },
    body: customerVoiceScheduleRequestSchema,
    response: customerVoiceScheduleSchema.nullable(),
    async handle({ c, db }, { path }) {
      const input = await readBody(c, customerVoiceScheduleRequestSchema);
      return setSchedule(db, projectScopeOf(c, path.project_id), {
        ...input,
        userId: c.get('user').id,
      });
    },
  }),
  definePutRoute({
    ...activeProject,
    path: `${root}/sites`,
    capability: 'write',
    params: { path: projectPath, query: {} },
    body: customerVoiceSitesSchema,
    response: customerVoiceSitesSchema,
    async handle({ c, db }, { path }) {
      const sites = await readBody(c, customerVoiceSitesSchema);
      return saveSites(db, projectScopeOf(c, path.project_id), {
        sites,
        userId: c.get('user').id,
      });
    },
  }),
  defineGetRoute({
    family: 'customer-voice',
    authorize: 'project',
    path: `${root}/export`,
    params: { path: projectPath, query: {} },
    raw: true,
    response: z.string().meta({ format: 'binary' }),
    async handle({ c, db }, { path }) {
      const rows = await customerVoiceExportRows(db, projectScopeOf(c, path.project_id));
      return csvDownload('customer-voice.csv', CUSTOMER_VOICE_EXPORT_COLUMNS, [rows]);
    },
  }),
];
