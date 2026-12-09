import { play } from './sound';
import { useMemo, useState } from 'react';

export interface MatchPair { id: string; left: string; right: string }

function shuffled<T>(a: T[]): T[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j]!, r[i]!];
  }
  return r;
}

/** Tap one tile on the left, then its partner on the right. onDone(mistakes) fires when every pair is matched. */
export function MatchGrid({ pairs, leftLang = 'ja', rightLang = 'en', onDone }: { pairs: MatchPair[]; leftLang?: 'ja' | 'en' | 'romaji'; rightLang?: 'ja' | 'en' | 'romaji'; onDone: (mistakes: number) => void }) {
  const rightOrder = useMemo(() => shuffled(pairs), [pairs]);
  const [selLeft, setSelLeft] = useState<string | null>(null);
  const [selRight, setSelRight] = useState<string | null>(null);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [wrong, setWrong] = useState<{ l: string; r: string } | null>(null);
  const [mistakes, setMistakes] = useState(0);

  const attempt = (l: string, r: string) => {
    if (l === r) {
      const next = new Set(matched).add(l);
      setMatched(next);
      play('pop');
      setSelLeft(null);
      setSelRight(null);
      if (next.size === pairs.length) onDone(mistakes);
    } else {
      setMistakes((m) => m + 1);
      play('wrong');
      setWrong({ l, r });
      setTimeout(() => {
        setWrong(null);
        setSelLeft(null);
        setSelRight(null);
      }, 500);
    }
  };

  const pickLeft = (id: string) => {
    if (wrong || matched.has(id)) return;
    setSelLeft(id);
    if (selRight) attempt(id, selRight);
  };
  const pickRight = (id: string) => {
    if (wrong || matched.has(id)) return;
    setSelRight(id);
    if (selLeft) attempt(selLeft, id);
  };

  const tile = (id: string, text: string, side: 'l' | 'r', lang: string) => {
    const done = matched.has(id);
    const selected = side === 'l' ? selLeft === id : selRight === id;
    const isWrong = wrong !== null && (side === 'l' ? wrong.l === id : wrong.r === id);
    const cls = done
      ? 'border-primary bg-success-bg text-primary-text opacity-70'
      : isWrong
        ? 'shake border-danger bg-danger-bg text-danger-dark'
        : selected
          ? 'border-blue bg-blue/10'
          : 'border-border bg-surface hover:bg-surface-2';
    return (
      <button
        key={side + id}
        type="button"
        disabled={done}
        aria-pressed={selected}
        onClick={() => (side === 'l' ? pickLeft(id) : pickRight(id))}
        lang={lang === 'ja' ? 'ja' : undefined}
        className={`flex min-h-14 w-full items-center justify-center gap-1 rounded-xl border-2 border-b-4 px-2 py-2 text-center font-bold focus-visible:outline-3 focus-visible:outline-blue ${lang === 'ja' ? 'text-xl' : 'text-base'} ${cls}`}
      >
        {done ? <span aria-label="Matched" role="img">✓</span> : null}
        {text}
      </button>
    );
  };

  return (
    <div className="grid grid-cols-2 gap-3" role="group" aria-label="Match the pairs">
      <div className="space-y-3">{pairs.map((p) => tile(p.id, p.left, 'l', leftLang))}</div>
      <div className="space-y-3">{rightOrder.map((p) => tile(p.id, p.right, 'r', rightLang))}</div>
    </div>
  );
}
