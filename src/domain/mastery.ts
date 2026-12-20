// One mastery level (stage 0..4) per item, shown on the charts and lists: the average of its facets' stages.
import type { Card, Stage } from './model';

type CardLookup = (cardId: string) => Pick<Card, 'stage'> | undefined;

/** Average of stages, rounded to the nearest stage with .5 going down (2.5 -> 2), so a higher level has to be earned by
 *  every facet: Mastered needs an average above 3.5. Empty list = 0 (New). */
export function averageStage(stages: number[]): Stage {
  if (!stages.length) return 0;
  const avg = stages.reduce((s, x) => s + x, 0) / stages.length;
  return Math.max(0, Math.min(4, Math.ceil(avg - 0.5))) as Stage;
}

/** Stage of a kanji: average of its meaning, reading and (when `writing`) write cards. A missing card counts as 0 (New).
 *  `writing` is false when writing questions are off or the kanji has no stroke data: then only meaning and reading count. */
export function kanjiMastery(get: CardLookup, kanjiId: string, writing: boolean): Stage {
  const s = (f: string) => get(`${kanjiId}#${f}`)?.stage ?? 0;
  return averageStage(writing ? [s('meaning'), s('reading'), s('write')] : [s('meaning'), s('reading')]);
}

/** Stage of a kana: average of its recognize and (when `writing`) write cards. */
export function kanaMastery(get: CardLookup, kanaId: string, writing: boolean): Stage {
  const s = (f: string) => get(`${kanaId}#${f}`)?.stage ?? 0;
  return averageStage(writing ? [s('recognize'), s('write')] : [s('recognize')]);
}

/** Stage of any item from its cards (as the Bank "Learned" list has them): kanji/kana average with the write card when
 *  `writing`; words (and bank items) use the lowest of their cards, as before. */
export function itemMasteryFromCards(itemId: string, cards: Pick<Card, 'facet' | 'stage'>[], writing: boolean): Stage {
  if (!cards.length) return 0;
  const by = new Map(cards.map((c) => [c.facet, c.stage]));
  const get: CardLookup = (id) => { const st = by.get(id.split('#')[1] as Card['facet']); return st === undefined ? undefined : { stage: st }; };
  // an item with no write card (combination kana, no strokes) is rated on its quiz facets alone
  if (itemId.startsWith('kanji:')) return kanjiMastery(get, itemId, writing && by.has('write'));
  if (itemId.startsWith('kana:')) return kanaMastery(get, itemId, writing && by.has('write'));
  return Math.min(...cards.filter((c) => c.facet !== 'write').map((c) => c.stage)) as Stage;
}
