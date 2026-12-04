import type { CustomerVoiceProducts } from '@citeladder/contracts/customer-voice';

import { policy } from '../config.ts';
import type { Database } from '../db/database.ts';
import type { ProjectScope as Scope } from '../projects/brand-profile.ts';

type Row = CustomerVoiceProducts['rows'][number];
type Cell = Row['cells'][number];
type Channel = CustomerVoiceProducts['channels'][number];

const FEW = policy.customer_voice.products.few_reviews_below;

function listingRows(db: Database, scope: Scope, runId: string) {
  return db
    .selectFrom('customer_voice_product_listings')
    .select(['product_id', 'product_name', 'product_url', 'channel_kind', 'channel_domain'])
    .select(['channel_name', 'channel_rank', 'outcome', 'url', 'review_count', 'rating'])
    .where('workspace_id', '=', scope.workspaceId)
    .where('project_id', '=', scope.projectId)
    .where('run_id', '=', runId)
    .orderBy('product_rank')
    .orderBy('channel_rank')
    .execute();
}

type ListingRow = Awaited<ReturnType<typeof listingRows>>[number];

function cellOf(row: ListingRow): Cell {
  switch (row.outcome) {
    case 'listed':
      return { kind: 'listed', url: row.url ?? '', reviews: row.review_count, rating: row.rating };
    case 'not_listed':
      return { kind: 'not_listed' };
    default:
      return { kind: 'unavailable' };
  }
}

const counted = (cells: readonly Cell[]) =>
  cells.flatMap((cell) => (cell.kind === 'listed' && cell.reviews !== null ? [cell] : []));

function weightedRating(cells: readonly Cell[]) {
  const rated = counted(cells).flatMap((cell) =>
    cell.rating !== null && cell.reviews ? [{ rating: cell.rating, reviews: cell.reviews }] : [],
  );
  const reviews = rated.reduce((sum, cell) => sum + cell.reviews, 0);
  if (!reviews) return null;
  return rated.reduce((sum, cell) => sum + cell.rating * cell.reviews, 0) / reviews;
}

const siteReviews = (cells: readonly Cell[]) => {
  const [site] = cells;
  return site?.kind === 'listed' ? site.reviews : null;
};
const totalReviews = (cells: readonly Cell[]) =>
  counted(cells).reduce((sum, cell) => sum + (cell.reviews ?? 0), 0);

const conclusive = (cells: readonly Cell[]) =>
  cells.every(
    (cell) => cell.kind === 'not_listed' || (cell.kind === 'listed' && cell.reviews !== null),
  );

const rated = (cells: readonly Cell[]) =>
  cells.every(
    (cell) =>
      cell.kind === 'not_listed' ||
      (cell.kind === 'listed' && (cell.reviews === 0 || cell.rating !== null)),
  );

function gapOf(cells: readonly Cell[]): Row['gap'] {
  const site = siteReviews(cells);
  if (site === null) return 'unknown';
  if (conclusive(cells) && totalReviews(cells) === 0) return 'none_anywhere';
  if (site === 0) return 'none_on_site';
  return site < FEW ? 'few_on_site' : 'no_gap';
}

export async function productListings(
  db: Database,
  scope: Scope,
  runId: string,
): Promise<CustomerVoiceProducts> {
  const rows = await listingRows(db, scope, runId);
  const channels = new Map<number, Channel>();
  const products = new Map<string, { name: string; url: string; cells: Cell[] }>();
  for (const row of rows) {
    channels.set(row.channel_rank, {
      kind: row.channel_kind === 'brand_site' ? 'brand_site' : 'marketplace',
      domain: row.channel_domain,
      name: row.channel_name,
    });
    const product = products.get(row.product_id) ?? {
      name: row.product_name,
      url: row.product_url,
      cells: [],
    };
    product.cells.push(cellOf(row));
    products.set(row.product_id, product);
  }
  const views = [...products].map(([id, product]) => ({
    id,
    ...product,
    rating: weightedRating(product.cells),
    gap: gapOf(product.cells),
    complete: conclusive(product.cells),
    rated: rated(product.cells),
  }));
  const cells = views.flatMap((view) => view.cells);
  return {
    few_below: FEW,
    channels: [...channels.values()],
    rows: views,
    figures: {
      reviews: totalReviews(cells),
      average_rating: weightedRating(cells),
      complete: conclusive(cells),
      rated: rated(cells),
      none_on_site: views.filter((view) => siteReviews(view.cells) === 0).length,
      under_few: views.filter(
        (view) =>
          counted(view.cells).length > 0 &&
          conclusive(view.cells) &&
          totalReviews(view.cells) < FEW,
      ).length,
    },
  };
}
