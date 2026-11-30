import { Bot, Bubble, Head, Lens, Spark, Store, Tick } from './drawing-parts';

const VOICE_ROWS = [18, 73, 128];

export function Voices() {
  return (
    <>
      {VOICE_ROWS.map((y) => (
        <g key={y}>
          <path
            d={`M26 ${y}h84a6 6 0 0 1 6 6v22a6 6 0 0 1-6 6H44l-10 8v-8h-8a6 6 0 0 1-6-6V${y + 6}a6 6 0 0 1 6-6Z`}
          />
          <path d={`M32 ${y + 12}H100M32 ${y + 22}H82`} />
          <path data-tone="faint" d={`M116 ${y + 17}C160 ${y + 17} 160 90 200 90`} />
        </g>
      ))}
      <rect x="200" y="24" width="98" height="132" rx="6" />
      <path d="M214 46H262" />
      <path data-tone="faint" d="M214 64H284M214 110H284M214 124H270M214 138H284" />
      <rect data-tone="wash" x="210" y="76" width="78" height="22" rx="4" />
      <path data-tone="accent" d="M218 87H268" />
      <circle data-tone="dot" cx="200" cy="90" r="3.5" />
    </>
  );
}

const PROMPT_ROWS = [
  { y: 26, line: 78 },
  { y: 69, line: 60 },
  { y: 111, line: 84 },
  { y: 154, line: 52 },
];

const PROMPT_PICK = 69;

export function Prompts() {
  return (
    <>
      <Store x={22} y={58} />
      {PROMPT_ROWS.map((row) => (
        <g key={row.y}>
          <path data-tone="faint" d={`M90 90C130 90 130 ${row.y} 168 ${row.y}`} />
          <rect
            data-tone={row.y === PROMPT_PICK ? 'wash' : undefined}
            x="168"
            y={row.y - 13}
            width="130"
            height="26"
            rx="13"
          />
          <circle cx="183" cy={row.y - 1} r="4" />
          <path d={`M186 ${row.y + 2}l3 3M198 ${row.y}h${row.line}`} />
        </g>
      ))}
      <circle data-tone="dot" cx="90" cy="90" r="3.5" />
    </>
  );
}

const PAGES = [
  { x: 24, y: 50 },
  { x: 125, y: 16 },
  { x: 226, y: 84 },
];

export function Links() {
  return (
    <>
      {PAGES.map(({ x, y }) => (
        <g key={x}>
          <rect x={x} y={y} width="70" height="80" rx="6" />
          <path d={`M${x + 10} ${y + 16}H${x + 44}`} />
          <path
            data-tone="faint"
            d={`M${x + 10} ${y + 32}H${x + 60}M${x + 10} ${y + 44}H${x + 52}M${x + 10} ${y + 56}H${x + 60}`}
          />
        </g>
      ))}
      <path data-tone="accent" d="M94 80C110 80 110 56 125 56M195 60C215 60 208 116 226 116" />
      <path data-tone="faint" d="M94 112C140 150 190 146 226 140" />
      <circle data-tone="dot" cx="94" cy="80" r="3.5" />
      <circle data-tone="dot" cx="195" cy="60" r="3.5" />
      <circle data-tone="dot" cx="125" cy="56" r="3.5" />
      <circle data-tone="dot" cx="226" cy="116" r="3.5" />
    </>
  );
}

export function Crawlers() {
  return (
    <>
      <rect x="30" y="24" width="110" height="132" rx="6" />
      <path d="M44 44H100M44 66H116" />
      <rect data-tone="wash" x="40" y="78" width="90" height="18" rx="4" />
      <path data-tone="accent" d="M48 87H104" />
      <path data-tone="faint" d="M44 112H124M44 126H108M44 140H124M140 88H164M214 88H188" />
      <circle data-tone="wash" cx="176" cy="88" r="12" />
      <path data-tone="accent" d="M168 96L184 80" />
      <Bot x={250} y={88} />
    </>
  );
}

const AUDIT_ROWS = [
  { y: 46, line: 170, pass: true },
  { y: 76, line: 150, pass: true },
  { y: 106, line: 166, pass: true },
  { y: 136, line: 140, pass: false },
];

export function Audit() {
  return (
    <>
      <rect x="40" y="20" width="150" height="142" rx="6" />
      {AUDIT_ROWS.map(({ y, line, pass }) => (
        <g key={y}>
          <rect
            data-tone={pass ? undefined : 'wash'}
            x="54"
            y={y - 8}
            width="16"
            height="16"
            rx="3"
          />
          {pass && <path d={`M58 ${y}l3 3 6-7`} />}
          <path d={`M82 ${y}H${line}`} />
        </g>
      ))}
      <circle cx="238" cy="92" r="34" />
      <path d="M262 116l24 24" />
      <path data-tone="accent" d="M224 92l9 9 18-20" />
    </>
  );
}

const LAYER_EDGES = [66, 88, 110, 132];
const LAYER_PICK = 88;

export function Layers() {
  return (
    <>
      <path d="M160 18l90 26-90 26-90-26Z" />
      {LAYER_EDGES.map((y) => (
        <path
          key={y}
          data-tone={y === LAYER_PICK ? 'accent' : undefined}
          d={`M70 ${y}l90 26 90-26`}
        />
      ))}
      <circle data-tone="dot" cx="160" cy={LAYER_PICK + 26} r="3.5" />
    </>
  );
}

export function Edit() {
  return (
    <>
      <rect x="50" y="14" width="150" height="152" rx="6" />
      <path d="M66 36H130" />
      <path data-tone="faint" d="M66 54H184M66 66H170M66 130H184M66 142H160" />
      <rect data-tone="wash" x="62" y="80" width="126" height="34" rx="4" />
      <path data-tone="accent" d="M70 91H178M70 103H150" />
      <path d="M260 42l14 14-58 58-18 4 4-18ZM250 52l14 14" />
    </>
  );
}

export function Playbook() {
  return (
    <>
      <rect x="30" y="16" width="260" height="148" rx="8" />
      <path data-tone="faint" d="M196 16V164" />
      <circle cx="80" cy="58" r="9" />
      <circle cx="80" cy="122" r="9" />
      <circle cx="136" cy="90" r="9" />
      <path d="M214 50l12 12M226 50l-12 12M234 114l12 12M246 114l-12 12" />
      <path data-tone="accent" d="M148 88C190 60 204 112 254 86M244 82l10 4-5 9" />
      <circle data-tone="dot" cx="148" cy="88" r="3.5" />
    </>
  );
}

export function SelfHost() {
  return (
    <>
      <rect x="30" y="18" width="260" height="144" rx="8" />
      <path d="M30 42H290M48 64l10 8-10 8M66 80H90M48 108H170" />
      <circle cx="46" cy="30" r="3" />
      <circle cx="57" cy="30" r="3" />
      <circle cx="68" cy="30" r="3" />
      <path data-tone="faint" d="M48 124H220M48 140H150" />
      <rect data-tone="wash" x="180" y="58" width="92" height="30" rx="4" />
      <path data-tone="accent" d="M190 73H240" />
      <circle data-tone="dot" cx="256" cy="73" r="3.5" />
    </>
  );
}

const ALTERNATIVE_ROWS = [
  { y: 14, line: 270 },
  { y: 70, line: 256 },
  { y: 126, line: 264 },
];
const ALTERNATIVE_PICK = 70;

export function Alternatives() {
  return (
    <>
      <rect data-tone="faint" x="24" y="56" width="84" height="68" rx="6" />
      <path data-tone="faint" d="M36 76H80M36 92H96M36 106H70" />
      <path d="M120 90H152" />
      <Head x={152} y={90} />
      {ALTERNATIVE_ROWS.map(({ y, line }) => (
        <g key={y}>
          <rect
            data-tone={y === ALTERNATIVE_PICK ? 'wash' : undefined}
            x="164"
            y={y}
            width="132"
            height="40"
            rx="6"
          />
          <circle cx="184" cy={y + 20} r="8" />
          <path d={`M202 ${y + 20}H${line}`} />
        </g>
      ))}
    </>
  );
}

const PIPE_NODES = [34, 90, 146];

export function Pipeline() {
  return (
    <>
      {PIPE_NODES.map((y) => (
        <g key={y}>
          <circle cx="44" cy={y} r="14" />
          <path data-tone="faint" d={`M58 ${y}C100 ${y} 100 90 132 90`} />
        </g>
      ))}
      <rect x="132" y="62" width="60" height="56" rx="8" />
      <path d="M146 78h32l-11 13v12l-10 4V91ZM192 90H222" />
      <Head x={222} y={90} />
      <ellipse data-tone="wash" cx="262" cy="58" rx="30" ry="10" />
      <path data-tone="accent" d="M232 58V122A30 10 0 0 0 292 122V58M232 90A30 10 0 0 0 292 90" />
    </>
  );
}

export function Checkout() {
  return (
    <>
      <Bubble x={20} y={60} w={72} h={42} />
      <path d="M32 74H78M32 86H64M100 82H122M214 82H236" />
      <Head x={122} y={82} />
      <Head x={236} y={82} />
      <path data-tone="accent" d="M134 56h10l8 40h44l8-28h-56" />
      <circle data-tone="accent" cx="158" cy="108" r="5" />
      <circle data-tone="accent" cx="192" cy="108" r="5" />
      <path d="M246 34h54v112l-9-6-9 6-9-6-9 6-9-6-9 6Z" />
      <path d="M256 54H290" />
      <path data-tone="faint" d="M256 70H290M256 84H280M256 98H290" />
      <Tick x={300} y={34} />
    </>
  );
}

const RESULT_ROWS = [14, 68, 122];

export function WebSearch() {
  return (
    <>
      <circle cx="86" cy="90" r="52" />
      <ellipse cx="86" cy="90" rx="22" ry="52" />
      <path d="M34 90H138" />
      <path data-tone="faint" d="M42 62H130M42 118H130" />
      {RESULT_ROWS.map((y, index) => (
        <g key={y}>
          <path data-tone="accent" d={`M138 90C170 90 164 ${y + 22} 196 ${y + 22}`} />
          <rect
            data-tone={index === 0 ? 'wash' : undefined}
            x="196"
            y={y}
            width="100"
            height="44"
            rx="6"
          />
          <path d={`M208 ${y + 14}H256`} />
          <path data-tone="faint" d={`M208 ${y + 26}H284M208 ${y + 35}H262`} />
        </g>
      ))}
      <circle data-tone="dot" cx="138" cy="90" r="3.5" />
    </>
  );
}

const CLIMB_DOTS = [
  { x: 56, y: 146 },
  { x: 108, y: 116 },
  { x: 160, y: 86 },
  { x: 212, y: 56 },
];

export function Climb() {
  return (
    <>
      <path d="M30 158h52v-30h52v-30h52v-30h52v-30h52M262 38V10" />
      <path data-tone="wash" d="M262 10h26l-7 8 7 8h-26Z" />
      {CLIMB_DOTS.map(({ x, y }) => (
        <circle key={x} data-tone="dot" cx={x} cy={y} r="3.5" />
      ))}
    </>
  );
}

export function Balance() {
  return (
    <>
      <path d="M130 156H190M160 156V44M70 52H250" />
      <circle cx="160" cy="40" r="5" />
      <path d="M70 52l-26 52h52ZM44 104a26 12 0 0 0 52 0" />
      <path data-tone="accent" d="M250 52l-26 52h52ZM224 104a26 12 0 0 0 52 0" />
      <Lens x={69} y={88} />
      <Spark x={250} y={90} />
    </>
  );
}

export function OpenCode() {
  return (
    <>
      <rect x="24" y="30" width="124" height="120" rx="8" />
      <path d="M68 70l-18 20 18 20M104 70l18 20-18 20M94 62l-16 56" />
      <path d="M200 30V150" />
      <circle cx="200" cy="40" r="6" />
      <circle cx="200" cy="140" r="6" />
      <path data-tone="accent" d="M200 52C200 72 256 62 256 84V96C256 118 200 108 200 128" />
      <circle data-tone="dot" cx="256" cy="90" r="6" />
    </>
  );
}
