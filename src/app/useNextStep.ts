import { useMemo } from 'react';
import { useContent } from '../content/load';
import { useDoneLessons, useToday } from '../data/queries';
import { nextLesson } from '../features/path/unlock';
import { useStudyNow } from '../ui/useStudyNow';

export interface NextStep { label: string; to: string; kind: 'review' | 'lesson' }

/** What to do next: reviews that are due, else the next lesson on the path, else nothing. No lesson while reviews over
 *  the daily limit wait: new items would only make the pile grow. */
export function useNextStep(): NextStep | null {
  const now = useStudyNow();
  const today = useToday(now);
  const content = useContent();
  const lessons = useDoneLessons();
  const lesson = useMemo(() => (content && lessons ? nextLesson(content, lessons) : null), [content, lessons]);
  const due = today?.due ?? 0;
  if (due > 0) return { label: `Review ${due} due`, to: '/review/session', kind: 'review' };
  if (lesson && !today?.waiting) return { label: `Next lesson: ${lesson.title}`, to: `/lesson/${lesson.id}`, kind: 'lesson' };
  return null;
}
