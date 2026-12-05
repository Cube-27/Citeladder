const ITEM = /^(\d+)\.\s+(\S.*)$/;
const PRICE = /^#{1,3}\s+([$€£¥₹]\s?\d[\d.,]*.*)$/;
const LINK_ONLY = /^(\[[^\]]+\]\([^)]+\)\s*)+$/;
const MAX_LABELS = 2;
const MAX_DETAILS = 2;

const FENCE = /^\s*(```|~~~)/gm;

class Blocks {
  readonly #raw: string[];
  at = 0;
  constructor(markdown: string) {
    this.#raw = markdown.split(/\n{2,}/);
  }
  get current() {
    return (this.#raw[this.at] ?? '').trim();
  }
  get raw() {
    return this.#raw[this.at] ?? '';
  }
  get done() {
    return this.at >= this.#raw.length;
  }
  take() {
    return (this.#raw[this.at++] ?? '').trim();
  }
  takeRaw() {
    return this.#raw[this.at++] ?? '';
  }
}

const opensOrClosesFence = (block: string) => (block.match(FENCE)?.length ?? 0) % 2 === 1;

const startsCard = (block: string) => ITEM.test(block) || block.startsWith('#');
const isDetail = (block: string) =>
  block !== '' && !startsCard(block) && !LINK_ONLY.test(block) && !block.includes('\n');

function takeWhile(blocks: Blocks, keep: (block: string) => boolean, max: number) {
  const taken: string[] = [];
  while (!blocks.done && taken.length < max && keep(blocks.current)) taken.push(blocks.take());
  return taken;
}

function card(blocks: Blocks) {
  const start = blocks.at;
  const item = ITEM.exec(blocks.take());
  const labels = takeWhile(blocks, (block) => !PRICE.test(block) && !startsCard(block), MAX_LABELS);
  const price = PRICE.exec(blocks.current);
  if (!item || !price) {
    blocks.at = start;
    return null;
  }
  blocks.take();
  const details = takeWhile(blocks, isDetail, MAX_DETAILS);
  if (LINK_ONLY.test(blocks.current)) details.push(blocks.take());
  const head = [`**${item[2]}**`, ...labels].join(' · ');
  return `${item[1]}. ${head} — ${price[1]}: ${details.join(' ')}`.trimEnd();
}

export function foldProductCards(markdown: string) {
  const blocks = new Blocks(markdown);
  const out: string[] = [];
  let list: string[] = [];
  let fenced = false;
  let folded = false;
  while (!blocks.done) {
    if (fenced || opensOrClosesFence(blocks.raw)) {
      if (opensOrClosesFence(blocks.raw)) fenced = !fenced;
      if (list.length) out.push(list.join('\n'));
      list = [];
      out.push(blocks.takeRaw());
      continue;
    }
    const line = card(blocks);
    if (line) {
      folded = true;
      list.push(line);
      continue;
    }
    if (list.length) out.push(list.join('\n'));
    list = [];
    out.push(blocks.takeRaw());
  }
  if (list.length) out.push(list.join('\n'));
  return folded ? out.join('\n\n') : markdown;
}
