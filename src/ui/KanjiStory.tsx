import { Fragment, useEffect, useState } from 'react';
import { loadKanjiStudy, type KanjiStudy } from '../content/load';

export function useKanjiStudy(char: string): KanjiStudy | null | undefined {
  const [s, setS] = useState<KanjiStudy | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    loadKanjiStudy().then((all) => alive && setS(all[char] ?? null)).catch(() => alive && setS(null));
    return () => { alive = false; };
  }, [char]);
  return s;
}

/** A story where the CAPITAL words (keyword and part names) become small highlighted chips. */
export function StoryText({ text, className = '' }: { text: string; className?: string }) {
  const bits = text.split(/(\b[A-Z]{2,}(?:[ '-][A-Z]{2,})*\b)/);
  return (
    <p className={className}>
      {bits.map((b, i) => i % 2 ? (
        <b key={i} className="rounded-md bg-blue/15 px-1 font-extrabold text-blue-dark">{b.toLowerCase()}</b>
      ) : <Fragment key={i}>{b}</Fragment>)}
    </p>
  );
}
