import { useEffect, useState } from 'react';
import { loadKanjiStudy, type KanjiStudy } from '../../content/load';

/** Keyword, strokes and part tree for every app kanji. Null until loaded. */
export function useKanjiStudy(): Record<string, KanjiStudy> | null {
  const [study, setStudy] = useState<Record<string, KanjiStudy> | null>(null);
  useEffect(() => {
    let live = true;
    loadKanjiStudy().then(
      (s) => { if (live) setStudy(s); },
      (err) => console.error('Kanji study failed to load', err),
    );
    return () => { live = false; };
  }, []);
  return study;
}
