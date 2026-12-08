import type { Stage } from '../domain/model';
export const STAGE_NAMES = ['New', 'Learning', 'Familiar', 'Strong', 'Mastered'] as const;
export const stageColor = (s: number | undefined) => `var(--stage-${s ?? 0})`;
export function StageChip({ stage }: { stage: Stage | undefined }) {
  const s = stage ?? 0;
  return (
    <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold" style={{ background: stageColor(s), color: s === 0 ? 'var(--color-muted)' : '#fff' }}>
      {STAGE_NAMES[s]}
    </span>
  );
}
