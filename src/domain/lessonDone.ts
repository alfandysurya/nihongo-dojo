// Which lessons count as finished. The N5 and N4 paths were regrouped by textbook lesson, so a finished lesson from the
// old path no longer has a node of its own: its items are what carries over.
import type { Lesson, Skill } from '../content/types';
import type { Card, Item, LessonRow } from './model';
import { facetsFor } from './session';
import { cardId } from './srs';

interface Path { lessons: Lesson[]; skills: Skill[] }

/** Saved lesson rows plus every path lesson whose items are all learned already (each quiz card at stage 1 or higher).
 *  A practice lesson has no items of its own: it counts when its whole group was learned that way, but once you finish
 *  a lesson of the group yourself, its practice is still to do. Added rows have completedAt 0. Nothing is written. */
export function withLearnedLessons(rows: Map<string, LessonRow>, cards: Iterable<Card>, tracks: Path[], item: (id: string) => Item | undefined): Map<string, LessonRow> {
  const learned = new Set<string>();
  for (const c of cards) if (!c.orphaned && c.stage >= 1) learned.add(c.id);
  if (!learned.size) return rows;
  const itemLearned = (id: string) => {
    const it = item(id);
    return !!it && facetsFor(it).every((f) => learned.has(cardId(id, f)));
  };
  const out = new Map(rows);
  const add = (id: string) => out.set(id, { lessonId: id, completedAt: 0, accuracy: 0, perfect: false, updatedAt: 0 });
  for (const t of tracks) {
    const byId = new Map(t.lessons.map((l) => [l.id, l]));
    for (const s of t.skills) {
      const lessons = s.lessonIds.map((id) => byId.get(id)).filter((l) => !!l);
      const teaching = lessons.filter((l) => l.newItemIds.length > 0);
      for (const l of teaching) if (!rows.has(l.id) && l.newItemIds.every(itemLearned)) add(l.id);
      if (!teaching.length || !teaching.every((l) => out.has(l.id) && !rows.has(l.id))) continue;
      for (const l of lessons) if (!l.newItemIds.length && !rows.has(l.id)) add(l.id);
    }
  }
  return out;
}
