type ArtColumn = Readonly<{ title: string; items: readonly string[] }>;
type ArtEngine = 'chatgpt' | 'claude' | 'gemini' | 'google';
export type ArtNode = Readonly<{ label: string; engine?: ArtEngine }>;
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
  | Readonly<{ kind: 'list'; title: string; meta: string; items: readonly string[] }>
  | Readonly<{ kind: 'steps'; title: string; steps: readonly string[] }>
  | Readonly<{
      kind: 'ranking';
      title: string;
      meta: string;
      rows: readonly ArtMeasure[];
    }>
  | Readonly<{ kind: 'bars'; title: string; meta: string; bars: readonly ArtMeasure[] }>
  | Readonly<{ kind: 'stat'; caption: string; stat: string; note: string }>
  | Readonly<{ kind: 'ring'; caption: string; stat: string; note: string; share: number }>
  | Readonly<{ kind: 'tree'; root: ArtNode; rows: readonly (readonly ArtNode[])[] }>
  | Readonly<{ kind: 'questions'; brand: string; items: readonly string[] }>
  | Readonly<{ kind: 'versus'; left: ArtColumn; right: ArtColumn }>
  | Readonly<{
      kind: 'answer';
      engine: ArtEngine;
      question: string;
      chips: readonly string[];
    }>;

export function articleArtAlt(art: ArticleArt): string {
  switch (art.kind) {
    case 'robots':
      return `robots.txt rule for ${art.token}, run by ${art.operator}. ${art.blocked} of top sites block it.`;
    case 'blocked':
      return `${art.token}, ${art.purpose} run by ${art.operator}. ${art.blocked} of top sites block it.`;
    case 'list':
      return `${art.title}, ${art.meta}: ${art.items.join('; ')}.`;
    case 'steps':
      return `${art.title}: ${art.steps.join('; ')}.`;
    case 'ranking':
      return `${art.title}, ${art.meta}: ${art.rows.map((row) => `${row.label} ${row.value}`).join('; ')}.`;
    case 'bars':
      return `${art.title}, ${art.meta}: ${art.bars.map((bar) => `${bar.label} ${bar.value}`).join('; ')}.`;
    case 'tree':
      return `${art.root.label}: ${art.rows.map((row) => row.map((node) => node.label).join(', ')).join('; ')}.`;
    case 'questions':
      return `Buyer questions for ${art.brand}: ${art.items.join('; ')}.`;
    case 'stat':
    case 'ring':
      return `${art.caption}: ${art.stat}. ${art.note}.`;
    case 'versus':
      return [art.left, art.right]
        .map((column) => `${column.title}: ${column.items.join(', ')}`)
        .join('. ');
    case 'answer':
      return `AI answer to "${art.question}" covering ${art.chips.join(', ')}.`;
    default: {
      const unknown: never = art;
      return unknown;
    }
  }
}
