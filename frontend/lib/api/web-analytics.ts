import { queryOptions } from '@tanstack/react-query';
import type { z } from 'zod';

import {
  webAnalyticsReportSchema,
  type webAnalyticsBreakdownKindSchema,
  type webAnalyticsRangeSchema,
} from '@citeladder/contracts/web-analytics';
import { strictValidate } from '@citeladder/contracts/validation';

import { apiClient } from './client';
import { queryKeys } from './query-keys';
import type { ProjectScope } from './query-keys/scope';
import { withQuery } from './shared';

export type WebAnalyticsReport = z.infer<typeof webAnalyticsReportSchema>;
export type ReadyWebAnalyticsReport = Extract<WebAnalyticsReport, { kind: 'ready' }>;
export type WebAnalyticsRange = z.infer<typeof webAnalyticsRangeSchema>;
export type WebAnalyticsBreakdownKind = z.infer<typeof webAnalyticsBreakdownKindSchema>;
export type WebAnalyticsBreakdown =
  ReadyWebAnalyticsReport['breakdowns'][WebAnalyticsBreakdownKind];
export type WebAnalyticsRow = Extract<WebAnalyticsBreakdown, { kind: 'ready' }>['rows'][number];
export type WebAnalyticsSeries = ReadyWebAnalyticsReport['source_trend'][number];

export const webAnalyticsQueries = {
  report: (scope: ProjectScope, range: WebAnalyticsRange) =>
    queryOptions({
      queryKey: queryKeys.webAnalytics.report(scope, range),
      queryFn: async ({ signal }) =>
        strictValidate(
          webAnalyticsReportSchema,
          await apiClient.get(
            withQuery(
              '/projects/' + scope.projectId + '/web-analytics',
              new URLSearchParams({ range }),
            ),
            { signal, workspaceId: scope.workspaceId },
          ),
          'web-analytics',
        ),
    }),
};
