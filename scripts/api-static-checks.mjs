import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  allowlistDiffFailures,
  apiModules,
  collectWriters,
  schemaTables,
  validateAllowlist,
  writerFailures,
} from './table-writers.mjs';

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SERVICES_ROOT = join(repositoryRoot, 'frontend', 'services');
const API_ROOT = join(SERVICES_ROOT, 'api');

export const API_GENERATED_CHECKS = [
  { name: 'MCP tool reference', script: 'mcp:reference' },
  { name: 'Public API reference', script: 'public-api:reference' },
  { name: 'Crawl log Worker template', script: 'crawl:worker' },
  { name: 'Firehose filter template', script: 'crawl:firehose-filter' },
  { name: 'Google Cloud sink filter docs', script: 'crawl:gcp-filter' },
];
const SCHEMA_MIGRATIONS = 'api/migrations/<NNNN>_<name>.sql';
const SCHEMA_MIGRATION = /^\/api\/migrations\/\d{4}_[a-z0-9_]+\.sql$/u;
const SCHEMA_AUTHORING = [
  /\b(?:Migrator|FileMigrationProvider)\b/u,
  /\.schema\s*\.\s*(?:create|alter|drop)(?:Table|Index|Type|View|Schema)\b/u,
  /[`'"]\s*(?:create|alter|drop)\s+(?:unique\s+)?(?:table|index|type|view|schema|sequence)\b/iu,
];

function schemaAuthorityViolations(root) {
  return readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && !entry.parentPath.includes('node_modules'))
    .map((entry) => join(entry.parentPath, entry.name))
    .filter((path) => {
      const relative = path.slice(root.length);
      if (SCHEMA_MIGRATION.test(relative)) return false;
      if (/\/migrations?\//u.test(relative) || relative.endsWith('.sql')) return true;
      if (relative.includes('/test/')) return false;
      if (!/\.[cm]?[jt]s$/u.test(path)) return false;
      const source = readFileSync(path, 'utf8');
      return SCHEMA_AUTHORING.some((pattern) => pattern.test(source));
    });
}

const TABLE_WRITERS = 'frontend/services/api/table-writers.json';

function baseTableWriters(base) {
  const show = ['-C', repositoryRoot, 'show', `${base}:${TABLE_WRITERS}`];
  const options = { encoding: 'utf8', stdio: 'pipe' };
  try {
    return validateAllowlist(JSON.parse(execFileSync('git', show, options))); // NOSONAR
  } catch (error) {
    if (/does not exist in|exists on disk, but not in/u.test(`${error.stderr ?? ''}`)) return null;
    throw error;
  }
}

function tableWriterViolations(base) {
  const allowlist = validateAllowlist(
    JSON.parse(readFileSync(join(repositoryRoot, TABLE_WRITERS), 'utf8')),
  );
  const tables = schemaTables(readFileSync(join(API_ROOT, 'src/generated/db-schema.ts'), 'utf8'));
  const violations = writerFailures(collectWriters(apiModules(API_ROOT), tables), allowlist);
  const baseAllowlist = base ? baseTableWriters(base) : null;
  if (baseAllowlist) violations.push(...allowlistDiffFailures(baseAllowlist, allowlist));
  return violations;
}

export function schemaAuthorityFailure() {
  const violations = schemaAuthorityViolations(SERVICES_ROOT);
  if (!violations.length) return null;
  return `Schema changes belong in a new numbered migration (${SCHEMA_MIGRATIONS}), not elsewhere in a TS service:\n${violations.join('\n')}`;
}

export function tableWriterFailure(base) {
  const violations = tableWriterViolations(base);
  if (!violations.length) return null;
  return `A table has one writer module; ${TABLE_WRITERS} records them and may only tighten:\n${violations.join('\n')}`;
}
