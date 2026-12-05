import { readdir, readFile, writeFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  headersRule,
  SECURITY_HEADERS,
  STABLE_ASSET_CACHE_CONTROL,
} from '../lib/config/security-headers.ts';
import { DOCS_ORIGIN } from '../lib/config/docs.ts';

const root = process.argv[2]
  ? pathToFileURL(`${resolve(process.argv[2])}${sep}`)
  : new URL('../apps/marketing/dist/', import.meta.url);
const files = await readdir(new URL('client/', root), { recursive: true });
const docsRedirects = new Set(
  (await readFile(new URL('../apps/docs/public/_redirects', import.meta.url), 'utf8'))
    .split('\n')
    .map((line) => line.trim().split(/\s+/u)[0])
    .filter((path) => path?.startsWith('/')),
);
const docsOrigins = new Set([new URL(DOCS_ORIGIN).origin, 'https://docs.citeladder.com']);
function parsedUrl(value) {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}
const localEnvs = await Promise.all(
  ['.env', '.env.local', '.env.production', '.env.production.local'].map((name) =>
    readFile(new URL(`../${name}`, import.meta.url), 'utf8').then(
      (text) => parseEnv(text),
      () => ({}),
    ),
  ),
);
const turnstileSecrets = [process.env, ...localEnvs]
  .flatMap((source) => [source.TURNSTILE_SECRET_KEY, source.PUBLIC_TURNSTILE_SECRET_KEY])
  .filter((value) => typeof value === 'string' && value.length > 0);
const privateNames = new Set([
  '.env',
  '.dev.vars',
  'wrangler.json',
  'wrangler.jsonc',
  'worker-configuration.d.ts',
]);
for (const file of files) {
  if (/\.(js|html)$/.test(file)) {
    const content = await readFile(new URL(`client/${file}`, root), 'utf8'); // NOSONAR
    const urls = (content.match(/https?:\/\/[^\s"'`<>\\]+/gu) ?? []).map(parsedUrl);
    const hasMailEndpoint = urls.some((url) => url?.hostname === 'api.resend.com');
    const redirected = urls.find(
      (url) => url && docsOrigins.has(url.origin) && docsRedirects.has(url.pathname),
    );
    if (file.endsWith('.html') && redirected) {
      throw new Error(`${file} links to the redirected docs URL ${redirected}; link its target.`);
    }
    if (content.includes('RESEND_API_KEY') || hasMailEndpoint) {
      throw new Error(`Server-only contact email code in marketing client output: ${file}`);
    }
    if (
      content.includes('TURNSTILE_SECRET_KEY') ||
      turnstileSecrets.some((secret) => content.includes(secret))
    ) {
      throw new Error(`Turnstile secret in marketing client output: ${file}`);
    }
  }
  const privateSegment = file
    .split(/[/\\]/)
    .some(
      (segment) =>
        privateNames.has(segment) ||
        segment.startsWith('.env.') ||
        segment.startsWith('.dev.vars.'),
    );
  if (privateSegment) {
    throw new Error(`Private file in marketing output: ${file}`);
  }
}
const server = await readFile(new URL('server/entry.mjs', root), 'utf8');
if (!server) throw new Error('Marketing Worker entry is empty.');
const headers = await readFile(new URL('client/_headers', root), 'utf8');
const unindexed = [
  ...files
    .filter((file) => file.startsWith('research/') && file.endsWith('.json'))
    .map((file) => `/${file}`),
  '/manifest.webmanifest',
];
await writeFile(
  new URL('client/_headers', root),
  [
    headersRule('/*', SECURITY_HEADERS),
    headersRule('/fonts/*', { 'Cache-Control': STABLE_ASSET_CACHE_CONTROL }),
    headersRule('/favicon.ico', { 'Cache-Control': STABLE_ASSET_CACHE_CONTROL }),
    ...unindexed.map((path) => headersRule(path, { 'X-Robots-Tag': 'noindex' })),
    headers,
  ].join('\n'),
);
const pages = files
  .filter((file) => file.endsWith('.html') && file !== '404.html' && file !== 'index.html')
  .map((file) => `/${file.slice(0, -'.html'.length)}`);
await writeFile(
  new URL('client/_redirects', root),
  pages.map((path) => `${path}/ ${path} 301\n`).join(''),
);
await writeFile(
  new URL('client/.assetsignore', root),
  '_worker.js\n_routes.json\n.env*\n.dev.vars*\n*.map\n',
);
console.log(`Marketing Worker output checked: ${files.length} files.`);
