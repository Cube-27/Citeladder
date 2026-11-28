import './rungs.css';

type RungLevel = 0 | 1 | 2 | 3;

const RUNG_LABELS = ['Not cited', 'Mentioned', 'Cited', 'Top source'] as const;
const RUNGS = [1, 2, 3] as const;

export function Rungs({
  level,
  label,
  showLabel = false,
}: Readonly<{ level: RungLevel; label?: string; showLabel?: boolean }>) {
  const text = label ?? RUNG_LABELS[level];
  return (
    <span className="cl-rungs">
      <span aria-hidden className="cl-rungs-bars">
        {RUNGS.map((rung) => (
          <span
            key={rung}
            data-rung={rung}
            data-on={rung <= level ? '' : undefined}
            className="cl-rung"
          />
        ))}
      </span>
      <span className={showLabel ? 'cl-rungs-label' : 'sr-only'}>{text}</span>
    </span>
  );
}
