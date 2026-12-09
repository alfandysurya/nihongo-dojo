import { useEffect, useMemo, useRef, useState } from 'react';
import { addDays } from '../domain/time';

const CELL = 11;
const GAP = 3;
const LEFT = 22; // room for weekday labels
const TOP = 14; // room for month labels
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const heat = (lv: number) => `var(--heat-${lv})`;

function weekdayMon0(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

/** GitHub-style level 0..4: 0 = nothing, then quarters of your busiest day (so a light day is light green). */
export function heatLevel(v: number, max: number): number {
  if (v <= 0 || max <= 0) return 0;
  return Math.min(4, Math.max(1, Math.ceil((v / max) * 4)));
}

/** 365-day calendar like GitHub's contribution graph: columns = weeks, rows = Mon..Sun, darker = more items. */
export function Heatmap({ values, endDate, days = 365, unit = 'items', label = 'Items studied per day, last year' }: {
  values: Map<string, number> | Record<string, number>;
  endDate: string;
  days?: number;
  unit?: string;
  label?: string;
}) {
  const get = (d: string) => (values instanceof Map ? values.get(d) : values[d]) ?? 0;
  const start = addDays(endDate, -(days - 1));
  const offset = weekdayMon0(start);
  const cols = Math.ceil((days + offset) / 7);
  const width = LEFT + cols * (CELL + GAP);
  const height = TOP + 7 * (CELL + GAP);
  const ref = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<{ date: string; v: number } | null>(null);
  useEffect(() => {
    if (ref.current) ref.current.scrollLeft = ref.current.scrollWidth;
  }, [cols]);

  const { cells, months, total, active } = useMemo(() => {
    const vals: { date: string; v: number; idx: number }[] = [];
    for (let i = 0; i < days; i++) { const date = addDays(start, i); vals.push({ date, v: get(date), idx: i + offset }); }
    const max = Math.max(0, ...vals.map((x) => x.v));
    const months: { x: number; label: string }[] = [];
    let lastMonth = '';
    for (const x of vals) {
      const m = x.date.slice(5, 7);
      if (m !== lastMonth && x.idx % 7 === 0) { months.push({ x: LEFT + Math.floor(x.idx / 7) * (CELL + GAP), label: MONTHS[Number(m) - 1] }); lastMonth = m; }
      else if (!lastMonth) lastMonth = m;
    }
    return {
      cells: vals.map((x) => ({ ...x, lv: heatLevel(x.v, max) })),
      months,
      total: vals.reduce((n, x) => n + x.v, 0),
      active: vals.filter((x) => x.v > 0).length,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values, start, days, offset]);

  return (
    <div className="space-y-2">
      <p className="text-sm font-bold text-muted">{total} {unit} on {active} day{active === 1 ? '' : 's'} in the last year</p>
      <div ref={ref} className="overflow-x-auto">
        <svg role="img" aria-label={label} width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="md:h-auto md:w-full md:min-w-[560px]">
          {months.map((m) => <text key={`${m.x}`} x={m.x} y={10} className="fill-[var(--color-muted)] text-[9px] font-bold">{m.label}</text>)}
          {['Mon', 'Wed', 'Fri'].map((d, i) => <text key={d} x={0} y={TOP + (i * 2) * (CELL + GAP) + CELL - 2} className="fill-[var(--color-muted)] text-[8px] font-bold">{d}</text>)}
          {cells.map((c) => (
            <rect key={c.date} x={LEFT + Math.floor(c.idx / 7) * (CELL + GAP)} y={TOP + (c.idx % 7) * (CELL + GAP)} width={CELL} height={CELL} rx={2.5}
              fill={heat(c.lv)} stroke={picked?.date === c.date ? 'var(--color-text)' : 'none'} strokeWidth={1.2}
              onClick={() => setPicked(picked?.date === c.date ? null : { date: c.date, v: c.v })}>
              <title>{`${c.date}: ${c.v} ${unit}`}</title>
            </rect>
          ))}
        </svg>
      </div>
      <div className="flex items-center justify-between gap-2 text-xs font-semibold text-muted">
        <span>{picked ? `${picked.v} ${unit} on ${picked.date}` : 'Tap a day to see it'}</span>
        <span className="flex items-center gap-1">Less{[0, 1, 2, 3, 4].map((lv) => <span key={lv} className="inline-block h-[11px] w-[11px] rounded-[3px]" style={{ background: heat(lv) }} />)}More</span>
      </div>
    </div>
  );
}
