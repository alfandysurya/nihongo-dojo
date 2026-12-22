import type { ContentIndex } from '../../content/load';
import type { Lesson, Track } from '../../content/types';
import type { LessonRow } from '../../domain/model';

export type NodeState = 'done' | 'current' | 'locked';

/** A lesson unlocks when the previous lesson in its track is complete; the first of each track is always open. */
export function lessonStates(track: Track, done: Map<string, LessonRow>): Map<string, NodeState> {
  const out = new Map<string, NodeState>();
  track.lessons.forEach((l, i) => {
    if (done.has(l.id)) out.set(l.id, 'done');
    else if (i === 0 || done.has(track.lessons[i - 1].id)) out.set(l.id, 'current');
    else out.set(l.id, 'locked');
  });
  return out;
}

export function trackComplete(track: Track, done: Map<string, LessonRow>): boolean {
  return track.lessons.length > 0 && track.lessons.every((l) => done.has(l.id));
}

/** The next lesson to continue: in the track of the most recently completed lesson, else the first open one (kana, N5, N4, grammar). */
export function nextLesson(c: ContentIndex, done: Map<string, LessonRow>): Lesson | null {
  const tracks: Track[] = [c.kana, c.n5, c.n4, c.grammar];
  const firstOpen = (t: Track) => t.lessons.find((l) => !done.has(l.id) && lessonStates(t, done).get(l.id) === 'current') ?? null;
  let latest: { at: number; track: Track } | null = null;
  for (const t of tracks) {
    for (const l of t.lessons) {
      const row = done.get(l.id);
      if (row && (!latest || row.completedAt > latest.at)) latest = { at: row.completedAt, track: t };
    }
  }
  if (latest) {
    const l = firstOpen(latest.track);
    if (l) return l;
  }
  for (const t of tracks) {
    const l = firstOpen(t);
    if (l) return l;
  }
  return null;
}
