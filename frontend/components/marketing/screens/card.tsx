import type { ReactNode } from 'react';

import './card.css';

export function Card({ children }: Readonly<{ children: ReactNode }>) {
  return <section className="cl-card surface-card">{children}</section>;
}

export function CardHeader({
  children,
  actions,
}: Readonly<{ children: ReactNode; actions?: ReactNode }>) {
  if (!actions) return <header className="cl-card-head">{children}</header>;
  return (
    <header className="cl-card-head" data-actions="">
      <div className="cl-card-head-text">{children}</div>
      <div className="cl-card-head-actions">{actions}</div>
    </header>
  );
}
