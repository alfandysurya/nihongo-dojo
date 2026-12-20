import { useEffect, useState } from 'react';
import { loadKanaStrokes } from '../../content/load';

/** KanjiVG strokes of every single kana (by character); null until loaded or when loading failed. */
export function useKanaStrokes(): Record<string, string[]> | null {
  const [strokes, setStrokes] = useState<Record<string, string[]> | null>(null);
  useEffect(() => { let on = true; loadKanaStrokes().then((d) => { if (on) setStrokes(d); }).catch(() => {}); return () => { on = false; }; }, []);
  return strokes;
}
