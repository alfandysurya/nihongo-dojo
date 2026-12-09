import { describe, expect, it } from 'vitest';
import { endOfLocalDay, localNow, remindersFor, type Sub } from './plan.ts';

const sub: Sub = { endpoint: 'e', user_id: 'u', tz: 'Asia/Jakarta', vocab_hour: 8, review_hour: 19, last_vocab_date: null, last_review_date: null };
// 2026-12-09 12:10 UTC = 19:10 in Jakarta
const evening = new Date('2026-12-09T12:10:00Z');
// 01:30 UTC = 08:30 in Jakarta
const morning = new Date('2026-12-09T01:30:00Z');

describe('reminder plan', () => {
  it('reads the local date and hour', () => {
    expect(localNow(evening, 'Asia/Jakarta')).toEqual({ date: '2026-12-09', hour: 19 });
  });
  it('sends the review reminder at the chosen hour when cards are due', () => {
    expect(remindersFor(sub, { dueToday: 12, vocabDoneToday: false }, evening).map((r) => r.kind)).toEqual(['review']);
    expect(remindersFor(sub, { dueToday: 1, vocabDoneToday: false }, evening)[0]!.title).toBe('1 review due');
  });
  it('stays quiet when nothing is due or it was already sent today', () => {
    expect(remindersFor(sub, { dueToday: 0, vocabDoneToday: false }, evening)).toEqual([]);
    expect(remindersFor({ ...sub, last_review_date: '2026-12-09' }, { dueToday: 5, vocabDoneToday: false }, evening)).toEqual([]);
  });
  it('sends the word of the day only until it is done', () => {
    expect(remindersFor(sub, { dueToday: 0, vocabDoneToday: false }, morning).map((r) => r.kind)).toEqual(['vocab']);
    expect(remindersFor(sub, { dueToday: 0, vocabDoneToday: true }, morning)).toEqual([]);
  });
  it('catches up if the job runs a little late, but not hours later', () => {
    expect(remindersFor(sub, { dueToday: 3, vocabDoneToday: false }, new Date('2026-12-09T14:10:00Z'))).toHaveLength(1); // 21:10
    expect(remindersFor(sub, { dueToday: 3, vocabDoneToday: false }, new Date('2026-12-09T15:10:00Z'))).toHaveLength(0); // 22:10
  });
  it('respects reminders turned off', () => {
    expect(remindersFor({ ...sub, review_hour: null }, { dueToday: 9, vocabDoneToday: false }, evening)).toEqual([]);
  });
  it('computes the end of the local day', () => {
    expect(new Date(endOfLocalDay(evening, 'Asia/Jakarta')).toISOString()).toBe('2026-12-09T17:00:00.000Z');
  });
});
