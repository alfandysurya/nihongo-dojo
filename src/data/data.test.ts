import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Item } from '../domain/model';

const word = (n: number) => ({
  id: `word:${n}`, level: 'n5' as const, written: '水', reading: 'みず', forms: ['水'], readings: ['みず'], meaning: 'water', meanings: ['water'],
  kanaOnly: false, affix: '' as const, kanjiIds: [], furigana: [], theme: '',
});
const kanji = { id: 'kanji:水', char: '水', level: 'n5' as const, meanings: ['water'], primaryMeaning: 'water', on: [], kun: [], quizReadings: ['みず'], strokes: 4, freq: null, wordIds: [] };
const track = (id: 'kana' | 'n5' | 'n4' | 'grammar', lessons: unknown[] = [], extra: object = {}) => ({ id, contentVersion: '1', units: [], skills: [], lessons, ...extra });
const lessonA = { id: 'lesson:n5:0001', kind: 'vocab', title: 'A', skillId: 's', newItemIds: ['word:1', 'kanji:水'], itemIds: [] };
const pattern = { id: 'grammar:n5:wa-desu', level: 'n5' as const, meaning: 'X is Y', parts: [], tip: 'Tip.', s: [] };
const lessonG = { id: 'lesson:grammar:01-1', kind: 'grammar', title: 'G', skillId: 'g', newItemIds: [pattern.id], itemIds: [pattern.id] };
const content = {
  kana: track('kana', [], { kana: [] }),
  n5: track('n5', [lessonA], { kanji: [kanji], words: [word(1), word(2)] }),
  n4: track('n4', [], { kanji: [], words: [] }),
  grammar: track('grammar', [lessonG], { patterns: [pattern] }),
};

vi.mock('../content/load', () => ({
  loadAll: async () => content,
  buildIndex: (c: any) => ({
    ...c,
    wordById: new Map(c.n5.words.map((w: any) => [w.id, w])),
    item(id: string): Item | undefined {
      if (id === 'kanji:水') return { kind: 'kanji', id, data: kanji };
      if (id === pattern.id) return { kind: 'grammar', id, data: pattern };
      const w = c.n5.words.find((x: any) => x.id === id);
      return w ? { kind: 'word', id, data: w } : undefined;
    },
  }),
  useContent: () => null,
}));

import { db, SYNCED_TABLES } from './db';
import { completeLesson, getDeviceId, recordReview, saveBankItem, saveSettings, deleteBankItem, ensureCards, pauseUnlearnedVocabOfDay, getOrPickVocabOfDay, actOnVocabOfDay, rateCard, backfillWriteCards, reconcileContent, saveExamPart } from './repo';
import { studyDate } from '../domain/time';
import { dueToday } from './queries';
import { exportBackup, readBackup, resetProgress } from './backup';
import { xpByDate } from './derive';
import { previewCsv, importCsvRows, exportBankCsv } from './bankio';

async function wipe() {
  for (const t of db.tables) await t.clear();
}
const NOW = new Date(2026, 11, 8, 12, 0, 0).getTime();
const result = { accuracy: 0.8, perfect: false, combos: 1, answers: [{ cardId: 'word:1#meaning', correct: true, given: 'water', expected: 'water', ms: 900 }] };

beforeEach(wipe);

describe('lessons you already knew', () => {
  it('marks the saved lesson as known only when every item was learned before it, and keeps that on a replay', async () => {
    await completeLesson(lessonA as never, result, NOW);
    expect((await db.lessons.get('lesson:n5:0001'))?.known).toBeUndefined();
    await completeLesson(lessonA as never, result, NOW + 1000);
    expect((await db.lessons.get('lesson:n5:0001'))?.known).toBeUndefined();
    await db.lessons.clear(); // same cards, but the lesson has a new id and so no saved row
    await completeLesson(lessonA as never, result, NOW + 2000);
    expect((await db.lessons.get('lesson:n5:0001'))?.known).toBe(true);
    await completeLesson(lessonA as never, result, NOW + 3000);
    expect((await db.lessons.get('lesson:n5:0001'))?.known).toBe(true);
  });
});

describe('write cards', () => {
  const ans = (cardId: string) => ({ cardId, correct: true, given: '', expected: '', ms: 1 });
  it('a lesson that asked the write question creates the write card at stage 1, otherwise none', async () => {
    await completeLesson(lessonA as never, { ...result, answers: [...result.answers, ans('kanji:水#write')] }, NOW);
    expect((await db.cards.get('kanji:水#write'))?.stage).toBe(1);
    expect(await db.cards.get('word:1#write')).toBeUndefined();
    expect(await db.cards.get('kanji:水#meaning')).toBeDefined();
    await wipe();
    await completeLesson(lessonA as never, result, NOW);
    expect(await db.cards.get('kanji:水#write')).toBeUndefined();
  });

  it('review answers and ratings: the write rating touches only the write card, the quiz rating never touches it', async () => {
    await completeLesson(lessonA as never, { ...result, answers: [...result.answers, ans('kanji:水#write')] }, NOW);
    const w = (await db.cards.get('kanji:水#write'))!;
    await recordReview(w, { cardId: w.id, correct: true, given: '', expected: '', ms: 1 }, NOW);
    expect((await db.cards.get(w.id))?.stage).toBe(2);
    await rateCard('kanji:水', 5, NOW, 'write');
    expect((await db.cards.get(w.id))?.stage).toBe(4);
    expect((await db.cards.get('kanji:水#meaning'))?.stage).toBe(1);
    await rateCard('kanji:水', 1, NOW); // quiz scope
    expect((await db.cards.get(w.id))?.stage).toBe(4);
    expect((await db.cards.get('kanji:水#meaning'))?.stage).toBe(1);
  });

  it('backfill creates missing write cards once, never duplicates or overwrites', async () => {
    await completeLesson(lessonA as never, result, NOW);
    expect(await backfillWriteCards((id) => id.startsWith('kanji:'), NOW)).toBe(1);
    const c = (await db.cards.get('kanji:水#write'))!;
    expect(c).toMatchObject({ stage: 0, lastSeenAt: null });
    expect(await backfillWriteCards((id) => id.startsWith('kanji:'), NOW + 5000)).toBe(0);
    expect(await db.cards.get('kanji:水#write')).toEqual(c);
  });
});

describe('grammar cards', () => {
  const ids = () => new Set(['word:1', 'word:2', 'kanji:水', pattern.id]);
  it('a grammar lesson adds one card and leaves every other card and lesson as it was', async () => {
    await completeLesson(lessonA as never, result, NOW);
    await db.cards.put({ ...(await db.cards.get('word:1#meaning'))!, stage: 3 });
    const before = { cards: await db.cards.toArray(), lessons: await db.lessons.toArray() };
    await completeLesson(lessonG as never, { ...result, answers: [{ cardId: `${pattern.id}#meaning`, correct: true, given: '', expected: '', ms: 1 }] }, NOW + 1000);
    expect(await db.cards.get(`${pattern.id}#meaning`)).toMatchObject({ stage: 1, facet: 'meaning', orphaned: false });
    expect((await db.cards.toArray()).filter((c) => c.itemId !== pattern.id)).toEqual(before.cards);
    expect((await db.lessons.toArray()).filter((l) => l.lessonId !== lessonG.id)).toEqual(before.lessons);
  });

  it('a content update keeps grammar cards, and one an older app version set aside comes back at its stage', async () => {
    await completeLesson(lessonG as never, { ...result, answers: [] }, NOW);
    const card = await db.cards.get(`${pattern.id}#meaning`);
    await reconcileContent(ids(), NOW + 1000);
    expect(await db.cards.get(card!.id)).toEqual(card);
    await reconcileContent(new Set(['word:1']), NOW + 2000); // an app version without grammar
    await reconcileContent(ids(), NOW + 3000);
    expect(await db.cards.get(card!.id)).toMatchObject({ stage: 1, orphaned: false });
  });
});

describe('repo', () => {
  it('writes rows and outbox entries, activity per device', async () => {
    const dev = await getDeviceId();
    const r = await completeLesson(lessonA as never, result, NOW);
    expect(r.xp).toBeGreaterThan(0);
    expect(await db.cards.count()).toBe(4); // word meaning+reading, kanji meaning+reading
    const keys = (await db.outbox.toArray()).map((o) => `${o.table}/${o.key}`);
    expect(keys).toContain('lessons/lesson:n5:0001');
    expect(keys).toContain('cards/word:1#meaning');
    expect(keys.some((k) => k.startsWith('activity/') && k.endsWith(`:${dev}`))).toBe(true);
    expect(keys.some((k) => k.startsWith('answers/'))).toBe(true);
    const lesson = await db.lessons.get('lesson:n5:0001');
    expect(lesson?.updatedAt).toBeGreaterThan(0);
  });

  it('never lowers a stage and keeps earliest completedAt / best accuracy', async () => {
    await completeLesson(lessonA as never, result, NOW);
    const card = (await db.cards.get('word:1#meaning'))!;
    await db.cards.put({ ...card, stage: 3 });
    await completeLesson(lessonA as never, { ...result, accuracy: 0.5, perfect: true }, NOW + 86_400_000);
    expect((await db.cards.get('word:1#meaning'))!.stage).toBe(3);
    const l = (await db.lessons.get('lesson:n5:0001'))!;
    expect(l.completedAt).toBe(NOW);
    expect(l.accuracy).toBe(0.8);
    expect(l.perfect).toBe(true);
  });

  it('a failed lesson can be passed later; one that was already done is marked known', async () => {
    await completeLesson(lessonA as never, { ...result, accuracy: 0.4 }, NOW);
    expect(await db.lessons.get('lesson:n5:0001')).toMatchObject({ accuracy: 0.4 });
    expect((await db.lessons.get('lesson:n5:0001'))!.known).toBeUndefined();
    await completeLesson(lessonA as never, { ...result, accuracy: 0.7 }, NOW + 1000);
    expect((await db.lessons.get('lesson:n5:0001'))!.accuracy).toBe(0.7);
    await completeLesson({ ...lessonA, id: 'practice', newItemIds: [] } as never, { ...result, accuracy: 0.4, alreadyDone: true }, NOW);
    expect((await db.lessons.get('practice'))!.known).toBe(true);
  });

  it('updatedAt is at least lastServerMs + 1', async () => {
    await getDeviceId();
    const l = (await db.local.get('local'))!;
    await db.local.put({ ...l, lastServerMs: Date.now() + 10_000_000 });
    await saveSettings({ goal: 30 });
    expect((await db.settings.get('settings'))!.updatedAt).toBeGreaterThan(Date.now() + 9_999_000);
  });

  it('recordReview logs answer and review counts; ensureCards stage 0', async () => {
    await ensureCards(['word:2'], 0, NOW);
    const c = (await db.cards.get('word:2#meaning'))!;
    expect(c.stage).toBe(0);
    await recordReview(c, { cardId: c.id, correct: true, given: 'water', expected: 'water', ms: 5 }, NOW);
    const act = (await db.activity.toArray())[0];
    expect(act.reviews).toBe(1);
    expect(act.reviewsCorrect).toBe(1);
    expect(await db.answers.count()).toBe(1);
  });

  it('the daily review limit follows the setting and counts reviews done today on every device', async () => {
    await ensureCards(['word:1', 'word:2', 'kanji:水'], 1, NOW);
    const next = NOW + 86_400_000;
    expect(await dueToday(next, true)).toMatchObject({ waiting: 0, today: { length: 6 } });
    await saveSettings({ reviewsPerDay: 4 });
    expect(await dueToday(next, true)).toMatchObject({ waiting: 2, today: { length: 4 } });
    const c = (await dueToday(next, true)).today[0]!;
    await recordReview(c, { cardId: c.id, correct: true, given: '', expected: '', ms: 1 }, next);
    const row = (await db.activity.toArray()).find((a) => a.reviews === 1)!;
    await db.activity.put({ ...row, id: `${row.date}:other`, deviceId: 'other' });
    expect(await dueToday(next, true)).toMatchObject({ waiting: 3, today: { length: 2 } });
  });

  describe('words of the day you only saw', () => {
    const next = NOW + 86_400_000;
    const skip = (wordId: string) => db.vocabOfDay.put({ date: studyDate(NOW), wordId, action: '', actedAt: null, updatedAt: 0 });
    const answer = (src?: 'review' | 'lesson', correct = false) => ({ id: `a-${src}`, cardId: 'word:2#meaning', at: NOW, correct, given: '', expected: '', ms: 1, src, updatedAt: 0 });

    it('are not put into reviews', async () => {
      await skip('word:2');
      await getOrPickVocabOfDay(next);
      expect(await db.cards.count()).toBe(0);
    });

    it('leave reviews when they were put there unlearned, also after a miss, and their lesson starts them again', async () => {
      await skip('word:1');
      await ensureCards(['word:1'], 1, NOW);
      const card = (await db.cards.get('word:1#meaning'))!;
      await recordReview(card, { cardId: card.id, correct: false, given: '', expected: 'water', ms: 5 }, next);
      expect(await pauseUnlearnedVocabOfDay(next)).toBe(2);
      expect(await db.cards.where('dueAt').belowOrEqual(next + 365 * 86_400_000).count()).toBe(0);
      expect(await pauseUnlearnedVocabOfDay(next)).toBe(0); // safe to run again
      await completeLesson(lessonA as never, result, next);
      const c = (await db.cards.get('word:1#meaning'))!;
      expect(c.stage).toBe(1);
      expect(c.dueAt).toBeLessThanOrEqual(next + 86_400_000);
      expect(await pauseUnlearnedVocabOfDay(next + 86_400_000)).toBe(0); // learned now: stays
    });

    it('stay when you know them: a right review, an answer outside reviews, a finished lesson, or Got it', async () => {
      await skip('word:2');
      await ensureCards(['word:2'], 1, NOW);
      const card = (await db.cards.get('word:2#meaning'))!;
      await db.cards.put({ ...card, correct: 1 });
      expect(await pauseUnlearnedVocabOfDay(next)).toBe(0);
      await db.cards.put(card);
      for (const src of ['lesson', undefined] as const) {
        await db.answers.put(answer(src));
        expect(await pauseUnlearnedVocabOfDay(next)).toBe(0);
        await db.answers.clear();
      }
      await db.vocabOfDay.put({ date: studyDate(NOW - 20 * 86_400_000), wordId: 'word:2', action: 'known', actedAt: 1, updatedAt: 0 });
      expect(await pauseUnlearnedVocabOfDay(next)).toBe(0);
      await db.vocabOfDay.clear();
      await skip('word:1');
      await completeLesson(lessonA as never, { ...result, answers: [] }, NOW);
      expect(await pauseUnlearnedVocabOfDay(next)).toBe(0);
    });
  });

  it('"Got it" on the word of the day brings it back tomorrow', async () => {
    await db.vocabOfDay.put({ date: studyDate(NOW), wordId: 'word:2', action: '', actedAt: null, updatedAt: 0 });
    await actOnVocabOfDay('known', NOW);
    const c = (await db.cards.get('word:2#meaning'))!;
    expect(c.stage).toBe(1);
    expect(c.dueAt).toBeLessThanOrEqual(NOW + 2 * 86_400_000);
  });

  it('bank soft delete', async () => {
    const id = await saveBankItem({ type: 'word', written: '猫', reading: 'ねこ', meanings: ['cat'], note: '', example: '', tags: ['Anime'], source: 'manual', datasetRef: null });
    expect((await db.bank.get(id))!.tags).toEqual(['anime']);
    await deleteBankItem(id);
    expect((await db.bank.get(id))!.deletedAt).not.toBeNull();
  });
});

describe('per-day sums across devices', () => {
  it('sums two devices rows once', () => {
    const base = { tz: 'UTC', lessonXp: 0, reviewsCorrect: 0, reviews: 0, answered: 0, correct: 0, newItems: 0, updatedAt: 1 };
    const rows = [
      { ...base, id: '2026-12-08:a', date: '2026-12-08', deviceId: 'a', lessonXp: 10, reviewsCorrect: 15 },
      { ...base, id: '2026-12-08:b', date: '2026-12-08', deviceId: 'b', lessonXp: 12, reviewsCorrect: 15 },
    ];
    const m = xpByDate(rows, []);
    expect(m.get('2026-12-08')).toBe(22 + 20); // reviews capped at 20 across devices
  });
});

describe('backup', () => {
  it('export -> reset -> import gives identical tables', async () => {
    await completeLesson(lessonA as never, result, NOW);
    await saveSettings({ goal: 30 });
    const before: Record<string, unknown[]> = {};
    for (const t of SYNCED_TABLES) before[t] = await db.syncedTable(t).toArray();
    const blob = await exportBackup();
    const file = new File([await blob.text()], 'b.json');
    await wipe();
    const { summary, apply } = await readBackup(file);
    expect(summary.cards).toBe(4);
    await apply();
    for (const t of SYNCED_TABLES) {
      const strip = (rows: unknown[]) => rows.map((r) => ({ ...(r as object), updatedAt: 0 })).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
      expect(strip(await db.syncedTable(t).toArray())).toEqual(strip(before[t]));
    }
    expect(await db.outbox.count()).toBeGreaterThan(0);
  });

  it('bad backup changes nothing', async () => {
    await saveSettings({ goal: 30 });
    await expect(readBackup(new File(['{"app":"nope"}'], 'x.json'))).rejects.toThrow();
    await expect(readBackup(new File(['not json'], 'x.json'))).rejects.toThrow();
    expect((await db.settings.get('settings'))!.goal).toBe(30);
  });

  it('reset empties progress but keeps settings', async () => {
    await completeLesson(lessonA as never, result, NOW);
    await saveSettings({ goal: 30 });
    await resetProgress();
    expect(await db.cards.count()).toBe(0);
    expect((await db.settings.get('settings'))!.goal).toBe(30);
  });
});

describe('bank csv', () => {
  it('previews, imports and exports with BOM', async () => {
    await saveBankItem({ type: 'word', written: '猫', reading: 'ねこ', meanings: ['cat'], note: '', example: '', tags: [], source: 'manual', datasetRef: null });
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => [] })));
    const rows = await previewCsv('type,written,reading,meaning,tags\nword,猫,ねこ,cat,a\nword,犬,いぬ,dog;hound,x|Y\nword,鳥,,bird,\n');
    expect(rows.map((r) => r.status)).toEqual(['duplicate', 'new', 'needs-reading']);
    expect(rows[1].meanings).toEqual(['dog', 'hound']);
    expect(rows[1].tags).toEqual(['x', 'y']);
    expect(await importCsvRows(rows)).toBe(1);
    const blob = await exportBankCsv();
    const bytes = new Uint8Array(await new Promise<ArrayBuffer>((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result as ArrayBuffer); fr.readAsArrayBuffer(blob); }));
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const text = await blob.text();
    expect(text).toContain('stage_meaning');
    expect(text).toContain('犬');
  });
});

describe('practice exam part', () => {
  it('keeps the best score, gives lesson XP and leaves cards and the answer log alone', async () => {
    await wipe();
    await ensureCards(['word:1'], 1, Date.now());
    const before = await db.cards.toArray();
    await saveExamPart('exam:n5:1:vocab', 14, 21, 20, Date.now());
    await saveExamPart('exam:n5:1:vocab', 10, 21, 21, Date.now());
    expect((await db.lessons.get('exam:n5:1:vocab'))!.accuracy).toBeCloseTo(14 / 21);
    expect(await db.cards.toArray()).toEqual(before);
    expect(await db.answers.count()).toBe(0);
    const [day] = await db.activity.toArray();
    expect(day).toMatchObject({ lessonXp: 20, answered: 41, correct: 24 });
    expect(await db.outbox.get(['lessons', 'exam:n5:1:vocab'])).toBeTruthy();
  });

  it('does not count a perfect part as a perfect lesson', async () => {
    await wipe();
    const row = (lessonId: string) => ({ lessonId, completedAt: 1, accuracy: 1, perfect: true, updatedAt: 1 });
    await db.lessons.bulkPut(Array.from({ length: 9 }, (_, i) => row(`lesson:n5:${i}`)));
    const r = await saveExamPart('exam:n5:1:vocab', 21, 21, 21, Date.now());
    expect(r.newAchievements).not.toContain('perfect-10');
  });
});
