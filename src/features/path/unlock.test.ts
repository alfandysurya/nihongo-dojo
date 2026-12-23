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
  it('a lesson below 60% stays open to try again and keeps the next one locked', () => {
    const at = Date.UTC(2027, 0, 1);
    const scored = (accuracy: number, extra: Partial<LessonRow> = {}) => new Map([['lesson:n5:2001', { lessonId: 'lesson:n5:2001', completedAt: at, accuracy, perfect: false, updatedAt: at, ...extra }]]);
    const states = (m: Map<string, LessonRow>) => [...lessonStates(content.n5, m).values()].slice(0, 2);
    expect(states(scored(0.59))).toEqual(['retry', 'locked']);
    expect(nextLesson(content, scored(0.59))?.id).toBe('lesson:n5:2001');
    expect(states(scored(0.6))).toEqual(['done', 'current']);
    // Finished before the rule, or known already: never locks.
    expect(states(scored(0.3, { completedAt: 1 }))).toEqual(['done', 'current']);
    expect(states(scored(0.3, { known: true }))).toEqual(['done', 'current']);
  });
});
