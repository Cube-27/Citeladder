import {
  webAnalyticsRangeSchema,
  webAnalyticsReportSchema,
} from '@citeladder/contracts/web-analytics';

import { readWebAnalytics } from '../web-analytics/read.ts';
import { defineGetRoute } from './define.ts';

export const webAnalyticsRoutes = [
  defineGetRoute({
    family: 'web-analytics',
    authorize: 'project',
    path: '/api/v1/projects/{project_id}/web-analytics',
    params: {
      path: { project_id: { scalar: { kind: 'uuid' }, required: true } },
      query: {
        range: {
          scalar: { kind: 'literal', values: webAnalyticsRangeSchema.options },
          required: true,
        },
      },
    },
    response: webAnalyticsReportSchema,
    async handle({ c, db }, { path, query }) {
      return readWebAnalytics(db, {
        workspaceId: c.get('workspace').workspaceId,
        projectId: path.project_id,
        range: query.range,
      });
    },
  }),
];
