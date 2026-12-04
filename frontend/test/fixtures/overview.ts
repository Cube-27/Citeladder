import { http, HttpResponse, type JsonBodyType } from 'msw';

export function pendingOverviewHandlers(asked: string[]) {
  return [
    http.get('/api/v1/*', ({ request }) => {
      asked.push(new URL(request.url).pathname.replace(/^\/api\/v1\/projects\/[^/]+\//u, ''));
      return new Promise<never>(() => {});
    }),
  ];
}

export function recordedProjectRead(
  projectId: string,
  path: string,
  label: string,
  asked: string[],
  body: JsonBodyType,
) {
  return http.get(`/api/v1/projects/${projectId}/${path}`, ({ request }) => {
    asked.push(`${label}${new URL(request.url).search}`);
    return HttpResponse.json(body);
  });
}
