export type Point = Readonly<{ x: number; y: number }>;
type Box = Point & Readonly<{ w: number; h: number }>;

export function Spark({ x, y }: Point) {
  return <path data-tone="dot" d={`M${x} ${y - 7}l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z`} />;
}

export function Lens({ x, y }: Point) {
  return (
    <>
      <circle cx={x} cy={y} r="4" />
      <path d={`M${x + 3} ${y + 3}l3 3`} />
    </>
  );
}

export function Tick({ x, y }: Point) {
  return (
    <>
      <circle data-tone="dot" cx={x} cy={y} r="9" />
      <path data-tone="on-dot" d={`M${x - 4} ${y}l3 3 5-6`} />
    </>
  );
}

export function Head({ x, y }: Point) {
  return <path d={`M${x - 6} ${y - 6}l6 6-6 6`} />;
}

export function Bubble({ x, y, w, h }: Box) {
  return (
    <path
      d={`M${x + 6} ${y}h${w - 12}a6 6 0 0 1 6 6v${h - 12}a6 6 0 0 1-6 6H${x + 24}l-10 8v-8h-8a6 6 0 0 1-6-6V${y + 6}a6 6 0 0 1 6-6Z`}
    />
  );
}

export function Star({ x, y }: Point) {
  return (
    <path
      data-tone="dot"
      d={`M${x} ${y - 9}l2.6 5.6 6 .8-4.4 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6-4.4-4.2 6-.8Z`}
    />
  );
}

export function Bot({ x, y }: Point) {
  return (
    <>
      <rect x={x - 36} y={y - 28} width="72" height="56" rx="10" />
      <path
        d={`M${x} ${y - 28}v-14M${x - 12} ${y + 14}h24M${x - 36} ${y - 6}h-6v14h6M${x + 36} ${y - 6}h6v14h-6`}
      />
      <circle cx={x} cy={y - 46} r="4" />
      <circle cx={x - 14} cy={y - 4} r="5" />
      <circle cx={x + 14} cy={y - 4} r="5" />
    </>
  );
}

export function Store({ x, y }: Point) {
  return (
    <>
      <rect x={x} y={y} width="68" height="64" rx="6" />
      <path
        d={`M${x + 14} ${y + 24}l4-10h32l4 10ZM${x + 18} ${y + 24}v24h32v-24M${x + 30} ${y + 48}v-12h8v12`}
      />
    </>
  );
}
