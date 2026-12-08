import { describe, expect, it } from 'vitest';
import type { AchievementRow, BankRow, Card, FreezeRow, LessonRow, OverrideRow, SettingsRow, VocabOfDayRow } from './model';
import { DEFAULT_SETTINGS } from './model';
import { merge, rowKey } from './merge';
import { ladder } from './srs';

const card = (over: Partial<Card>): Card => ({ ...ladder.introduce('k', 'meaning', 0), ...over });

describe('merge', () => {
  it('no local row: take remote', () => { expect(merge('cards', undefined, card({}))).toEqual(card({})) });
  it('cards: later lastSeenAt wins, tie by updatedAt, null counts as oldest', () => {
    const l = card({ lastSeenAt: 10, stage: 3, updatedAt: 1 });
    const r = card({ lastSeenAt: 20, stage: 2, updatedAt: 1 });
    expect(merge('cards', l, r).stage).toBe(2);
    expect(merge('cards', r, l).stage).toBe(2);
    expect(merge('cards', card({ lastSeenAt: 5, stage: 4, updatedAt: 9 }), card({ lastSeenAt: 5, stage: 1, updatedAt: 3 })).stage).toBe(4);
    expect(merge('cards', card({ lastSeenAt: null, stage: 4 }), card({ lastSeenAt: 1, stage: 1 })).stage).toBe(1);
  });
  it('answers/activity: remote', () => {
    expect(merge('answers', { id: 'a', v: 1 }, { id: 'a', v: 2 })).toEqual({ id: 'a', v: 2 });
    expect(merge('activity', { id: 'a', v: 1 }, { id: 'a', v: 2 })).toEqual({ id: 'a', v: 2 });
  });
  it('lessons: earliest completedAt, best accuracy, perfect either', () => {
    const l: LessonRow = { lessonId: 'x', completedAt: 100, accuracy: 0.7, perfect: false, updatedAt: 100 };
    const r: LessonRow = { lessonId: 'x', completedAt: 50, accuracy: 0.6, perfect: true, updatedAt: 200 };
    expect(merge('lessons', l, r)).toEqual({ lessonId: 'x', completedAt: 50, accuracy: 0.7, perfect: true, updatedAt: 200 });
  });
  it('achievements: earliest earnedAt wins', () => {
    const l: AchievementRow = { id: 'streak-7', earnedAt: 100, updatedAt: 100 };
    const r: AchievementRow = { id: 'streak-7', earnedAt: 50, updatedAt: 50 };
    expect(merge('achievements', l, r)).toBe(r);
    expect(merge('achievements', r, l)).toBe(r);
  });
  it('freezes: first write wins', () => {
    const l: FreezeRow = { week: '2026-W50', date: '2026-12-07', updatedAt: 100 };
    const r: FreezeRow = { week: '2026-W50', date: '2026-12-06', updatedAt: 90 };
    expect(merge('freezes', l, r)).toBe(r);
    expect(merge('freezes', r, l)).toBe(r);
  });
  it('vocabOfDay: first write wins but an action beats none', () => {
    const none: VocabOfDayRow = { date: 'd', wordId: 'w', action: '', actedAt: null, updatedAt: 10 };
    const added: VocabOfDayRow = { date: 'd', wordId: 'w', action: 'added', actedAt: 50, updatedAt: 50 };
    const known: VocabOfDayRow = { date: 'd', wordId: 'w', action: 'known', actedAt: 60, updatedAt: 60 };
    expect(merge('vocabOfDay', none, added)).toBe(added);
    expect(merge('vocabOfDay', added, none)).toBe(added);
    expect(merge('vocabOfDay', added, known)).toBe(added);
    expect(merge('vocabOfDay', known, added)).toBe(added);
    expect(merge('vocabOfDay', { ...none, updatedAt: 5 }, none).updatedAt).toBe(5);
  });
  it('bank, overrides, settings: later updatedAt', () => {
    const b1 = { id: 'bank:1', updatedAt: 5, deletedAt: null } as BankRow;
    const b2 = { ...b1, updatedAt: 9, deletedAt: 9 } as BankRow;
    expect(merge('bank', b1, b2)).toBe(b2);
    expect(merge('bank', b2, b1)).toBe(b2);
    const o1: OverrideRow = { itemId: 'i', updatedAt: 3, deletedAt: null };
    const o2: OverrideRow = { itemId: 'i', updatedAt: 2, deletedAt: null };
    expect(merge('overrides', o1, o2)).toBe(o1);
    const s1: SettingsRow = { ...DEFAULT_SETTINGS, updatedAt: 1 };
    const s2: SettingsRow = { ...DEFAULT_SETTINGS, goal: 50, updatedAt: 2 };
    expect(merge('settings', s1, s2).goal).toBe(50);
  });
  it('rowKey', () => {
    expect(rowKey('cards', { id: 'a#b' })).toBe('a#b');
    expect(rowKey('lessons', { lessonId: 'l' })).toBe('l');
    expect(rowKey('freezes', { week: 'w' })).toBe('w');
    expect(rowKey('vocabOfDay', { date: 'd' })).toBe('d');
    expect(rowKey('overrides', { itemId: 'i' })).toBe('i');
    for (const t of ['activity', 'answers', 'bank', 'achievements', 'settings'] as const) expect(rowKey(t, { id: 'x' })).toBe('x');
  });
});
