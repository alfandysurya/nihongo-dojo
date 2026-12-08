export interface Bar { label: string; value: number; highlight?: boolean }

/** Simple SVG bar chart. Labels are shown for the first, last and every `labelEvery`-th bar. */
export function BarChart({ data, height = 110, goal, labelEvery = 7, label = 'Bar chart', unit = '' }: {
  data: Bar[];
  height?: number;
  goal?: number;
  labelEvery?: number;
  label?: string;
  unit?: string;
}) {
  const n = Math.max(1, data.length);
  const slot = 10;
  const w = n * slot;
  const top = 6;
  const bottom = 16;
  const plotH = height - top - bottom;
  const max = Math.max(1, goal ?? 0, ...data.map((d) => d.value));
  const y = (v: number) => top + plotH * (1 - v / max);
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${w} ${height}`} className="w-full">
      <line x1={0} x2={w} y1={top + plotH} y2={top + plotH} stroke="var(--color-border)" strokeWidth={0.6} />
      {goal ? (
        <line x1={0} x2={w} y1={y(goal)} y2={y(goal)} stroke="var(--color-warning)" strokeWidth={0.6} strokeDasharray="2 2" />
      ) : null}
      {data.map((d, i) => {
        const h = Math.max(d.value > 0 ? 1.5 : 0, (d.value / max) * plotH);
        return (
          <rect key={i} x={i * slot + 1.5} y={top + plotH - h} width={slot - 3} height={h} rx={1.5} fill={d.highlight ? 'var(--color-blue)' : 'var(--color-primary)'}>
            <title>{`${d.label}: ${d.value}${unit}`}</title>
          </rect>
        );
      })}
      {data.map((d, i) =>
        i === 0 || i === n - 1 || (labelEvery > 0 && i % labelEvery === 0 && n - 1 - i >= 3) ? (
          <text key={`l${i}`} x={i * slot + slot / 2} y={height - 3} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'} fontSize={5} fill="var(--color-muted)">
            {d.label}
          </text>
        ) : null,
      )}
    </svg>
  );
}
