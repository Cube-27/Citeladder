import { LogoMark } from '@/components/ui/logo-mark';

import type { IntegrationEntry } from '../pages/integrations-data';
import { IntegrationMarks } from '../sections/integration-logo';

import './connector-roll.css';

function Chips({ items }: Readonly<{ items: readonly IntegrationEntry[] }>) {
  return (
    <ul className="cl-croll-list" style={{ '--croll-count': items.length }}>
      {['first', 'repeat'].flatMap((pass) =>
        items.map((item) => (
          <li key={`${pass}-${item.name}`} className="cl-croll-row">
            <span className="cl-croll-chip">
              <span className="cl-croll-marks">
                <IntegrationMarks marks={item.marks} />
              </span>
              {item.name}
            </span>
          </li>
        )),
      )}
    </ul>
  );
}

export function ConnectorRoll({ items }: Readonly<{ items: readonly IntegrationEntry[] }>) {
  return (
    <figure className="cl-croll">
      <figcaption className="sr-only">
        The CiteLadder Agent connects to {items.map((item) => item.name).join(', ')}
      </figcaption>
      <div className="cl-croll-stage" aria-hidden>
        <span className="cl-croll-agent">
          <LogoMark size={18} />
          <span>Agent</span>
        </span>
        <span className="cl-croll-link" />
        <div className="cl-croll-window">
          <Chips items={items} />
          <div className="cl-croll-focus">
            <Chips items={items} />
          </div>
        </div>
      </div>
    </figure>
  );
}
