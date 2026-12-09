import { useMemo } from 'react';

const COLORS = ['#58cc02', '#ce82ff', '#ffc800', '#ff4b4b', '#1cb0f6', '#ff9600'];

/** A one-off burst of falling confetti over the screen. Pure CSS; hidden from screen readers. */
export function Confetti({ count = 40 }: { count?: number }) {
  const pieces = useMemo(
    () => Array.from({ length: count }, (_, i) => ({
      left: `${Math.random() * 100}%`,
      bg: COLORS[i % COLORS.length],
      style: {
        '--dx': `${(Math.random() - 0.5) * 160}px`,
        '--rot': `${360 + Math.random() * 720}deg`,
        '--dur': `${1.8 + Math.random() * 1.4}s`,
        '--delay': `${Math.random() * 0.5}s`,
      } as React.CSSProperties,
    })),
    [count],
  );
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      {pieces.map((p, i) => <span key={i} className="confetti-piece" style={{ ...p.style, left: p.left, background: p.bg }} />)}
    </div>
  );
}
