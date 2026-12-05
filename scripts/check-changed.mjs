#!/usr/bin/env node

import { spawn } from 'node:child_process';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  API_GENERATED_CHECKS,
  schemaAuthorityFailure,
  tableWriterFailure,
} from './api-static-checks.mjs';
import { classifyPaths } from './ci-changes.mjs';
import { claimMachineSlot, claimWorktree } from './check-slots.mjs';
import { gitPaths, workingDiffPaths } from './working-diff.mjs';

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const frontendRoot = join(repositoryRoot, 'frontend');
const FRONTEND_FORMATTED = /\.(?:[cm]?[jt]sx?|css|json|md|ya?ml)$/u;
const ROOT_FORMATTED = /\.(?:[cm]?[jt]sx?|css|json)$/u;
const MARKDOWN_LINK = /\]\(<?([^)\s>]+)>?(?:\s+"[^"]*")?\)/gu;
const NOT_A_FILE_LINK = /^(?:[a-z][a-z0-9+.-]*:|#|\/)/iu;
const STAGES = { format: 'format', check: 'check' };
const LEFT_TO_CI =
  'tests, builds, E2E, duplication (jscpd), dead code (knip), docs browser checks, generated DB types';

const inFrontend = (path) => path.startsWith('frontend/');
const fromFrontend = (path) => path.slice('frontend/'.length);

const pnpm = (name, args, env) => ({
  name,
  stage: STAGES.check,
  command: 'pnpm',
  args,
  cwd: frontendRoot,
  env,
});
const apiScript = (name, ...args) => pnpm(name, ['--filter', '@citeladder/api', ...args]);
const inline = (name, failure) => ({ name, stage: STAGES.check, failure });

export function brokenLinks(file, text, exists) {
  const prose = text.replaceAll(/^`{3}[\s\S]*?^`{3}/gmu, '').replaceAll(/`[^`\n]*`/gu, '');
  return [...prose.matchAll(MARKDOWN_LINK)]
    .map(([, target]) => target)
    .filter((target) => !NOT_A_FILE_LINK.test(target))
    .filter((target) => !exists(join(dirname(file), decodeURIComponent(target.split('#')[0]))))
    .map((target) => `${file}: ${target}`);
}

function lintSteps(present, fix) {
  const vpCheck = fix ? ['check', '--fix'] : ['check'];
  const frontendFiles = present.filter(inFrontend);
  const formatted = frontendFiles.filter((path) => FRONTEND_FORMATTED.test(path)).map(fromFrontend);
  const astro = frontendFiles.filter((path) => path.endsWith('.astro')).map(fromFrontend);
  const outside = present.filter((path) => !inFrontend(path) && ROOT_FORMATTED.test(path));
  const unmatched = '--no-error-on-unmatched-pattern';
  return [
    formatted.length && {
      ...pnpm('Vite+ format and lint (frontend files)', [
        'exec',
        'vp',
        ...vpCheck,
        unmatched,
        ...formatted,
      ]),
      stage: STAGES.format,
    },
    astro.length && {
      ...pnpm('Vite+ lint (Astro files)', ['exec', 'vp', 'lint', unmatched, ...astro]),
      stage: STAGES.format,
    },
    outside.length && {
      name: 'Vite+ format and lint (files outside frontend)',
      stage: STAGES.format,
      command: join(frontendRoot, 'node_modules/.bin/vp'),
      args: [...vpCheck, unmatched, ...outside],
      cwd: repositoryRoot,
    },
  ].filter(Boolean);
}

function policyTestSteps(changed) {
  const classifier = changed.some((path) => /^scripts\/[^/]+\.(?:mjs|json)$/u.test(path));
  const design = changed.some(
    (path) => path.startsWith('frontend/scripts/') || path.startsWith('scripts/frontend/'),
  );
  return [
    classifier && {
      name: 'CI classifier tests',
      stage: STAGES.check,
      command: 'node',
      args: ['--test', 'scripts/*.test.mjs'],
      cwd: repositoryRoot,
    },
    design && {
      name: 'Design policy tests',
      stage: STAGES.check,
      command: 'node',
      args: ['--test', '../scripts/frontend/*.test.mjs'],
      cwd: frontendRoot,
    },
  ].filter(Boolean);
}

function frontendSteps(base) {
  const env = { ...process.env, COMPLEXITY_BASE_SHA: base };
  return [
    pnpm('Frontend TypeScript', ['exec', 'tsc', '--noEmit']),
    pnpm('Design-system and architecture policy', ['check:policy'], env),
    pnpm('Frontend complexity policy', ['check:complexity', '--', '--check-policy-diff', base]),
    pnpm('Browser support matrix', ['check:compat']),
  ];
}

function apiSteps(base) {
  return [
    apiScript('API service TypeScript', 'typecheck', '--incremental'),
    ...API_GENERATED_CHECKS.map(({ name, script }) => apiScript(name, script, '--check')),
    inline('API service schema authority', schemaAuthorityFailure),
    apiScript('API route ownership', 'check:routes'),
    inline('API table-writer allowlist', () => tableWriterFailure(base)),
    pnpm('API complexity policy', ['check:complexity:api', '--', '--check-policy-diff', base]),
  ];
}

function markdownSteps(markdown, base) {
  if (!markdown.length) return [];
  const exists = (path) => existsSync(join(repositoryRoot, path));
  return [
    {
      name: 'Markdown whitespace',
      stage: STAGES.check,
      command: 'git',
      args: ['diff', '--check', base, '--', ...markdown],
      cwd: repositoryRoot,
    },
    inline('Markdown relative links', () => {
      const broken = markdown.flatMap((file) =>
        brokenLinks(file, readFileSync(join(repositoryRoot, file), 'utf8'), exists),
      );
      return broken.length ? `Links to missing files:\n${broken.join('\n')}` : null;
    }),
  ];
}

export function planChecks({ changed, present, base, fix = false }) {
  const owners = classifyPaths(changed);
  const steps = [
    ...lintSteps(present, fix),
    {
      name: 'Source token size',
      stage: STAGES.check,
      command: 'node',
      args: ['frontend/scripts/check-token-size.mjs', '--base', base],
      cwd: repositoryRoot,
    },
    ...policyTestSteps(changed),
    ...(owners.frontend ? frontendSteps(base) : []),
    ...(owners.contract && !owners.api ? [pnpm('API contract policy', ['check:contract'])] : []),
    ...(owners.api ? apiSteps(base) : []),
    ...markdownSteps(
      present.filter((path) => path.endsWith('.md')),
      base,
    ),
  ];
  return { owners, steps };
}

const logPathFor = (logDirectory, name) =>
  join(logDirectory, `${name.toLowerCase().replaceAll(/[^a-z0-9]+/gu, '-')}.log`);

function runCommand(step, logPath) {
  const log = openSync(logPath, 'w');
  return new Promise((done) => {
    const child = spawn(step.command, step.args, {
      cwd: step.cwd,
      env: step.env ?? process.env,
      stdio: ['ignore', log, log],
    });
    child.on('error', (error) => done(error.message));
    child.on('close', (code) => done(code === 0 ? null : `exit ${code}`));
  }).finally(() => closeSync(log));
}

async function runStep(step, logDirectory) {
  const started = performance.now();
  const logPath = logPathFor(logDirectory, step.name);
  let failure;
  if (step.failure) {
    try {
      failure = step.failure();
    } catch (error) {
      failure = String(error?.stack ?? error);
    }
  } else {
    const error = await runCommand(step, logPath);
    failure =
      error &&
      `${readFileSync(logPath, 'utf8').split(/\r?\n/u).slice(-60).join('\n')}\nFull output: ${logPath}`;
  }
  const seconds = ((performance.now() - started) / 1000).toFixed(1);
  process.stdout.write(`${failure ? '✗' : '✓'} ${step.name} (${seconds}s)\n`);
  if (failure) process.stderr.write(`${failure}\n\n`);
  return failure ? step.name : null;
}

async function runPool(steps, logDirectory) {
  const queue = [...steps];
  const failed = [];
  const workers = Array.from({ length: Math.min(4, availableParallelism()) }, async () => {
    for (let step = queue.shift(); step; step = queue.shift()) {
      const name = await runStep(step, logDirectory);
      if (name) failed.push(name);
    }
  });
  await Promise.all(workers);
  return failed;
}

async function main() {
  const started = performance.now();
  const fix = process.argv.includes('--fix');
  const base = gitPaths(repositoryRoot, ['merge-base', 'origin/main', 'HEAD'])[0];
  const changed = workingDiffPaths(repositoryRoot);
  const present = changed.filter((path) => existsSync(join(repositoryRoot, path)));
  if (!changed.length) {
    process.stdout.write('No changes against origin/main; nothing to check.\n');
    return 0;
  }
  const { owners, steps } = planChecks({ changed, present, base, fix });
  const selected = Object.keys(owners).filter((owner) => owners[owner]);
  process.stdout.write(
    `Base ${base.slice(0, 9)} (merge-base with origin/main), ${changed.length} changed files; CI owners: ${selected.join(', ') || 'none'}.\n`,
  );
  const gitDirectory = gitPaths(repositoryRoot, ['rev-parse', '--absolute-git-dir'])[0];
  claimWorktree(gitDirectory);
  await claimMachineSlot();
  const logDirectory = join(gitDirectory, 'check-changed-logs');
  mkdirSync(logDirectory, { recursive: true });
  const failed = [
    ...(await runPool(
      steps.filter((step) => step.stage === STAGES.format),
      logDirectory,
    )),
    ...(await runPool(
      steps.filter((step) => step.stage === STAGES.check),
      logDirectory,
    )),
  ];
  const seconds = ((performance.now() - started) / 1000).toFixed(1);
  process.stdout.write(`\nRan ${steps.length} checks in ${seconds}s. Left to CI: ${LEFT_TO_CI}.\n`);
  if (!failed.length) return 0;
  process.stderr.write(`Failed: ${failed.join(', ')}. Fix them before pushing.\n`);
  return 1;
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url)))
  process.exitCode = await main();
