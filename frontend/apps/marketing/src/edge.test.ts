import { describe, expect, it, vi } from 'vite-plus/test';

import { serveMarketingRequest } from './edge';
import type { ApexEnv } from './apex-route';

const env: ApexEnv = {
  ORIGIN_UPSTREAM: 'https://origin.citeladder.com',
  ORIGIN_TOKEN: 'a'.repeat(32),
  PUBLIC_WEBSITE_HOST: 'citeladder.com',
  PUBLIC_APP_ORIGIN: 'https://app.citeladder.com',
};
const notFoundPage = () =>
  new Response('<!doctype html><title>Page not found</title>', {
    status: 404,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
const get = (path: string, accept?: string) =>
  new Request(`https://citeladder.com${path}`, { headers: accept ? { accept } : {} });

describe('marketing Worker edge', () => {
  it('answers apex-owned paths itself, with site headers, before Astro', async () => {
    const render = vi.fn(async () => notFoundPage());
    const response = await serveMarketingRequest(get('/api/v1/auth/me'), env, render);
    expect(response.status).toBe(404);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('x-frame-options')).toBe('DENY');
    expect(render).not.toHaveBeenCalled();
  });

  it.each([
    ['/check-ai-visibility/', 'https://citeladder.com/blog/verify-improve-ai-search-visibility'],
    ['/platform', 'https://citeladder.com/'],
    ['/platform/', 'https://citeladder.com/'],
    ['/platform/citation-intelligence', 'https://citeladder.com/platform/cited-sources'],
    ['/platform/commerce-intelligence/', 'https://citeladder.com/platform/product-visibility'],
    ['/platform/demand-intelligence', 'https://citeladder.com/platform/search-demand'],
    ['/platform/search-intelligence', 'https://citeladder.com/platform/keyword-research'],
    ['/platform/content-intelligence', 'https://citeladder.com/platform/content-optimization'],
    ['/platform/content-briefs', 'https://citeladder.com/platform/content-optimization'],
    ['/mcp', 'https://api.citeladder.com/mcp'],
    ['/openapi.json', 'https://api.citeladder.com/v1/openapi.json'],
    ['/docs/mcp', 'https://docs.citeladder.com/mcp/'],
    ['/docs/mcp/connect/', 'https://docs.citeladder.com/mcp/'],
  ])('permanently redirects %s before Astro', async (path, target) => {
    const render = vi.fn(async () => notFoundPage());
    const response = await serveMarketingRequest(get(path), env, render);
    expect(response.status).toBe(301);
    expect(response.headers.get('location')).toBe(target);
    expect(render).not.toHaveBeenCalled();
  });

  it('answers retired Next.js build files with 410 Gone and unknown pages with 404', async () => {
    const render = vi.fn(async () => notFoundPage());
    const gone = await serveMarketingRequest(
      get('/_next/static/media/Geist_Variable-s.p.20f3xrkj613ah.woff2'),
      env,
      render,
    );
    expect(gone.status).toBe(410);
    expect(render).not.toHaveBeenCalled();
    const missing = await serveMarketingRequest(get('/static/media/font.woff2'), env, render);
    expect(missing.status).toBe(404);
  });

  it('serves the prerendered 404 page as Markdown to agents and as HTML to browsers', async () => {
    const agent = await serveMarketingRequest(
      get('/wp-login.php', 'text/markdown'),
      env,
      async () => notFoundPage(),
    );
    expect(agent.status).toBe(404);
    expect(agent.headers.get('content-type')).toBe('text/markdown; charset=utf-8');
    expect(await agent.text()).toContain('`/wp-login.php`');

    const browser = await serveMarketingRequest(get('/wp-login.php', 'text/html'), env, async () =>
      notFoundPage(),
    );
    expect(browser.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(browser.headers.get('vary')).toBe('Accept');
    expect(await browser.text()).toContain('Page not found');
  });

  it('leaves non-HTML 404s from Astro routes untouched', async () => {
    const json = Response.json({ error: 'missing' }, { status: 404 });
    const response = await serveMarketingRequest(
      get('/api/v1/contact', 'text/markdown'),
      env,
      async () => json,
    );
    expect(response.headers.get('content-type')).toBe('application/json');
    expect(await response.json()).toEqual({ error: 'missing' });
  });

  it('serves llms.txt as Markdown for the homepage when Accept prefers it, and HTML otherwise', async () => {
    const render = vi.fn(async (request: Request) =>
      new URL(request.url).pathname === '/llms.txt'
        ? new Response('# CiteLadder\n', {
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          })
        : new Response('<!doctype html><title>CiteLadder</title>', {
            headers: { 'Content-Type': 'text/html; charset=utf-8' },
          }),
    );
    const markdown = await serveMarketingRequest(get('/', 'text/markdown'), env, render);
    expect(markdown.status).toBe(200);
    expect(markdown.headers.get('content-type')).toBe('text/markdown; charset=utf-8');
    expect(markdown.headers.get('vary')).toBe('Accept');
    expect(await markdown.text()).toBe('# CiteLadder\n');
    const html = await serveMarketingRequest(
      get('/', 'text/html,text/markdown;q=0.5'),
      env,
      render,
    );
    expect(html.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(html.headers.get('vary')).toBe('Accept');
    expect(await html.text()).toBe('<!doctype html><title>CiteLadder</title>');
  });
});
