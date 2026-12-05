const ITEM = /^(\d+)\.\s+(\S.*)$/;
const PRICE = /^#{1,3}\s+([$€£¥₹]\s?\d[\d.,]*.*)$/;
const LINK_ONLY = /^(\[[^\]]+\]\([^)]+\)\s*)+$/;
const MAX_LABELS = 2;
const MAX_DETAILS = 2;

class Blocks {
  readonly #blocks: string[];
  at = 0;
  constructor(markdown: string) {
    this.#blocks = markdown.split(/\n{2,}/).map((block) => block.trim());
  }
  get current() {
    return this.#blocks[this.at] ?? '';
  }
  get done() {
    return this.at >= this.#blocks.length;
  }
  take() {
    return this.#blocks[this.at++] ?? '';
  }
}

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
  while (!blocks.done) {
    const line = card(blocks);
    if (line) {
      list.push(line);
      continue;
    }
    if (list.length) out.push(list.join('\n'));
    list = [];
    out.push(blocks.take());
  }
  if (list.length) out.push(list.join('\n'));
  return out.join('\n\n');
}
