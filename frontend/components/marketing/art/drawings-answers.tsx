import { Bubble, Spark, Star, Tick, type Point } from './drawing-parts';

export function Shoe({ x, y }: Point) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M12 30V20l9-5 6 7 16 5q5 1.5 5 6v3H12Z" />
      <path d="M24 20l4-3M28 24l4-3" />
    </g>
  );
}

const SHOP_CARDS = [28, 122, 216];

const SHOP_PICK = 122;

export function Shopping() {
  return (
    <>
      <rect x="150" y="12" width="146" height="24" rx="12" />
      <path d="M166 24H262" />
      {SHOP_CARDS.map((x) => (
        <g key={x}>
          <rect
            data-tone={x === SHOP_PICK ? 'wash' : undefined}
            x={x}
            y="50"
            width="76"
            height="112"
            rx="6"
          />
          <rect x={x + 8} y="58" width="60" height="44" rx="3" />
          <Shoe x={x + 8} y={58} />
          <path d={`M${x + 8} 116H${x + 58}M${x + 8} 128H${x + 36}`} />
          <path data-tone="faint" d={`M${x + 8} 146H${x + 68}`} />
        </g>
      ))}
      <circle data-tone="dot" cx="198" cy="50" r="9" />
      <path data-tone="on-dot" d="M194 50l3 3 5-6" />
    </>
  );
}

export function Versus() {
  return (
    <>
      <rect x="24" y="12" width="120" height="136" rx="6" />
      <rect x="36" y="24" width="96" height="14" rx="7" />
      <path d="M36 54H92M36 82H84M36 110H96" />
      <path data-tone="faint" d="M36 63H128M36 91H120M36 119H128M36 134H104" />
      <path d="M150 74h20l-5-5M170 90h-20l5 5" />
      <rect data-tone="wash" x="176" y="12" width="120" height="136" rx="6" />
      <rect x="226" y="24" width="58" height="16" rx="8" />
      <path data-tone="accent" d="M188 58H282M188 70H270M188 82H282M188 94H246" />
      <rect x="188" y="112" width="28" height="14" rx="7" />
      <rect x="222" y="112" width="28" height="14" rx="7" />
      <rect x="256" y="112" width="28" height="14" rx="7" />
      <text x="84" y="168">
        SEO
      </text>
      <text x="236" y="168">
        GEO
      </text>
    </>
  );
}

export function CitationCheck() {
  return (
    <>
      <rect x="24" y="30" width="130" height="120" rx="6" />
      <path d="M38 50H138M38 62H126M38 74H94M38 96H138M38 108H112" />
      <rect data-tone="wash" x="102" y="67" width="18" height="14" rx="4" />
      <rect x="38" y="122" width="30" height="14" rx="7" />
      <rect x="74" y="122" width="30" height="14" rx="7" />
      <path data-tone="faint" d="M120 74C166 74 160 90 196 90" />
      <rect x="196" y="40" width="100" height="100" rx="6" />
      <path d="M210 58H256" />
      <path data-tone="faint" d="M210 106H282M210 120H266" />
      <rect data-tone="wash" x="206" y="72" width="80" height="20" rx="4" />
      <path data-tone="accent" d="M214 82H270" />
      <circle data-tone="dot" cx="296" cy="40" r="9" />
      <path data-tone="on-dot" d="M292 40l3 3 5-6" />
    </>
  );
}

const SOURCE_ROWS = [14, 68, 122];

export function Sources() {
  return (
    <>
      {SOURCE_ROWS.map((y) => (
        <g key={y}>
          <rect x="24" y={y} width="60" height="44" rx="5" />
          <path d={`M34 ${y + 14}H64`} />
          <path data-tone="faint" d={`M34 ${y + 24}H74M34 ${y + 34}H58`} />
          <path data-tone="accent" d={`M84 ${y + 22}C130 ${y + 22} 130 90 176 90`} />
        </g>
      ))}
      <rect data-tone="wash" x="176" y="34" width="120" height="112" rx="8" />
      <Spark x={194} y={54} />
      <path data-tone="accent" d="M206 54H270M190 76H282M190 90H270M190 104H282M190 118H240" />
      <circle data-tone="dot" cx="176" cy="90" r="3.5" />
    </>
  );
}

export function Mention() {
  return (
    <>
      <rect x="40" y="20" width="240" height="140" rx="8" />
      <rect x="170" y="32" width="96" height="18" rx="9" />
      <path d="M56 76H110M172 76H262M56 104H150M212 104H250" />
      <rect data-tone="wash" x="116" y="67" width="50" height="18" rx="4" />
      <rect data-tone="wash" x="156" y="95" width="50" height="18" rx="4" />
      <path data-tone="faint" d="M56 132H230" />
    </>
  );
}

export function Ads() {
  return (
    <>
      <rect x="50" y="14" width="220" height="84" rx="8" />
      <Spark x={68} y={34} />
      <path d="M80 34H160" />
      <path data-tone="faint" d="M66 54H254M66 68H230M66 82H254" />
      <rect data-tone="wash" x="50" y="108" width="220" height="58" rx="8" />
      <rect x="62" y="120" width="34" height="34" rx="4" />
      <path data-tone="accent" d="M106 130H200M106 146H170" />
      <text x="246" y="141">
        Ad
      </text>
    </>
  );
}

const RECOMMEND_ROWS = [
  { y: 56, line: 190 },
  { y: 92, line: 170 },
  { y: 128, line: 150 },
];

export function Recommend() {
  return (
    <>
      <rect x="180" y="10" width="116" height="22" rx="11" />
      <path d="M194 21H270" />
      <rect x="24" y="44" width="272" height="126" rx="8" />
      {RECOMMEND_ROWS.map(({ y, line }, index) => (
        <g key={y}>
          <rect
            data-tone={index === 0 ? 'wash' : undefined}
            x="36"
            y={y}
            width="248"
            height="30"
            rx="5"
          />
          {index > 0 && <circle cx="54" cy={y + 15} r="6" />}
          <path d={`M72 ${y + 15}H${line}`} />
        </g>
      ))}
      <Star x={54} y={71} />
    </>
  );
}

const FIND_ROWS = [
  { y: 46, line: 180 },
  { y: 74, line: 160 },
  { y: 102, line: 184 },
  { y: 130, line: 150 },
];
const FIND_PICK = 74;

export function Find() {
  return (
    <>
      <rect x="24" y="22" width="180" height="134" rx="6" />
      {FIND_ROWS.map(({ y, line }) => (
        <g key={y}>
          <rect
            data-tone={y === FIND_PICK ? 'wash' : undefined}
            x="36"
            y={y - 7}
            width="14"
            height="14"
            rx="3"
          />
          <path data-tone={y === FIND_PICK ? 'accent' : undefined} d={`M58 ${y}H${line}`} />
        </g>
      ))}
      <circle cx="246" cy="84" r="36" />
      <path d="M272 110l24 24" />
      <path data-tone="accent" d="M226 78H266M226 92H254" />
    </>
  );
}

export function Wording() {
  return (
    <>
      <Bubble x={24} y={18} w={112} h={42} />
      <path d="M36 32H120M36 44H96M146 40H170M146 126H170" />
      <path d="M164 34l6 6-6 6M164 120l6 6-6 6" />
      <Bubble x={24} y={104} w={112} h={42} />
      <path d="M36 125H84" />
      <rect x="184" y="10" width="112" height="64" rx="6" />
      <path d="M196 26H250" />
      <rect data-tone="wash" x="194" y="36" width="92" height="14" rx="3" />
      <path data-tone="faint" d="M196 62H270" />
      <rect x="184" y="96" width="112" height="64" rx="6" />
      <path d="M196 112H236" />
      <path data-tone="faint" d="M196 126H284" />
      <rect data-tone="wash" x="194" y="136" width="60" height="14" rx="3" />
      <Tick x={296} y={10} />
    </>
  );
}
