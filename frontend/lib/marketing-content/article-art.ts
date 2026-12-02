export type ArtDrawing =
  | 'shopping'
  | 'voices'
  | 'platforms'
  | 'prompts'
  | 'overview-clicks'
  | 'versus'
  | 'crawlers'
  | 'share'
  | 'citation-check'
  | 'links'
  | 'traffic'
  | 'audit'
  | 'layers'
  | 'edit'
  | 'playbook'
  | 'sources'
  | 'matrix'
  | 'cite-track'
  | 'climb'
  | 'balance'
  | 'find'
  | 'self-host'
  | 'alternatives'
  | 'rank'
  | 'mention'
  | 'ads'
  | 'checkout'
  | 'open-code'
  | 'pipeline'
  | 'wording'
  | 'web-search'
  | 'llms-txt'
  | 'models'
  | 'recommend';
type ArtMeasure = Readonly<{ label: string; value: string; share: number }>;

export type ArticleArt =
  | Readonly<{ kind: 'robots'; token: string; operator: string; blocked: string }>
  | Readonly<{
      kind: 'blocked';
      token: string;
      operator: string;
      purpose: string;
      blocked: string;
      share: number;
    }>
  | Readonly<{
      kind: 'ranking';
      title: string;
      meta: string;
      rows: readonly ArtMeasure[];
    }>
  | Readonly<{ kind: 'questions'; brand: string; items: readonly string[] }>
  | Readonly<{
      kind: 'answer';
      question: string;
      chips: readonly string[];
    }>
  | Readonly<{ kind: 'drawing'; subject: ArtDrawing; label: string }>;

export function articleArtAlt(art: ArticleArt): string {
  switch (art.kind) {
    case 'robots':
      return `robots.txt rule for ${art.token}, run by ${art.operator}. ${art.blocked} of top sites block it.`;
    case 'blocked':
      return `${art.token}, ${art.purpose} run by ${art.operator}. ${art.blocked} of top sites block it.`;
    case 'ranking':
      return `${art.title}, ${art.meta}: ${art.rows.map((row) => [row.label, row.value].join(' ')).join('; ')}.`;
    case 'questions':
      return `Buyer questions for ${art.brand}: ${art.items.join('; ')}.`;
    case 'answer':
      return `AI answer to "${art.question}" covering ${art.chips.join(', ')}.`;
    case 'drawing':
      return art.label;
    default: {
      const unknown: never = art;
      return unknown;
    }
  }
}
