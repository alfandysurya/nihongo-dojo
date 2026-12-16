import type { Stage } from '../domain/model';
export const STAGE_NAMES = ['New', 'Learning', 'Familiar', 'Strong', 'Mastered'] as const;
export const stageColor = (s: number | undefined) => `var(--stage-${s ?? 0})`;
/** Readable text on a stage colour: dark on the light steps, white on deep-green Mastered. */
export const stageText = (s: number | undefined) => (!s ? 'var(--color-text)' : s === 4 ? '#ffffff' : '#1b2a33');
export function StageChip({ stage }: { stage: Stage | undefined }) {
  const s = stage ?? 0;
  return (
    <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold" style={{ background: stageColor(s), color: s === 0 ? 'var(--color-muted)' : stageText(s) }}>
      {s === 4 ? '★ ' : ''}{STAGE_NAMES[s]}
    </span>
  );
}
