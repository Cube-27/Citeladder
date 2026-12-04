import { MARKET_COUNTRIES } from '@citeladder/contracts/markets';
import { z } from 'zod';

import { policy } from '../config.ts';
import type { Database } from '../db/database.ts';
import { record } from '../db/json.ts';
import { ApiError, notFound } from '../errors.ts';
import type { Engine } from '../providers/config.ts';
import { listThemes } from '../projects/themes.ts';
import { scalarText } from '../text-order.ts';

const probes = policy.probes;

const probeQuestionSchema = z.discriminatedUnion('question', [
  z.object({ question: z.literal('known_for') }),
  z.object({ question: z.literal('objection') }),
  z.object({ question: z.literal('theme'), theme_id: z.uuid(), theme_name: z.string() }),
]);
export type ProbeQuestion = z.infer<typeof probeQuestionSchema>;

export function frozenQuestion(evidence: unknown): ProbeQuestion | null {
  const parsed = probeQuestionSchema.safeParse(record(evidence).probe);
  return parsed.success ? parsed.data : null;
}

export type FrozenPrompt = {
  id: string | null;
  text: string;
  theme: string;
  topic_id: string | null;
  topic_name: string | null;
  intent: string;
  buyer_stage: string;
  prompt_intent: string;
  persona: string | null;
  cohort: string;
  generation_evidence: unknown;
};

function probeCategory(context: unknown, industry: string) {
  return scalarText(record(context).category).trim() || industry.trim();
}

function siteOf(url: string) {
  try {
    return new URL(url.includes('://') ? url : `https://${url}`).hostname.replace(/^www\./u, '');
  } catch {
    return '';
  }
}

export function countryName(countryCode: string) {
  const code = countryCode.trim().toUpperCase();
  return MARKET_COUNTRIES.find((country) => country.value === code)?.label ?? code;
}

export function probeQuestions(input: {
  brand: string;
  website: string;
  category: string;
  country: string;
  themes: readonly { id: string; name: string }[];
  webSearch: boolean;
}): FrozenPrompt[] {
  const ask = (text: string, question: ProbeQuestion): FrozenPrompt => ({
    id: null,
    text,
    theme: '',
    topic_id: null,
    topic_name: null,
    intent: '',
    buyer_stage: '',
    prompt_intent: '',
    persona: null,
    cohort: probes.cohort,
    generation_evidence: { probe: question, web_search: input.webSearch },
  });
  const subject = input.website ? `${input.brand} (${input.website})` : input.brand;
  const named = (template: string) => template.replaceAll('{brand}', subject);
  return [
    ask(named(probes.questions.known_for), { question: 'known_for' }),
    ask(named(probes.questions.objection), { question: 'objection' }),
    ...input.themes.map((theme) =>
      ask(
        probes.questions.theme
          .replaceAll('{category}', input.category)
          .replaceAll('{country}', input.country)
          .replaceAll('{theme}', theme.name.toLowerCase()),
        { question: 'theme', theme_id: theme.id, theme_name: theme.name },
      ),
    ),
  ];
}

export function askedText(prompt: Pick<FrozenPrompt, 'text' | 'generation_evidence'>) {
  if (record(prompt.generation_evidence).web_search !== true) return prompt.text;
  return probes.search_instruction.replaceAll('{question}', () => prompt.text);
}

export async function probeSubject(
  db: Database,
  scope: { workspaceId: string; projectId: string },
) {
  const project = await db
    .selectFrom('projects as p')
    .leftJoin('brands as b', (join) =>
      join.onRef('b.project_id', '=', 'p.id').onRef('b.workspace_id', '=', 'p.workspace_id'),
    )
    .leftJoin('brand_profiles as profile', (join) =>
      join
        .onRef('profile.project_id', '=', 'p.id')
        .onRef('profile.workspace_id', '=', 'p.workspace_id'),
    )
    .select([
      'p.brand_name',
      'p.industry',
      'p.website_url',
      'b.name as brand',
      'profile.business_context',
    ])
    .where('p.workspace_id', '=', scope.workspaceId)
    .where('p.id', '=', scope.projectId)
    .executeTakeFirst();
  if (!project) throw notFound('Project');
  return {
    brand: project.brand ?? project.brand_name,
    website: siteOf(project.website_url),
    category: probeCategory(project.business_context, project.industry),
    themes: (await listThemes(db, scope)).filter((theme) => theme.source !== 'model'),
  };
}

export async function probePrompts(
  db: Database,
  scope: { workspaceId: string; projectId: string },
  ask: { countryCode: string; webSearch: boolean },
) {
  return probeQuestions({
    ...(await probeSubject(db, scope)),
    country: countryName(ask.countryCode),
    webSearch: ask.webSearch,
  });
}

export function probeEngines(requested: readonly Engine[]): Engine[] {
  const engines = [...new Set(requested)].filter((engine) => probes.engines.includes(engine));
  if (!engines.length)
    throw new ApiError(422, 'No selected engine can run a probe', { code: 'probe_engines' });
  return engines;
}
