import { useEffect, useMemo, useState } from 'react';
import { loadKanaStrokes, loadKanjiStudy, loadWordSentences, useContent, type ContentIndex } from '../../content/load';
import { writeTriesPref, writingPref } from '../../app/writingPref';
import type { SessionContext } from '../../domain/session';
import { canListen } from '../../ui/speak';
import { shouldShowFurigana } from '../../domain/furigana';
import type { GrammarSentence } from '../../content/types';
import type { Item } from '../../domain/model';
import { useCardMap, useItemResolver } from '../../data/queries';

export interface SessionEnv {
  content: ContentIndex;
  ctx: SessionContext;
  getItem: (id: string) => Item | undefined;
  /** shouldShowFurigana bound to the learner's kanji meaning cards. */
  showRuby: (char: string) => boolean;
  cards: Map<string, import('../../domain/model').Card>;
}

function poolKey(item: Item): string {
  return item.kind === 'kana' ? `kana:${item.data.script}` : `${item.kind}:${item.data.level}`;
}

/** Builds the SessionContext (item resolver + same kind/level pools) and furigana rule. null while loading. */
export function useSessionEnv(): SessionEnv | null {
  const content = useContent();
  const resolve = useItemResolver();
  const cards = useCardMap();
  const [strokes, setStrokes] = useState<Record<string, string[]> | null>(null);
  const [sentences, setSentences] = useState<Record<string, GrammarSentence[]> | null>(null);
  // Sentences for the missing-word questions. A failed load just means none of those.
  useEffect(() => {
    let live = true;
    loadWordSentences().catch(() => ({})).then((all) => { if (live) setSentences(all); });
    return () => { live = false; };
  }, []);
  // Stroke paths for the writing exercise: kana by character, kanji by character. A failed load just means no writing questions.
  useEffect(() => {
    let live = true;
    Promise.all([loadKanaStrokes(), loadKanjiStudy()])
      .then(([kana, kanji]) => ({ ...kana, ...Object.fromEntries(Object.entries(kanji).map(([c, k]) => [c, k.strokes])) }))
      .catch(() => ({}) as Record<string, string[]>)
      .then((all) => { if (live) setStrokes(all); });
    return () => { live = false; };
  }, []);
  return useMemo(() => {
    if (!content || !resolve || !cards || !strokes || !sentences) return null;
    const pools = new Map<string, Item[]>();
    const add = (it: Item | undefined) => {
      if (!it) return;
      const k = poolKey(it);
      const arr = pools.get(k);
      if (arr) arr.push(it);
      else pools.set(k, [it]);
    };
    for (const k of content.kana.kana) add(content.item(k.id));
    for (const lv of [content.n5, content.n4]) {
      for (const k of lv.kanji) add(content.item(k.id));
      for (const w of lv.words) add(content.item(w.id));
    }
    for (const p of content.grammar.patterns) add(content.item(p.id));
    const ctx: SessionContext = {
      getItem: resolve,
      // Read at build time: voices can load a moment after the page opens.
      get listening() { return canListen(); },
      get writing() { return writingPref.get(); },
      get writeTries() { return writeTriesPref.get(); },
      strokes: (item) => (item.kind === 'kana' ? strokes[item.data.char] : item.kind === 'kanji' ? strokes[item.data.char] : undefined),
      sentences: (item) => sentences[item.id],
      pool: (item) => (pools.get(poolKey(item)) ?? []).filter((i) => i.id !== item.id),
    };
    const showRuby = (char: string) => shouldShowFurigana(char, (c) => cards.get(`kanji:${c}#meaning`)?.stage ?? 0);
    return { content, ctx, getItem: resolve, showRuby, cards };
  }, [content, resolve, cards, strokes, sentences]);
}
