import { useRef, type KeyboardEvent } from 'react';

export const MIN_COLUMN_WIDTH = 64;
const KEY_STEP = 16;

export type ColumnResize = Readonly<{
  width: number | undefined;
  onResize: (width: number | null) => void;
}>;

function headWidth(node: HTMLElement) {
  return node.closest('th')?.getBoundingClientRect().width ?? 0;
}

const KEY_DELTA: Readonly<Record<string, number>> = { ArrowLeft: -KEY_STEP, ArrowRight: KEY_STEP };

export function ColumnResizer({
  label,
  width,
  onResize,
}: Readonly<{ label: string } & ColumnResize>) {
  const drag = useRef<{ x: number; start: number } | null>(null);
  const resizeTo = (next: number) => onResize(Math.max(MIN_COLUMN_WIDTH, Math.round(next)));
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onResize(null);
      return;
    }
    const delta = KEY_DELTA[event.key];
    if (delta === undefined) return;
    event.preventDefault();
    resizeTo((width ?? headWidth(event.currentTarget)) + delta);
  };
  return (
    <button
      type="button"
      aria-label={width === undefined ? `Resize ${label}` : `Resize ${label}, ${width} pixels`}
      data-column-resizer=""
      className="focus-ring z-raised absolute inset-y-0 -end-1 w-2 cursor-col-resize touch-none"
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={() => onResize(null)}
      onKeyDown={onKeyDown}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { x: event.clientX, start: width ?? headWidth(event.currentTarget) };
      }}
      onPointerMove={(event) => {
        if (drag.current) resizeTo(drag.current.start + event.clientX - drag.current.x);
      }}
      onPointerUp={() => {
        drag.current = null;
      }}
      onPointerCancel={() => {
        drag.current = null;
      }}
    />
  );
}
