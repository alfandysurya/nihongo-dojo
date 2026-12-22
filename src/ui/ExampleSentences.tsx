import { useEffect, useState } from 'react';
import { toRomaji } from 'wanakana';
import { useFuriganaHidden } from '../app/furiganaPref';
import { loadSentences, type ExampleSentence } from '../content/load';
import { SentenceRow } from './SentenceRow';
import { sentenceSpans, WordColorKey } from './SentenceColors';

const PARTICLES: Record<string, string> = { は: 'wa', へ: 'e', を: 'o', が: 'ga', に: 'ni', で: 'de', と: 'to', も: 'mo', の: 'no', か: 'ka', や: 'ya' };

/** Fallback romaji when the build has none (sentences.json carries `r` from kuromoji): particles standing alone are spaced and read as spoken (は = wa, を = o).
 *  Word breaks are a best guess: a space before each kanji or katakana segment. */
export function sentenceRomaji(f: [string, string?][]): string {
  const out = f.map(([t, r]) => {
    const kana = r ?? t;
    if (PARTICLES[kana]) return ` ${PARTICLES[kana]} `;
    // A kanji or katakana segment starts a new word.
    return (r || /^[\u30a1-\u30fa\u30fc]+$/.test(t) ? ' ' : '') + toRomaji(kana);
  }).join('').replace(/\s+/g, ' ').replace(/\s+([.,!?])/g, '$1').trim();
  return out.charAt(0).toUpperCase() + out.slice(1);
}

export function useSentences(wordId: string): ExampleSentence[] | undefined {
  const [list, setList] = useState<ExampleSentence[] | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    loadSentences().then((all) => alive && setList(all[wordId] ?? [])).catch(() => alive && setList([]));
    return () => { alive = false; };
  }, [wordId]);
  return list;
}

/** Example sentences with furigana, translation and a speaker button (reads the kana, so TTS gets it right). */
export function ExampleSentences({ wordId, max = 2, title = 'Example', card = false }: { wordId: string; max?: number; title?: string; card?: boolean }) {
  const list = useSentences(wordId);
  const hidden = useFuriganaHidden();
  if (!list?.length) return null;
  const shown = list.slice(0, max);
  return (
    <div className={card ? 'space-y-2 rounded-2xl border-2 border-border bg-surface p-3 text-left' : 'space-y-2 text-left'}>
      <h3 className={card ? 'text-center text-sm font-extrabold' : 'text-sm font-extrabold uppercase tracking-wide text-muted'}>{title}</h3>
      {shown.map((s, i) => {
        const sp = sentenceSpans(s, s.at);
        return <SentenceRow key={i} f={s.f} romaji={s.r ?? sentenceRomaji(s.f)} en={s.en} words={s.t} spans={s.r ? sp : { ...sp, r: [] }} furigana={!!s.a?.length || !hidden} />;
      })}
      <WordColorKey />
      {shown.every((s) => s.own) ? null : <p className="text-[10px] text-muted">Sentences from Tatoeba.org (CC BY 2.0 FR)</p>}
    </div>
  );
}
