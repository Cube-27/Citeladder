import './table-chart.css';

const PERCENT = /^[\d.]+%$/;
const MAX_GROUPS = 12;
const MAX_SERIES = 4;

type TableNode = Readonly<{
  type: string;
  tagName?: string;
  value?: string;
  properties?: Readonly<{ className?: unknown }>;
  children?: readonly TableNode[];
}>;

type TableChartData = Readonly<{
  groups: readonly string[];
  series: readonly Readonly<{ label: string; values: readonly (number | null)[] }>[];
}>;

const textOf = (node: TableNode): string =>
  node.properties?.className === 'cl-cell-source'
    ? ''
    : (node.value ?? (node.children ?? []).map(textOf).join(''));

export function tableRows(node: TableNode): string[][] {
  if (node.tagName === 'tr')
    return [
      (node.children ?? []).filter((cell) => cell.tagName).map((cell) => textOf(cell).trim()),
    ];
  return (node.children ?? []).flatMap(tableRows);
}

const share = (cell: string | undefined) =>
  cell !== undefined && PERCENT.test(cell) ? Number.parseFloat(cell) : null;

export function tableChart(rows: readonly (readonly string[])[]): TableChartData | null {
  const [head, ...body] = rows;
  if (!head || body.length < 2) return null;
  const columns = head
    .map((_, column) => column)
    .filter(
      (column) =>
        column > 0 && body.filter((row) => share(row[column]) !== null).length >= body.length * 0.8,
    );
  if (columns.length === 0) return null;
  const byRow = (): TableChartData => ({
    groups: body.map((row) => row[0] ?? ''),
    series: columns.map((column) => ({
      label: head[column] ?? '',
      values: body.map((row) => share(row[column])),
    })),
  });
  if (columns.length < MAX_SERIES && body.length <= MAX_GROUPS) return byRow();
  if (body.length <= MAX_SERIES && columns.length <= MAX_GROUPS) {
    return {
      groups: columns.map((column) => head[column] ?? ''),
      series: body.map((row) => ({
        label: row[0] ?? '',
        values: columns.map((column) => share(row[column])),
      })),
    };
  }
  return columns.length === MAX_SERIES && body.length <= MAX_GROUPS ? byRow() : null;
}

export function TableChart({
  chart,
  labelledBy,
}: Readonly<{ chart: TableChartData; labelledBy?: string }>) {
  const top = Math.max(
    1,
    ...chart.series.flatMap(({ values }) => values.map((value) => value ?? 0)),
  );
  return (
    <figure className="cl-tchart" aria-labelledby={labelledBy}>
      {chart.series.length > 1 && (
        <ul className="cl-note cl-tchart-legend">
          {chart.series.map((series, tone) => (
            <li key={series.label}>
              <span className="cl-tchart-key" data-tone={tone} />
              {series.label}
            </li>
          ))}
        </ul>
      )}
      <dl className="cl-tchart-rows">
        {chart.groups.map((group, index) => (
          <div key={group} className="cl-tchart-row">
            <dt>{group}</dt>
            {chart.series.map((series, tone) => {
              const value = series.values[index];
              return value === null || value === undefined ? null : (
                <dd key={series.label} aria-label={`${series.label}: ${value}%`}>
                  <span
                    className="cl-tchart-bar"
                    data-tone={tone}
                    style={{ '--tchart-share': `${(value / top) * 100}%` }}
                  />
                  <span className="cl-note cl-tchart-value">{value}%</span>
                </dd>
              );
            })}
          </div>
        ))}
      </dl>
    </figure>
  );
}
