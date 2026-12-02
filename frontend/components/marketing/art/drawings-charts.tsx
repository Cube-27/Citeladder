const TABLE_ROWS = [
  { y: 46, bar: 22, check: true },
  { y: 75, bar: 44, check: true },
  { y: 104, bar: 50, check: false },
  { y: 133, bar: 34, check: true },
];

export function Platforms() {
  return (
    <>
      <rect x="24" y="16" width="272" height="146" rx="6" />
      <path d="M24 46H296" />
      <path d="M40 31H92M150 31H178M232 31H260" />
      <path data-tone="faint" d="M24 75H296M24 104H296M24 133H296M134 46V162M216 46V162" />
      <rect data-tone="wash" x="24" y="46" width="272" height="29" />
      {TABLE_ROWS.map((row) => (
        <g key={row.y}>
          <circle cx="44" cy={row.y + 14.5} r="6" />
          <path d={`M58 ${row.y + 14.5}H112`} />
          <path d={`M150 ${row.y + 14.5}h${row.bar}`} />
          <path d={row.check ? `M240 ${row.y + 14.5}l4 4 8-9` : `M240 ${row.y + 14.5}h12`} />
        </g>
      ))}
    </>
  );
}

export function OverviewClicks() {
  return (
    <>
      <rect x="22" y="14" width="152" height="20" rx="10" />
      <circle cx="35" cy="23" r="3.5" />
      <path d="M38 26l3 3M50 24H120" />
      <rect data-tone="wash" x="22" y="44" width="152" height="58" rx="6" />
      <path data-tone="dot" d="M38 52l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" />
      <path data-tone="accent" d="M52 59H110M34 76H162M34 88H140" />
      <path d="M22 116H96M22 148H84" />
      <path data-tone="faint" d="M22 126H170M22 134H150M22 158H170M22 166H132" />
      <path d="M206 20V158H302" />
      <path data-tone="faint" d="M206 54H302M206 106H302" />
      <rect x="220" y="54" width="28" height="104" />
      <rect data-tone="wash" x="262" y="103" width="28" height="55" />
      <text x="234" y="46">
        15%
      </text>
      <text x="276" y="95">
        8%
      </text>
    </>
  );
}

export function Share() {
  return (
    <>
      <circle cx="110" cy="90" r="56" />
      <circle cx="110" cy="90" r="30" />
      <path data-tone="wash" d="M110 34A56 56 0 1 1 77.1 135.3L92.4 114.3A30 30 0 1 0 110 60Z" />
      <path d="M81.8 79.7L57.4 70.8" />
      <rect data-tone="wash" x="200" y="55" width="10" height="10" rx="2" />
      <rect x="200" y="85" width="10" height="10" rx="2" />
      <rect x="200" y="115" width="10" height="10" rx="2" />
      <path d="M220 60H290M220 90H270M220 120H252" />
    </>
  );
}

const TRAFFIC_POINTS = [
  { x: 80, y: 142 },
  { x: 130, y: 130 },
  { x: 180, y: 108 },
  { x: 230, y: 78 },
  { x: 284, y: 40 },
];

const TRAFFIC_PATH = ['M30 148', ...TRAFFIC_POINTS.map(({ x, y }) => `L${x} ${y}`)].join('');

export function Traffic() {
  return (
    <>
      <path data-tone="faint" d="M30 64H296M30 109H296" />
      <path d="M30 20V154H296" />
      <path d="M30 128L80 122L130 126L180 116L230 120L284 110" />
      <path data-tone="accent" d={TRAFFIC_PATH} />
      {TRAFFIC_POINTS.map(({ x, y }) => (
        <circle key={x} data-tone="dot" cx={x} cy={y} r="3.5" />
      ))}
    </>
  );
}

const DOT_COLUMNS = [1, 2, 2, 3, 4, 5];

export function CiteTrack() {
  return (
    <>
      <path d="M30 152H290" />
      {DOT_COLUMNS.flatMap((count, column) =>
        Array.from({ length: count }, (_, row) => (
          <circle
            key={`${column}-${row}`}
            data-tone={column === DOT_COLUMNS.length - 1 ? 'dot' : undefined}
            cx={60 + 40 * column}
            cy={138 - 22 * row}
            r="7"
          />
        )),
      )}
    </>
  );
}

const MODEL_ROWS = [
  { y: 24, w: 110 },
  { y: 60, w: 160 },
  { y: 96, w: 206 },
  { y: 132, w: 180 },
];
const MODEL_PICK = 96;

export function Models() {
  return (
    <>
      <path data-tone="faint" d="M66 12V168" />
      {MODEL_ROWS.map(({ y, w }) => (
        <g key={y}>
          <circle cx="44" cy={y + 12} r="8" />
          <rect
            data-tone={y === MODEL_PICK ? 'wash' : undefined}
            x="66"
            y={y}
            width={w}
            height="24"
            rx="4"
          />
        </g>
      ))}
    </>
  );
}

export function LlmsTxt() {
  return (
    <>
      <path d="M40 14H126l24 24V146H40Z" />
      <path d="M126 14V38H150M54 40H100" />
      <path data-tone="faint" d="M54 62H136M54 76H120M54 90H136M54 104H110M54 118H136" />
      <text x="95" y="168">
        llms.txt
      </text>
      <circle data-tone="faint" cx="240" cy="86" r="44" />
      <path data-tone="accent" d="M240 42A44 44 0 0 1 270.9 54.7" />
      <circle data-tone="dot" cx="270.9" cy="54.7" r="3.5" />
      <text x="240" y="91">
        12.4%
      </text>
    </>
  );
}

const MATRIX_COLUMNS = [160, 215, 270];
const MATRIX_ROWS = [
  { y: 58, seen: [true, true, false] },
  { y: 90, seen: [true, false, false] },
  { y: 122, seen: [true, true, true] },
  { y: 154, seen: [false, true, false] },
];

export function Matrix() {
  return (
    <>
      {MATRIX_COLUMNS.map((x) => (
        <circle key={x} cx={x} cy="24" r="6" />
      ))}
      <path d="M24 40H296" />
      {MATRIX_ROWS.map(({ y, seen }) => (
        <g key={y}>
          <path d={`M30 ${y}H${y === 90 ? 96 : 116}`} />
          {MATRIX_COLUMNS.map((x, column) => (
            <circle key={x} data-tone={seen[column] ? 'wash' : 'faint'} cx={x} cy={y} r="8" />
          ))}
        </g>
      ))}
    </>
  );
}

const RANK_ROWS = [
  { y: 22, rank: '1', line: 220 },
  { y: 72, rank: '2', line: 200 },
  { y: 122, rank: '3', line: 180 },
];
const RANK_PICK = 72;

export function Rank() {
  return (
    <>
      {RANK_ROWS.map(({ y, rank, line }) => (
        <g key={y}>
          <text x="38" y={y + 22}>
            {rank}
          </text>
          <rect
            data-tone={y === RANK_PICK ? 'wash' : undefined}
            x="60"
            y={y}
            width="230"
            height="36"
            rx="6"
          />
          <circle cx="82" cy={y + 18} r="8" />
          <path d={`M100 ${y + 18}H${line}`} />
        </g>
      ))}
      <path data-tone="accent" d="M266 98V82M261 87l5-5 5 5" />
    </>
  );
}
