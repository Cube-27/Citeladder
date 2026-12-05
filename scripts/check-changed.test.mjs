import assert from 'node:assert/strict';
import { test } from 'node:test';

import { brokenLinks, planChecks } from './check-changed.mjs';

const BASE = 'a'.repeat(40);
const names = (paths) =>
  planChecks({ changed: paths, present: paths, base: BASE }).steps.map(({ name }) => name);

test('runs only the checks of the owners the changed paths select', () => {
  assert.deepEqual(names(['docs/DEVELOPMENT.md']), [
    'Source token size',
    'Markdown whitespace',
    'Markdown relative links',
  ]);
  assert.deepEqual(names(['frontend/lib/api/client.ts']), [
    'Vite+ format and lint (frontend files)',
    'Source token size',
    'Frontend TypeScript',
    'Design-system and architecture policy',
    'Frontend complexity policy',
    'Browser support matrix',
    'API contract policy',
  ]);
  const api = names(['frontend/services/api/src/routes/projects.ts']);
  assert.equal(api.includes('API service TypeScript'), true);
  assert.equal(api.includes('API route ownership'), true);
  assert.equal(api.includes('API contract policy'), false);
});

test('formats only the files that still exist', () => {
  const { steps } = planChecks({
    changed: ['frontend/lib/kept.ts', 'frontend/lib/deleted.ts', 'frontend/components/a.astro'],
    present: ['frontend/lib/kept.ts', 'frontend/components/a.astro'],
    base: BASE,
    fix: true,
  });
  const lint = steps.filter(({ stage }) => stage === 'format').map(({ args }) => args);
  assert.deepEqual(lint, [
    ['exec', 'vp', 'check', '--fix', '--no-error-on-unmatched-pattern', 'lib/kept.ts'],
    ['exec', 'vp', 'lint', '--no-error-on-unmatched-pattern', 'components/a.astro'],
  ]);
});

test('reports relative links to missing files outside code', () => {
  const text = [
    '[ok](./guide.md#setup) [gone](../missing.md) [web](https://x.test) [here](#top)',
    '[site](/pricing) `[code](nowhere.md)`',
    '```',
    '[fenced](absent.md)',
    '```',
  ].join('\n');
  const exists = (path) => path === 'docs/guide.md';
  assert.deepEqual(brokenLinks('docs/README.md', text, exists), ['docs/README.md: ../missing.md']);
});
