import { describe, expect, it } from 'vitest';
import type { Lesson, Skill } from '../content/types';
import type { Card, Item, LessonRow, Stage } from './model';
import { lessonGrade, withLearnedLessons } from './lessonDone';
import { ladder } from './srs';

const lesson = (id: string, newItemIds: string[], itemIds = newItemIds): Lesson => ({ id, kind: 'vocab', title: id, skillId: 's', newItemIds, itemIds });
const track = {
  lessons: [lesson('L1', ['a', 'b']), lesson('L2', ['c']), lesson('P', [], ['a', 'b', 'c'])],
  skills: [{ id: 's', title: 's', kind: 'vocab', unitId: 'u', lessonIds: ['L1', 'L2', 'P'], itemIds: ['a', 'b', 'c'] } as Skill],
};
const item = (id: string) => ({ kind: 'word', id, data: { kanaOnly: id === 'c', affix: '' } }) as unknown as Item;
const cards = (ids: string[], stage: Stage = 1): Card[] => ids.flatMap((id) => (id === 'c' ? ['meaning'] as const : ['meaning', 'reading'] as const).map((f) => ladder.introduce(id, f, 1, stage)));
const row = (lessonId: string): [string, LessonRow] => [lessonId, { lessonId, completedAt: 5, accuracy: 1, perfect: true, updatedAt: 5 }];
const done = (rows: [string, LessonRow][], cs: Card[]) => [...withLearnedLessons(new Map(rows), cs, [track], item).keys()].sort();

describe('withLearnedLessons', () => {
  it('counts a lesson whose items are all learned, and the practice of a fully learned group', () => {
    expect(done([], cards(['a', 'b']))).toEqual(['L1']);
    expect(done([], cards(['a', 'b', 'c']))).toEqual(['L1', 'L2', 'P']);
  });
  it('leaves a lesson open when an item is new, only added (stage 0) or missing a card', () => {
    expect(done([], cards(['a']))).toEqual([]);
    expect(done([], cards(['a', 'b'], 0))).toEqual([]);
    expect(done([], cards(['a', 'b']).slice(1))).toEqual([]);
    expect(done([], cards(['a', 'b']).map((c) => ({ ...c, orphaned: true })))).toEqual([]);
  });
  it('keeps the practice to do once a lesson of the group was finished on this path', () => {
    expect(done([row('L1'), row('L2')], cards(['a', 'b', 'c']))).toEqual(['L1', 'L2']);
    expect(done([row('L2')], cards(['a', 'b', 'c']))).toEqual(['L1', 'L2']);
  });
  it('replaying a lesson you already knew does not reopen its practice', () => {
    const [id, r] = row('L1');
    expect(done([[id, { ...r, known: true }]], cards(['a', 'b', 'c']))).toEqual(['L1', 'L2', 'P']);
  });
  it('keeps saved rows as they are, old path rows included, without changing the input', () => {
    const rows = new Map([row('old'), row('L1')]);
    const out = withLearnedLessons(rows, cards(['a', 'b', 'c']), [track], item);
    expect(out.get('L1')).toBe(rows.get('L1'));
    expect(out.has('old')).toBe(true);
    expect(rows.size).toBe(2);
  });
});

it('grades a lesson by its best score, and one without a score as full', () => {
  const grade = (accuracy: number, completedAt = 5) => lessonGrade({ lessonId: 'x', completedAt, accuracy, perfect: false, updatedAt: 5 });
  expect([grade(1), grade(0.99), grade(0.6), grade(0.59), grade(0, 0)]).toEqual(['full', 'part', 'part', 'low', 'full']);
});
