import type { ContentIndex } from '../../content/load';
import type { Lesson, Track } from '../../content/types';
import { lessonPassed } from '../../domain/lessonDone';
import type { LessonRow } from '../../domain/model';

export type NodeState = 'done' | 'current' | 'retry' | 'locked';

/** The first unfinished lesson of a track is open and the ones after it are locked. A lesson finished below the pass mark
 *  is still unfinished ('retry'): it stays open and keeps the next one locked. Finished lessons can be anywhere: the
 *  book order spread out what was learned on the old path. */
export function lessonStates(track: Track, done: Map<string, LessonRow>): Map<string, NodeState> {
  const out = new Map<string, NodeState>();
  let open = false;
  for (const l of track.lessons) {
    if (lessonPassed(done.get(l.id))) out.set(l.id, 'done');
    else {
      out.set(l.id, done.has(l.id) ? 'retry' : open ? 'locked' : 'current');
      open = true;
    }
  }
  return out;
}

export function trackComplete(track: Track, done: Map<string, LessonRow>): boolean {
  return track.lessons.length > 0 && track.lessons.every((l) => lessonPassed(done.get(l.id)));
}

/** The next lesson to continue: in the track of the most recently completed lesson, else the first open one (kana, N5, N4, grammar). */
export function nextLesson(c: ContentIndex, done: Map<string, LessonRow>): Lesson | null {
  const tracks: Track[] = [c.kana, c.n5, c.n4, c.grammar];
  const firstOpen = (t: Track) => t.lessons.find((l) => !lessonPassed(done.get(l.id))) ?? null;
  // By id prefix, so a lesson finished on the old path still says which level you were studying.
  let latest: { at: number; track: Track } | null = null;
  for (const [id, row] of done) {
    const track = tracks.find((t) => id.startsWith(`lesson:${t.id}:`));
    if (track && row.completedAt > (latest?.at ?? 0)) latest = { at: row.completedAt, track };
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
