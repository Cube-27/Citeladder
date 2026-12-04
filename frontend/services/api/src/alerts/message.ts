import { policy } from '../config.ts';
import type { AlertDetail } from './detail.ts';

const { alerts } = policy;

const listed = (names: readonly string[], total: number) =>
  names.join(', ') + (total > names.length ? ` and ${total - names.length} more` : '');
const percent = (value: number) => `${value}%`;
const limit = (threshold: number | null, unit: string) =>
  threshold === null ? '' : ` (alert threshold: ${threshold} ${unit})`;

const RUN_NAMES = {
  audit: 'A visibility run',
  probe: 'A probe',
  customer_voice: 'A Customer voice run',
};
const RUN_LINKS = { audit: '/runs', probe: '/perception', customer_voice: '/customer-voice' };

function sentence(detail: AlertDetail): string {
  switch (detail.kind) {
    case 'visibility_drop':
      return `Visibility fell from ${detail.previous} to ${detail.current}${limit(detail.threshold, 'points')}.`;
    case 'share_of_voice_drop':
      return `Share of voice fell from ${percent(detail.previous)} to ${percent(detail.current)}${limit(detail.threshold, 'points')}.`;
    case 'sentiment_shift':
      return `Negative answers about your brand rose from ${percent(detail.previous)} to ${percent(detail.current)}${limit(detail.threshold, 'points')}.`;
    case 'new_competitor':
      return `New competitors appeared in answers: ${listed(detail.names, detail.total)}.`;
    case 'contradicted_fact':
      return `Answers contradicted your brand facts: ${listed(detail.names, detail.total)}.`;
    case 'new_objection':
      return `${detail.origin === 'probe' ? 'A probe' : 'Customer voice'} found new objections: ${listed(detail.names, detail.total)}.`;
    case 'crawler_errors':
      return `On ${detail.reporting_date}, ${detail.errors} of ${detail.requests} AI crawler requests returned an error${limit(detail.threshold, '%')}.`;
    case 'log_source_stalled':
      return `Log source ${detail.source_name} stopped sending logs (${detail.reason}).`;
    case 'run_failed':
      return `${RUN_NAMES[detail.run]} failed${detail.error ? `: ${detail.error}` : '.'}`;
    case 'crawl_failed':
      return `A Site Health crawl failed${detail.error ? `: ${detail.error}` : '.'}`;
    default: {
      const unhandled: never = detail;
      return unhandled;
    }
  }
}

function link(detail: AlertDetail): string {
  return detail.kind === 'run_failed' ? RUN_LINKS[detail.run] : alerts.rules[detail.kind].link;
}

export function alertMessage(input: {
  detail: AlertDetail;
  project: { id: string; name: string };
  frontendUrl: string;
}) {
  const { detail } = input;
  const project = input.project.name;
  const title = alerts.rules[detail.kind].title;
  const url = new URL(link(detail), input.frontendUrl);
  url.searchParams.set('project', input.project.id);
  return {
    subject: `${title}: ${project}`,
    text: [
      `${title} in ${project}.`,
      sentence(detail),
      `Open CiteLadder: ${url}`,
      'Change alert rules and recipients in Settings, Alerts.',
    ].join('\n\n'),
  };
}
