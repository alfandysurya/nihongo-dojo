import { useEffect, useState } from 'react';
import { loadSentences, type ExampleSentence } from '../content/load';
import { sentenceRomaji } from './ExampleSentences';
import { SpeakButton } from './SpeakButton';

/** Furigana text with the target kanji highlighted (ruby kept). */
function Highlighted({ f, char }: { f: ExampleSentence['f']; char: string }) {
  return (
    <span lang="ja" className="text-lg leading-[2]">
      {f.map(([t, r], i) => {
        const pieces = [...t].map((c, j) => c === char
          ? <mark key={j} className="rounded bg-blue/20 px-0.5 font-extrabold text-blue-dark underline decoration-blue decoration-2 underline-offset-4">{c}</mark>
          : <span key={j}>{c}</span>);
        return r ? <ruby key={i}>{pieces}<rt className="text-[0.45em] font-normal">{r}</rt></ruby> : <span key={i}>{pieces}</span>;
      })}
    </span>
  );
}

/** Example sentences for a kanji, gathered from the sentences of its words (de-duplicated). */
export function KanjiSentences({ char, wordIds, max = 4, compact = false }: { char: string; wordIds: string[]; max?: number; compact?: boolean }) {
  const [list, setList] = useState<ExampleSentence[] | undefined>(undefined);
  const key = wordIds.join('|');
  useEffect(() => {
    let alive = true;
    loadSentences().then((all) => {
      if (!alive) return;
      const seen = new Set<string>();
      const out: ExampleSentence[] = [];
      for (const id of key.split('|')) for (const s of all[id] ?? []) {
        const k = s.f.map(([t]) => t).join('');
        if (seen.has(k) || !k.includes(char)) continue;
        seen.add(k); out.push(s);
      }
      // Its own words have none (語): borrow sentences of other words that use this kanji.
      if (out.length < max) for (const list of Object.values(all)) {
        for (const s of list) {
          const k = s.f.map(([t]) => t).join('');
          if (seen.has(k) || !k.includes(char)) continue;
          seen.add(k); out.push(s);
          if (out.length >= max) break;
        }
        if (out.length >= max) break;
      }
      setList(out.slice(0, max));
    }).catch(() => alive && setList([]));
    return () => { alive = false; };
  }, [char, key, max]);

  if (list === undefined) return compact ? null : <p className="text-sm text-muted">Loading…</p>;
  if (!list.length) return compact ? null : <p className="text-sm text-muted">No example sentences yet.</p>;
  return (
    <div className="space-y-2 text-left">
      {list.map((s, i) => (
        <div key={i} className="flex items-start gap-3 rounded-xl bg-surface-2 p-3">
          <div className="min-w-0 flex-1">
            <Highlighted f={s.f} char={char} />
            <p className="text-sm font-bold text-muted">{s.r ?? sentenceRomaji(s.f)}</p>
            <p className="text-sm text-muted">{s.en}</p>
          </div>
          <SpeakButton text={s.f.map(([t, r]) => r ?? t).join('')} size="sm" />
        </div>
      ))}
      <p className="text-[10px] text-muted">Sentences from Tatoeba.org (CC BY 2.0 FR)</p>
    </div>
  );
}
