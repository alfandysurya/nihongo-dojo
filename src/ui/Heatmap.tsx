import { useEffect, useRef } from 'react';
import { addDays } from '../domain/time';

const CELL = 11;
const GAP = 3;
const OPACITY = [0.35, 0.55, 0.8, 1];

function weekdayMon0(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

function level(v: number, goal: number): number {
  if (v <= 0) return 0;
  if (v < goal / 2) return 1;
  if (v < goal) return 2;
  if (v < goal * 2) return 3;
  return 4;
}

/** 365-day calendar of daily XP (columns = weeks, rows = Mon..Sun). */
export function Heatmap({ values, endDate, days = 365, goal = 20, label = 'Daily XP, last year' }: {
  values: Map<string, number> | Record<string, number>;
  endDate: string;
  days?: number;
  goal?: number;
  label?: string;
}) {
  const get = (d: string) => (values instanceof Map ? values.get(d) : values[d]) ?? 0;
  const start = addDays(endDate, -(days - 1));
  const offset = weekdayMon0(start);
  const cols = Math.ceil((days + offset) / 7);
  const width = cols * (CELL + GAP);
  const height = 7 * (CELL + GAP);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.scrollLeft = ref.current.scrollWidth;
  }, [cols]);

  const cells = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(start, i);
    const idx = i + offset;
    const v = get(date);
    const lv = level(v, goal);
    cells.push(
      <rect
        key={date}
        x={Math.floor(idx / 7) * (CELL + GAP)}
        y={(idx % 7) * (CELL + GAP)}
        width={CELL}
        height={CELL}
        rx={3}
        fill={lv === 0 ? 'var(--color-border)' : 'var(--color-primary)'}
        fillOpacity={lv === 0 ? 1 : OPACITY[lv - 1]}
      >
        <title>{`${date}: ${v} XP`}</title>
      </rect>,
    );
  }
  return (
    <div ref={ref} className="overflow-x-auto">
      <svg role="img" aria-label={label} width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="md:h-auto md:w-full md:min-w-[520px]">
        {cells}
      </svg>
    </div>
  );
}
