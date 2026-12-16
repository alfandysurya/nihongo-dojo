import type { Kana } from '../content/types';
import { STAGE_NAMES, stageColor, stageText } from './StageChip';

/** Gojuon-style grid: rows by kana.row, columns by kana.col. Cells coloured by SRS stage (stage 4 = gold). */
export function KanaGrid({ kana, stageOf, onSelect }: { kana: Kana[]; stageOf: (id: string) => number | undefined; onSelect?: (k: Kana) => void }) {
  const rows: string[] = [];
  const byRow = new Map<string, Kana[]>();
  for (const k of kana) {
    if (!byRow.has(k.row)) {
      byRow.set(k.row, []);
      rows.push(k.row);
    }
    byRow.get(k.row)!.push(k);
  }
  const cols = Math.max(1, ...kana.map((k) => k.col + 1));
  return (
    <div className="grid gap-1.5 md:gap-2 lg:max-w-2xl lg:gap-3" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {rows.flatMap((r) => {
        const cells: (Kana | undefined)[] = Array.from({ length: cols }, () => undefined);
        for (const k of byRow.get(r)!) cells[k.col] = k;
        return cells.map((k, i) => {
          if (!k) return <div key={`${r}-${i}`} aria-hidden />;
          const stage = stageOf(k.id) ?? 0;
          return (
            <button
              key={k.id}
              type="button"
              onClick={() => onSelect?.(k)}
              aria-label={`${k.char}, ${k.romaji}, ${STAGE_NAMES[stage]}`}
              style={{ background: stageColor(stage), color: stageText(stage) }}
              className={`flex aspect-square flex-col items-center justify-center rounded-xl border-2 border-black/10 relative focus-visible:outline-3 focus-visible:outline-blue `}
            >
              {stage === 4 ? <span aria-hidden className="absolute right-1 top-0.5 text-[10px] text-warning">★</span> : null}
              <span lang="ja" className="text-2xl font-bold leading-none md:text-3xl lg:text-4xl">{k.char}</span>
              <span className="mt-0.5 text-[11px] font-bold opacity-70 lg:text-sm">{k.romaji}</span>
            </button>
          );
        });
      })}
    </div>
  );
}
