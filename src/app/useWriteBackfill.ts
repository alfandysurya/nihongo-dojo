import { useEffect, useRef } from 'react';
import { loadKanaStrokes, loadKanjiStudy, useContent } from '../content/load';
import { backfillWriteCards } from '../data/repo';
import { useCards } from '../data/queries';
import { hasWriteFacet } from '../domain/session';
import { writingPref } from './writingPref';

/** Kana and kanji learned before writing had its own card get one (stage 0, 10 a day from today). Runs while writing
 *  questions are on, whenever the cards change (a second run finds nothing to add), so turning writing on later
 *  backfills then. Cheap: one pass over the cards, and a write only when something is missing. */
export function useWriteBackfill(): void {
  const writing = writingPref.use();
  const content = useContent();
  const cards = useCards();
  const busy = useRef(false);
  useEffect(() => {
    if (!writing || !content || !cards || busy.current) return;
    // Nothing to do unless some learned kana / kanji lacks its write card.
    const have = new Set(cards.filter((c) => c.facet === 'write').map((c) => c.itemId));
    if (!cards.some((c) => !c.orphaned && !have.has(c.itemId) && (c.facet === 'recognize' || c.facet === 'meaning') && (c.itemId.startsWith('kana:') || c.itemId.startsWith('kanji:')))) return;
    busy.current = true;
    (async () => {
      const [kana, kanji] = await Promise.all([loadKanaStrokes(), loadKanjiStudy()]);
      const canWrite = (id: string) => {
        const it = content.item(id);
        if (!it || !hasWriteFacet(it) || (it.kind !== 'kana' && it.kind !== 'kanji')) return false;
        const strokes = it.kind === 'kana' ? kana[it.data.char] : kanji[it.data.char]?.strokes;
        return !!strokes?.length;
      };
      await backfillWriteCards(canWrite, Date.now());
    })().catch((e) => console.warn('write backfill failed', e)).finally(() => { busy.current = false; });
  }, [writing, content, cards]);
}
