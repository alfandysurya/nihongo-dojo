// Which lessons count as finished. The N5 and N4 paths were regrouped by textbook lesson, so a finished lesson from the
// old path no longer has a node of its own: its items are what carries over.
import type { Lesson, Skill } from '../content/types';
import type { Card, Item, LessonRow } from './model';
import { facetsFor } from './session';
import { cardId } from './srs';

/** Ids of the cards that count as learned: stage 1 or higher and still in the course. */
export function learnedCardIds(cards: Iterable<Card>): Set<string> {
  const out = new Set<string>();
  for (const c of cards) if (!c.orphaned && c.stage >= 1) out.add(c.id);
  return out;
}
/** Is every quiz card of this item learned? */
export const itemLearned = (item: Item | undefined, learned: Set<string>): boolean =>
  !!item && facetsFor(item).every((f) => learned.has(cardId(item.id, f)));

interface Path { lessons: Lesson[]; skills: Skill[] }

/** Saved lesson rows plus every path lesson whose items are all learned already (each quiz card at stage 1 or higher).
 *  A practice lesson has no items of its own: it counts when its whole group was learned that way, but once a lesson of
 *  the group taught you something new, its practice is still to do. Replaying a known lesson (row.known) changes nothing. Added rows have completedAt 0. Nothing is written. */
export function withLearnedLessons(rows: Map<string, LessonRow>, cards: Iterable<Card>, tracks: Path[], item: (id: string) => Item | undefined): Map<string, LessonRow> {
  const learned = learnedCardIds(cards);
  if (!learned.size) return rows;
  const out = new Map(rows);
  const add = (id: string) => out.set(id, { lessonId: id, completedAt: 0, accuracy: 0, perfect: false, updatedAt: 0 });
  for (const t of tracks) {
    const byId = new Map(t.lessons.map((l) => [l.id, l]));
    for (const s of t.skills) {
      const lessons = s.lessonIds.map((id) => byId.get(id)).filter((l) => !!l);
      const teaching = lessons.filter((l) => l.newItemIds.length > 0);
      for (const l of teaching) if (!rows.has(l.id) && l.newItemIds.every((id) => itemLearned(item(id), learned))) add(l.id);
      if (!teaching.length || !teaching.every((l) => out.has(l.id) && (!rows.has(l.id) || rows.get(l.id)!.known))) continue;
      for (const l of lessons) if (!l.newItemIds.length && !rows.has(l.id)) add(l.id);
    }
  }
  return out;
}
