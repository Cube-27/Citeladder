import { ControlCount } from '@/components/ui/tabs';

import './tab-track-face.css';

export function TabTrackFace({
  items,
  selected,
}: Readonly<{
  items: readonly Readonly<{ label: string; count?: number }>[];
  selected: string;
}>) {
  return (
    <span data-screen-tabs="" className="cl-tab-track">
      {items.map((item) => (
        <span
          key={item.label}
          data-selected={item.label === selected ? '' : undefined}
          className="cl-tab-face"
        >
          {item.label}
          {item.count === undefined ? null : <ControlCount count={item.count} />}
        </span>
      ))}
    </span>
  );
}
