import { describe, expect, it } from 'vitest';
import type { ContentIndex } from '../../content/load';
import type { Track } from '../../content/types';
import type { LessonRow } from '../../domain/model';
import { lessonStates, nextLesson } from './unlock';

const track = (id: Track['id'], n: number) => ({ id, lessons: Array.from({ length: n }, (_, i) => ({ id: `lesson:${id}:200${i + 1}` })) }) as unknown as Track;
const content = { kana: track('kana', 2), n5: track('n5', 4), n4: track('n4', 2), grammar: track('grammar', 2) } as unknown as ContentIndex;
const rows = (r: Record<string, number>) => new Map(Object.entries(r).map(([lessonId, completedAt]) => [lessonId, { lessonId, completedAt } as LessonRow]));

describe('path with finished lessons scattered over it', () => {
  it('opens only the first unfinished lesson', () => {
    expect([...lessonStates(content.n5, rows({ 'lesson:n5:2001': 0, 'lesson:n5:2003': 0 })).values()]).toEqual(['done', 'current', 'done', 'locked']);
  });
  it('stays on the level of the last finished lesson, also when it was on the old path', () => {
    expect(nextLesson(content, rows({ 'lesson:kana:2001': 1, 'lesson:n5:0042': 9, 'lesson:n5:2001': 0 }))?.id).toBe('lesson:n5:2002');
    expect(nextLesson(content, rows({ 'lesson:n5:0042': 9, 'test:n5': 10, 'lesson:n4:0003': 12 }))?.id).toBe('lesson:n4:2001');
    expect(nextLesson(content, new Map())?.id).toBe('lesson:kana:2001');
  });
});
