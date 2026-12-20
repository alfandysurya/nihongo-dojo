import type { Stage } from '../domain/model';
import { StageChip } from './StageChip';

/** Stage chips for each facet of an item (Meaning, Reading, Writing...) with the overall level, which is what the charts show. */
export function FacetProgress({ facets, overall, note }: { facets: { label: string; stage: Stage | undefined; off?: boolean }[]; overall: Stage; note?: string }) {
  return (
    <div className="space-y-2">
      <div className="grid gap-2 text-center" style={{ gridTemplateColumns: `repeat(${facets.length}, minmax(0, 1fr))` }}>
        {facets.map((f) => (
          <div key={f.label} className={`flex flex-col items-center gap-1 ${f.off ? 'opacity-60' : ''}`}>
            <span className="text-sm font-bold">{f.label}</span>
            <StageChip stage={f.stage} />
            {f.off ? <span className="text-[11px] font-bold text-muted">off in Settings</span> : null}
          </div>
        ))}
      </div>
      <div className="flex items-center justify-center gap-2 text-sm font-bold text-muted">Overall <StageChip stage={overall} /></div>
      {note ? <p className="text-center text-xs text-muted">{note}</p> : null}
    </div>
  );
}
