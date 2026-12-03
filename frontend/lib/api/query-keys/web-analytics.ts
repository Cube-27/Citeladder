import { scopedKeys, type ProjectScope } from './scope';

const webAnalytics = scopedKeys('web-analytics');
export const webAnalyticsKeys = {
  ...webAnalytics,
  report: (scope: ProjectScope, range: string) => webAnalytics.read('report', scope, range),
};
