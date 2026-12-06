import { ArrowRight } from '@/lib/icons';

import type { IntegrationEntry } from '../pages/integrations-data';

import { IntegrationMarks } from './integration-logo';
import { columnsFor } from './site-parts';
import './integration-cards.css';

function CardContent({ item }: Readonly<{ item: IntegrationEntry }>) {
  return (
    <>
      <span className="cl-integ-head">
        <span className="cl-integ-logos">
          <IntegrationMarks marks={item.marks} />
        </span>
        {item.href && <ArrowRight aria-hidden className="cl-integ-arrow" />}
      </span>
      <span className="cl-integ-copy">
        <h3 className="cl-heading">{item.name}</h3>
        <span className="cl-body cl-integ-text">{item.body}</span>
      </span>
    </>
  );
}

export function IntegrationCards({ items }: Readonly<{ items: readonly IntegrationEntry[] }>) {
  return (
    <ul className="cl-tiles cl-integ-cards" data-tile-cols={columnsFor(items.length)}>
      {items.map((item) => (
        <li key={item.name}>
          {item.href ? (
            <a href={item.href} className="cl-integ-card focus-ring">
              <CardContent item={item} />
            </a>
          ) : (
            <article className="cl-integ-card">
              <CardContent item={item} />
            </article>
          )}
        </li>
      ))}
    </ul>
  );
}
