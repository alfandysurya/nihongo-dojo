import { useMemo } from 'react';
import { useContent, type ContentIndex } from '../../content/load';
import type { SessionContext } from '../../domain/session';
import { canListen } from '../../ui/speak';
import { shouldShowFurigana } from '../../domain/furigana';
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
  return useMemo(() => {
    if (!content || !resolve || !cards) return null;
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
    const ctx: SessionContext = {
      getItem: resolve,
      // Read at build time: voices can load a moment after the page opens.
      get listening() { return canListen(); },
      pool: (item) => (pools.get(poolKey(item)) ?? []).filter((i) => i.id !== item.id),
    };
    const showRuby = (char: string) => shouldShowFurigana(char, (c) => cards.get(`kanji:${c}#meaning`)?.stage ?? 0);
    return { content, ctx, getItem: resolve, showRuby, cards };
  }, [content, resolve, cards]);
}
