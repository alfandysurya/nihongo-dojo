// The ONLY place learner data is written. Every write sets updatedAt and enqueues the row in the outbox
// inside the same Dexie transaction, so the sync engine sees every change. Screens call these functions.
import { BOOK_WORD_PREFIX, type Lesson } from '../content/types';
import { buildIndex, loadAll, type ContentIndex } from '../content/load';
import type {
  AchievementRow, ActivityRow, AnswerRow, BankRow, Card, Facet, Item, OverrideRow, SettingsRow, Stage, VocabOfDayRow,
} from '../domain/model';
import { DEFAULT_SETTINGS } from '../domain/model';
import { newlyEarned, type AchievementSummary } from '../domain/achievements';
import { applyRating, ladder, cardId, NOT_SCHEDULED } from '../domain/srs';
import { itemLearned, learnedCardIds, withLearnedLessons } from '../domain/lessonDone';
import { gainExtra, pointsOf } from '../domain/points';
import type { Exercise, ExerciseResult } from '../domain/exercise';
import { facetsFor } from '../domain/session';
import { planWriteBackfill } from '../domain/writeBackfill';
import { isoWeek, localTz, studyDate } from '../domain/time';
import { XP, lessonXp } from '../domain/xp';
import { autoFreezeDate, computeStreak } from '../domain/streak';
import { keepStoredPick, pickVocabOfDay } from '../domain/vocabOfDay';
import { bankToItem, metDates, xpByDate } from './derive';
import { db, ensureLocal, uuid, writeTx, type WriteCtx } from './db';


export interface AnswerInput { cardId: string; correct: boolean; given: string; expected: string; ms: number }

export interface LessonResult {
  accuracy: number; // first-try right / asked
  perfect: boolean;
  combos: number;
  answers: AnswerInput[]; // first-try answers, logged (cards of new items may not exist yet: logged anyway)
  isLevelTest?: boolean;
  passed?: boolean; // level test only
  alreadyDone?: boolean; // the path already showed this lesson as done, also when it has no saved row
}

/** This device's id (created on first call; also asks the browser for persistent storage on first run). */
export async function getDeviceId(): Promise<string> {
  return (await db.transaction('rw', db.local, () => ensureLocal())).deviceId;
}

let indexP: Promise<ContentIndex> | null = null;
function getIndex(): Promise<ContentIndex> {
  if (!indexP) indexP = loadAll().then(buildIndex).catch((e) => { indexP = null; throw e; });
  return indexP;
}

async function resolveItems(ids: string[]): Promise<Map<string, Item>> {
  const index = await getIndex();
  const out = new Map<string, Item>();
  const bankIds: string[] = [];
  for (const id of ids) {
    if (id.startsWith('bank:')) { bankIds.push(id); continue; }
    const it = index.item(id);
    if (it) out.set(id, it);
  }
  if (bankIds.length) {
    const rows = await db.bank.bulkGet(bankIds);
    for (const b of rows) if (b && !b.deletedAt) out.set(b.id, bankToItem(b));
  }
  return out;
}

async function activityRow(ctx: WriteCtx, now: number): Promise<ActivityRow> {
  const date = studyDate(now);
  const id = `${date}:${ctx.deviceId}`;
  return (await db.activity.get(id)) ?? {
    id, date, tz: localTz(), deviceId: ctx.deviceId, lessonXp: 0, reviewsCorrect: 0, reviews: 0, answered: 0, correct: 0, newItems: 0, updatedAt: 0,
  };
}

async function bumpActivity(ctx: WriteCtx, now: number, d: Partial<Record<'lessonXp' | 'reviewsCorrect' | 'reviews' | 'answered' | 'correct' | 'newItems', number>>): Promise<void> {
  const row = await activityRow(ctx, now);
  for (const [k, v] of Object.entries(d)) (row as unknown as Record<string, number>)[k] += v as number;
  await ctx.put('activity', row);
}

/** Logs answers. Outside reviews ('lesson' / 'practice'), a right answer also adds a few skill points to its card
 *  (gainExtra: +10, capped per day, never past the level's top). Review answers pass their own delta. */
async function logAnswers(ctx: WriteCtx, list: AnswerInput[], now: number, src: AnswerRow['src'], review?: { delta: number; shield: boolean }): Promise<void> {
  if (!list.length) return;
  for (const a of list) {
    let delta = review?.delta;
    if (!review && a.correct) {
      const card = await db.cards.get(a.cardId);
      if (card) {
        const g = gainExtra(card, now);
        if (g.delta) await ctx.put('cards', g.card);
        delta = g.delta;
      }
    }
    const row: AnswerRow = { id: uuid(), cardId: a.cardId, at: now, correct: a.correct, given: a.given, expected: a.expected, ms: a.ms, src, ...(delta !== undefined ? { delta } : {}), ...(review?.shield ? { shield: true } : {}), updatedAt: 0 };
    await ctx.put('answers', row);
  }
}

/** Create or raise cards for items at `stage`. Returns the number of items that got at least one new card. */
async function ensureCardsTx(ctx: WriteCtx, items: Item[], stage: Stage, now: number): Promise<number> {
  let introduced = 0;
  for (const item of items) {
    let created = false;
    for (const facet of facetsFor(item) as Facet[]) {
      const id = cardId(item.id, facet);
      const have = await db.cards.get(id);
      if (!have) {
        await ctx.put('cards', ladder.introduce(item.id, facet, now, stage));
        created = true;
      } else if (have.stage < stage) {
        await ctx.put('cards', ladder.raiseTo(have, stage, now));
      }
    }
    if (created) introduced++;
  }
  return introduced;
}

/** Create the write card (at `stage`, if absent) of each item that has one. Never lowers or replaces an existing card. */
async function ensureWriteCardsTx(ctx: WriteCtx, itemIds: string[], stage: Stage, now: number): Promise<void> {
  for (const itemId of itemIds) {
    const id = cardId(itemId, 'write');
    if (!(await db.cards.get(id))) await ctx.put('cards', ladder.introduce(itemId, 'write', now, stage));
  }
}

/** Creates cards (stage 1, due tomorrow) for newItemIds facets if absent (never lowers), writes lessons row
 *  (earliest completedAt, best accuracy), adds XP to today's activity row, logs answers. Returns XP earned. */
export async function completeLesson(lesson: Lesson, r: LessonResult, now: number): Promise<{ xp: number; newAchievements: string[] }> {
  const items = [...(await resolveItems(lesson.newItemIds)).values()];
  const xp = await writeTx(async (ctx) => {
    const existing = await db.lessons.get(lesson.id);
    const saveRow = !r.isLevelTest || r.passed !== false;
    const firstPass = !existing && saveRow;
    const earned = lessonXp({ perfect: r.perfect, combos: r.combos, isLevelTest: r.isLevelTest, firstPass });
    const learned = learnedCardIds(await db.cards.where('itemId').anyOf(lesson.newItemIds).toArray());
    const known = existing ? existing.known : r.alreadyDone || (items.length > 0 && items.every((i) => itemLearned(i, learned)));
    const introduced = saveRow ? await ensureCardsTx(ctx, items, 1, now) : 0;
    // The lesson's writing exercise (only built when writing is on and strokes exist) carries the item's write card id.
    if (saveRow) {
      const asked = new Set(r.answers.map((a) => a.cardId));
      await ensureWriteCardsTx(ctx, items.filter((i) => asked.has(cardId(i.id, 'write'))).map((i) => i.id), 1, now);
    }
    if (saveRow) {
      await ctx.put('lessons', {
        lessonId: lesson.id,
        completedAt: existing ? Math.min(existing.completedAt, now) : now,
        accuracy: Math.max(existing?.accuracy ?? 0, r.accuracy),
        perfect: Boolean(existing?.perfect) || r.perfect,
        ...(known ? { known } : {}),
      });
    }
    await logAnswers(ctx, r.answers, now, 'lesson');
    await bumpActivity(ctx, now, {
      lessonXp: earned, newItems: introduced, answered: r.answers.length, correct: r.answers.filter((a) => a.correct).length,
    });
    return earned;
  });
  const newAchievements = await checkAchievements(now);
  return { xp, newAchievements };
}

/** A finished practice exam part: best score kept in `lessons` (synced), lesson XP, answers counted for the day.
 *  Cards, their schedule and the answer log are never touched. */
export async function saveExamPart(key: string, right: number, total: number, answered: number, now: number): Promise<{ xp: number; newAchievements: string[] }> {
  const perfect = total > 0 && right === total;
  const xp = await writeTx(async (ctx) => {
    const existing = await db.lessons.get(key);
    await ctx.put('lessons', {
      lessonId: key,
      completedAt: existing ? Math.min(existing.completedAt, now) : now,
      accuracy: Math.max(existing?.accuracy ?? 0, total ? right / total : 0),
      perfect: Boolean(existing?.perfect) || perfect,
    });
    const earned = lessonXp({ perfect, combos: 0 });
    await bumpActivity(ctx, now, { lessonXp: earned, answered, correct: right });
    return earned;
  });
  // The score is saved by now: a failed award check must not look like a failed save.
  return { xp, newAchievements: await checkAchievements(now).catch(() => []) };
}

/** First-in-session review answer: scheduler.answer, answers log, activity (reviews, reviewsCorrect). */
export async function recordReview(card: Card, a: AnswerInput, now: number): Promise<Card> {
  return writeTx(async (ctx) => {
    const next = await ctx.put('cards', ladder.answer(card, a.correct, now));
    ratingBase.set(card.id, { card: next, at: now, ...(a.correct ? {} : { missedFrom: card.stage, missedPoints: pointsOf(card) }) });
    await logAnswers(ctx, [a], now, 'review', { delta: next.lastDelta ?? 0, shield: Boolean(next.lastShield) });
    await bumpActivity(ctx, now, {
      reviews: 1, reviewsCorrect: a.correct ? 1 : 0, answered: 1, correct: a.correct ? 1 : 0,
    });
    return next;
  });
}

/** The card as it was before the first self rating of a visit (or right after a review answer), so changing your mind
 *  (Good, then Hard) replaces the rating instead of stacking it, and a rating right after a miss knows the stage before
 *  the miss. Kept for a few minutes, in memory only. */
const ratingBase = new Map<string, { card: Card; at: number; missedFrom?: Card['stage']; missedPoints?: number }>();
const RATING_WINDOW_MS = 10 * 60_000;

/** Self rating (1..5) for an item: applies applyRating to its non-orphaned cards. Scope 'quiz' (default) rates its
 *  meaning / reading / recognize cards; 'write' rates only its write card. `facet` narrows it to the one card just asked. */
export async function rateCard(itemId: string, r: number, now: number, scope: 'quiz' | 'write' = 'quiz', facet?: Card['facet']): Promise<void> {
  await writeTx(async (ctx) => {
    const cards = await db.cards.where('itemId').equals(itemId).toArray();
    for (const c of cards) {
      if (c.orphaned || (c.facet === 'write') !== (scope === 'write')) continue;
      if (facet && c.facet !== facet) continue;
      let base = ratingBase.get(c.id);
      if (!base || now - base.at > RATING_WINDOW_MS || base.card.lastSeenAt !== c.lastSeenAt) {
        base = { card: c, at: now };
        ratingBase.set(c.id, base);
      }
      const next = applyRating(base.card, r, now, base.missedFrom, base.missedPoints);
      if (next !== c) await ctx.put('cards', { ...next, updatedAt: now });
    }
  });
}

/** Practice answer that should only be logged (retries, speed tap): answers log + activity.answered/correct. */
export async function logAnswer(a: AnswerInput, now: number): Promise<void> {
  await writeTx(async (ctx) => {
    await logAnswers(ctx, [a], now, 'practice');
    await bumpActivity(ctx, now, { answered: 1, correct: a.correct ? 1 : 0 });
  });
}

/** An answer in Practice, the writing game or weak-item practice: logged, and a right one adds a few skill points
 *  (never changes the level or the schedule). Questions without a card (match, made-up choices) are skipped. */
export function logPracticeAnswer(ex: Exercise, r: ExerciseResult, ms: number): void {
  const id = ex.cardId ?? (ex.type === 'write' ? cardId(ex.itemId, 'write') : null);
  if (!id || id.startsWith('practice:')) return;
  void logAnswer({ cardId: id, correct: r.correct, given: r.given, expected: r.expected, ms }, Date.now()).catch(() => {});
}

/** Mini-game finished: +5 XP (+5 when a new speed-tap best). Returns XP. */
export async function recordMiniGame(game: 'speed-tap' | 'duel', score: number, now: number): Promise<number> {
  return writeTx(async (ctx) => {
    const s = (await db.settings.get('settings')) ?? DEFAULT_SETTINGS;
    let xp: number = XP.miniGame;
    if (game === 'speed-tap' && score > s.speedTapBest) {
      xp += XP.speedTapBest;
      await ctx.put('settings', { ...s, speedTapBest: score });
    }
    await bumpActivity(ctx, now, { lessonXp: xp });
    return xp;
  });
}

/** Ensure cards exist for the given items' facets at least at `stage` (placement, "Got it", vocab add at 0). */
export async function ensureCards(itemIds: string[], stage: Stage, now: number): Promise<void> {
  const items = [...(await resolveItems(itemIds)).values()];
  await writeTx((ctx) => ensureCardsTx(ctx, items, stage, now));
}

/** Create write cards for these items (mini lessons that asked a writing question). */
export async function ensureWriteCards(itemIds: string[], stage: Stage, now: number): Promise<void> {
  if (!itemIds.length) return;
  await writeTx((ctx) => ensureWriteCardsTx(ctx, itemIds, stage, now));
}

/** Backfill: write cards (stage 0, spread 10 a day from today) for kana and kanji learned before writing had its own card.
 *  `canWrite` says which items can be written (single kana / kanji with stroke data). Returns how many were created. */
export async function backfillWriteCards(canWrite: (itemId: string) => boolean, now: number): Promise<number> {
  const plan = planWriteBackfill(await db.cards.toArray(), canWrite, now);
  if (!plan.length) return 0;
  return writeTx(async (ctx) => {
    let n = 0;
    for (const c of plan) {
      if (await db.cards.get(c.id)) continue; // another run or a pull got there first
      await ctx.put('cards', c);
      n++;
    }
    return n;
  });
}

export async function saveSettings(patch: Partial<SettingsRow>): Promise<void> {
  await writeTx(async (ctx) => {
    const s = (await db.settings.get('settings')) ?? DEFAULT_SETTINGS;
    await ctx.put('settings', { ...s, ...patch, id: 'settings' as const });
  });
}

function dayIndexOf(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

const RECENT_VOCAB_DAYS = 14;

/** Today's vocab of the day row, choosing and storing one on first call of the study day. A stored pick you
 *  haven't acted on is replaced on screen if it is no longer new (already in review, or shown in the last 14 days).
 *  The replacement is not written over the stored row (sync keeps the first unacted pick per day); it is saved
 *  when you tap Add or Know it, and an acted row always wins in sync. */
export async function getOrPickVocabOfDay(now: number): Promise<{ date: string; itemId: string | null; action: '' | 'added' | 'known' }> {
  const date = studyDate(now);
  const recentFrom = studyDate(now - RECENT_VOCAB_DAYS * 86_400_000);
  const recentOf = async () => new Set((await db.vocabOfDay.toArray()).filter((r) => r.date >= recentFrom && r.date < date).map((r) => r.wordId));
  const have = await db.vocabOfDay.get(date);
  if (have) {
    const hasCards = (await db.cards.where('itemId').equals(have.wordId).count()) > 0;
    if (keepStoredPick(have, hasCards, (await recentOf()).has(have.wordId))) return { date, itemId: have.wordId, action: have.action };
  }

  const index = await getIndex();
  const lessons = await db.lessons.toArray();
  const cards = await db.cards.toArray();
  const done = withLearnedLessons(new Map(lessons.map((l) => [l.lessonId, l])), cards, [index.n5, index.n4], index.item);
  const path = [...index.n5.lessons, ...index.n4.lessons];
  const firstOpen = path.find((l) => !done.has(l.id));
  const level: 'n5' | 'n4' = firstOpen ? (index.n5.lessons.includes(firstOpen) ? 'n5' : 'n4') : 'n4';
  const withCards = new Set(cards.map((c) => c.itemId));
  // Only words you haven't started and haven't seen as word of the day in the last 14 days.
  const recent = await recentOf();
  const fresh = (id: string) => !withCards.has(id) && !recent.has(id) && id !== have?.wordId;
  const unlearnedAtLevel = index[level].words.map((w) => w.id).filter((id) => !id.startsWith(BOOK_WORD_PREFIX) && fresh(id));
  const unlearnedBank = (await db.bank.toArray()).filter((b) => !b.deletedAt).map((b) => b.id).filter(fresh);

  const itemId = pickVocabOfDay({ date, dayIndex: dayIndexOf(date), unlearnedAtLevel, unlearnedBank });
  if (!itemId) return have ? { date, itemId: have.wordId, action: have.action } : { date, itemId: null, action: '' };
  if (have) return { date, itemId, action: '' };
  return writeTx(async (ctx) => {
    const again = await db.vocabOfDay.get(date);
    if (again) return { date, itemId: again.wordId, action: again.action };
    const row: VocabOfDayRow = { date, wordId: itemId, action: '', actedAt: null, updatedAt: 0 };
    await ctx.put('vocabOfDay', row);
    return { date, itemId, action: '' as const };
  });
}

/** Repair: until 2026-12-30 a word of the day you only saw (no Add, no Got it) was put into reviews without being taught.
 *  Takes the ones you never learned out again: their cards go back to New with no date, so finishing the word's lesson
 *  starts them as usual. A word stays in reviews when anything says you know it: a right review answer, an answer
 *  outside reviews, a finished lesson that teaches it, or Add / Got it on another day. My bank words stay too (you chose
 *  them). Safe to run again. Returns how many cards changed. */
export async function pauseUnlearnedVocabOfDay(now: number): Promise<number> {
  const today = studyDate(now);
  const shown = await db.vocabOfDay.toArray();
  const acted = new Set(shown.filter((r) => r.action).map((r) => r.wordId));
  const skipped = [...new Set(shown.filter((r) => r.date < today && !r.action).map((r) => r.wordId))].filter((id) => !acted.has(id) && !id.startsWith('bank:'));
  if (!skipped.length) return 0;
  const index = await getIndex();
  const lessons = [...index.n5.lessons, ...index.n4.lessons];
  return writeTx(async (ctx) => {
    const finished = new Set((await db.lessons.toArray()).map((l) => l.lessonId));
    const taught = new Set(lessons.filter((l) => finished.has(l.id)).flatMap((l) => l.newItemIds));
    let n = 0;
    for (const itemId of skipped) {
      if (taught.has(itemId)) continue;
      const cards = await db.cards.where('itemId').equals(itemId).toArray();
      if (!cards.length || cards.some((c) => c.orphaned || c.stage !== 1 || c.correct > 0)) continue;
      // Answers from before 0.4.0 don't say where they were given: count them as learned rather than guess.
      const answers = await db.answers.where('cardId').anyOf(cards.map((c) => c.id)).toArray();
      if (answers.some((a) => a.src !== 'review' && a.src !== 'practice')) continue;
      for (const c of cards) {
        await ctx.put('cards', { ...c, stage: 0, points: 0, dueAt: NOT_SCHEDULED });
        n++;
      }
    }
    return n;
  });
}

/** 'added': cards at stage 0 (+5 XP once a day), learned in a mini lesson; 'known': cards at stage 1, due in
 *  tomorrow's review (Alfandy wants everything from the day before reviewed). */
export async function actOnVocabOfDay(action: 'added' | 'known', now: number, wordId?: string): Promise<void> {
  const date = studyDate(now);
  const row = await db.vocabOfDay.get(date);
  const id = wordId ?? row?.wordId;
  if (!id) return;
  const items = [...(await resolveItems([id])).values()];
  await writeTx(async (ctx) => {
    const cur = await db.vocabOfDay.get(date);
    if (cur?.action) return; // one action per day: first write wins
    await ensureCardsTx(ctx, items, action === 'added' ? 0 : 1, now);
    // The word shown on screen (it may have replaced a stale stored pick).
    await ctx.put('vocabOfDay', { date, wordId: id, action, actedAt: now, updatedAt: 0 });
  });
}

function cleanBank(row: Omit<BankRow, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'> & { id?: string }, existing: BankRow | undefined, stamp: number): BankRow {
  return {
    id: row.id ?? existing?.id ?? `bank:${uuid()}`,
    type: row.type,
    written: row.written.trim(),
    reading: row.reading.trim(),
    meanings: row.meanings.map((m) => m.trim()).filter(Boolean),
    note: row.note,
    example: row.example,
    tags: [...new Set(row.tags.map((t) => t.trim().toLowerCase()).filter(Boolean))],
    source: row.source,
    datasetRef: row.datasetRef,
    createdAt: existing?.createdAt ?? stamp,
    updatedAt: stamp,
    deletedAt: null,
  };
}

type BankInput = Omit<BankRow, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'> & { id?: string };

/** Batch version of saveBankItem (one transaction); returns the ids in order. */
export async function saveBankItems(rows: BankInput[]): Promise<string[]> {
  return writeTx(async (ctx) => {
    const ids: string[] = [];
    for (const r of rows) {
      const existing = r.id ? await db.bank.get(r.id) : undefined;
      const saved = await ctx.put('bank', cleanBank(r, existing, ctx.stamp));
      ids.push(saved.id);
    }
    return ids;
  });
}

export async function saveBankItem(row: BankInput): Promise<string> {
  return (await saveBankItems([row]))[0];
}

export async function deleteBankItem(id: string): Promise<void> {
  await writeTx(async (ctx) => {
    const b = await db.bank.get(id);
    if (!b) return;
    await ctx.put('bank', { ...b, deletedAt: ctx.stamp });
  });
}

export async function saveOverride(o: Omit<OverrideRow, 'updatedAt' | 'deletedAt'>): Promise<void> {
  await writeTx(async (ctx) => { await ctx.put('overrides', { ...o, deletedAt: null }); });
}

/** On app open: apply auto-freeze if needed (returns true when a freeze was written -> "Streak saved"). */
export async function checkStreakFreeze(now: number): Promise<boolean> {
  const today = studyDate(now);
  const [activity, vocab, freezes, settings] = await Promise.all([
    db.activity.toArray(), db.vocabOfDay.toArray(), db.freezes.toArray(), db.settings.get('settings'),
  ]);
  const met = metDates(xpByDate(activity, vocab), (settings ?? DEFAULT_SETTINGS).goal);
  const date = autoFreezeDate(met, new Set(freezes.map((f) => f.date)), new Set(freezes.map((f) => f.week)), today);
  if (!date) return false;
  return writeTx(async (ctx) => {
    const week = isoWeek(today);
    if (await db.freezes.get(week)) return false;
    await ctx.put('freezes', { week, date });
    return true;
  });
}

const LEVEL_TEST_ID = (level: 'n5' | 'n4') => new RegExp(`(test.*${level})|(${level}.*test)`, 'i');

/** After a session: evaluate achievements, store new ones, return their ids. */
export async function checkAchievements(now: number): Promise<string[]> {
  const index = await getIndex();
  const [cards, lessons, activity, vocab, freezes, settings, bank, have] = await Promise.all([
    db.cards.toArray(), db.lessons.toArray(), db.activity.toArray(), db.vocabOfDay.toArray(), db.freezes.toArray(),
    db.settings.get('settings'), db.bank.toArray(), db.achievements.toArray(),
  ]);
  const stage = new Map(cards.map((c) => [c.id, c.stage]));
  const st = (id: string) => stage.get(id) ?? 0;
  const kana = index.kana.kana;
  const hira = kana.filter((k) => k.script === 'h');
  const kata = kana.filter((k) => k.script === 'k');
  const kanji = [...index.n5.kanji, ...index.n4.kanji];
  const words = [...index.n5.words, ...index.n4.words];
  const met = metDates(xpByDate(activity, vocab), (settings ?? DEFAULT_SETTINGS).goal);
  const summary: AchievementSummary = {
    hiraganaBasicAtLeast2: hira.filter((k) => k.group === 'basic' && st(cardId(k.id, 'recognize')) >= 2).length,
    hiraganaMastered: hira.filter((k) => st(cardId(k.id, 'recognize')) >= 4).length,
    katakanaMastered: kata.filter((k) => st(cardId(k.id, 'recognize')) >= 4).length,
    streak: computeStreak(met, new Set(freezes.map((f) => f.date)), studyDate(now)),
    kanjiLearned: kanji.filter((k) => st(cardId(k.id, 'meaning')) >= 1 && st(cardId(k.id, 'reading')) >= 1).length,
    kanjiTotal: kanji.length,
    wordsLearned: words.filter((w) => st(cardId(w.id, 'meaning')) >= 1).length,
    wordsTotal: words.length,
    n5TestPassed: lessons.some((l) => LEVEL_TEST_ID('n5').test(l.lessonId)),
    n4TestPassed: lessons.some((l) => LEVEL_TEST_ID('n4').test(l.lessonId)),
    perfectLessons: lessons.filter((l) => l.perfect && !/^exam:|test/i.test(l.lessonId)).length,
    bankItems: bank.filter((b) => !b.deletedAt).length,
  };
  const fresh = newlyEarned(summary, new Set(have.map((a) => a.id)));
  if (!fresh.length) return [];
  return writeTx(async (ctx) => {
    const out: string[] = [];
    for (const id of fresh) {
      if (await db.achievements.get(id)) continue;
      const row: AchievementRow = { id, earnedAt: now, updatedAt: 0 };
      await ctx.put('achievements', row);
      out.push(id);
    }
    return out;
  });
}

/** Mark cards whose item no longer exists as orphaned (on contentVersion change). */
export async function reconcileContent(validItemIds: Set<string>, now: number): Promise<void> {
  const bank = await db.bank.toArray();
  for (const b of bank) if (!b.deletedAt) validItemIds.add(b.id);
  const cards = await db.cards.toArray();
  const changed = cards.filter((c) => validItemIds.has(c.itemId) === c.orphaned);
  if (!changed.length) return;
  await writeTx(async (ctx) => {
    for (const c of changed) {
      const orphan = !validItemIds.has(c.itemId);
      await ctx.put('cards', { ...c, orphaned: orphan, dueAt: orphan ? Number.MAX_SAFE_INTEGER : now });
    }
  });
}

