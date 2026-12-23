// Pure derivations for the dashboard (no React, no Dexie).
import type { ContentIndex } from '../../content/load';
import { BOOK_WORD_PREFIX, type Word } from '../../content/types';
import type { ActivityRow, AnswerRow, Card, VocabOfDayRow } from '../../domain/model';
import { splitCardId } from '../../domain/srs';
import { dayXp } from '../../domain/xp';
import { addDays, DAY_MS, dueCutoff, isoWeek } from '../../domain/time';

/** Highest stage over an item's quiz cards (write cards do not count: "learned" means introduced). */
export function bestStageByItem(cards: Card[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const c of cards) if (!c.orphaned && c.facet !== 'write' && c.stage > (m.get(c.itemId) ?? -1)) m.set(c.itemId, c.stage);
  return m;
}

export interface CoverageRow { key: string; label: string; learned: number; total: number }

export function computeCoverage(c: ContentIndex, best: Map<string, number>): CoverageRow[] {
  const count = (ids: string[]) => ids.reduce((n, id) => n + ((best.get(id) ?? 0) >= 1 ? 1 : 0), 0);
  const row = (key: string, label: string, ids: string[]): CoverageRow => ({ key, label, learned: count(ids), total: ids.length });
  // JLPT coverage and the exam pace count the JLPT lists only, not the extra textbook words.
  const jlpt = (words: Word[]) => words.filter((w) => !w.id.startsWith(BOOK_WORD_PREFIX)).map((w) => w.id);
  return [
    row('hira', 'Hiragana', c.kana.kana.filter((k) => k.script === 'h').map((k) => k.id)),
    row('kata', 'Katakana', c.kana.kana.filter((k) => k.script === 'k').map((k) => k.id)),
    row('n5k', 'N5 kanji', c.n5.kanji.map((k) => k.id)),
    row('n5w', 'N5 words', jlpt(c.n5.words)),
    row('n4k', 'N4 kanji', c.n4.kanji.map((k) => k.id)),
    row('n4w', 'N4 words', jlpt(c.n4.words)),
    row('n5g', 'N5 grammar', c.grammar.patterns.filter((p) => p.level === 'n5').map((p) => p.id)),
    row('n4g', 'N4 grammar', c.grammar.patterns.filter((p) => p.level === 'n4').map((p) => p.id)),
  ];
}

/** XP per study date, from all devices' rows. */
export function dailyXpMap(activity: ActivityRow[], vocab: VocabOfDayRow[]): Map<string, number> {
  const byDate = new Map<string, ActivityRow[]>();
  for (const r of activity) {
    const a = byDate.get(r.date);
    if (a) a.push(r);
    else byDate.set(r.date, [r]);
  }
  const acted = new Set(vocab.filter((v) => v.action !== '').map((v) => v.date));
  const out = new Map<string, number>();
  for (const [d, rows] of byDate) out.set(d, dayXp(rows, acted.has(d)));
  for (const d of acted) if (!out.has(d)) out.set(d, dayXp([], true));
  return out;
}

export interface Acc { right: number; total: number }
export function accuracyByFacet(answers: AnswerRow[], now: number, days: number): { meaning: Acc; reading: Acc } {
  const since = now - days * DAY_MS;
  const out = { meaning: { right: 0, total: 0 }, reading: { right: 0, total: 0 } };
  for (const a of answers) {
    if (a.at < since || a.cardId.startsWith('grammar:')) continue; // grammar's card is filed under 'meaning'
    const facet = a.cardId.split('#')[1];
    if (facet !== 'meaning' && facet !== 'reading') continue;
    out[facet].total++;
    if (a.correct) out[facet].right++;
  }
  return out;
}

export interface Weak { cardId: string; itemId: string; facet: string; wrong: number; total: number }
/** Most-missed cards in the last `days`. gotIt: items marked "I got it" (itemId -> ms); answers before that are ignored,
 *  so the item only comes back after a new miss. */
export function weakestCards(answers: AnswerRow[], now: number, days = 30, n = 10, gotIt: Record<string, number> = {}): Weak[] {
  const since = now - days * DAY_MS;
  const m = new Map<string, Weak>();
  for (const a of answers) {
    if (a.at < since) continue;
    const { itemId, facet } = splitCardId(a.cardId);
    if (a.at <= (gotIt[itemId] ?? 0)) continue;
    let w = m.get(a.cardId);
    if (!w) {
      w = { cardId: a.cardId, itemId, facet, wrong: 0, total: 0 };
      m.set(a.cardId, w);
    }
    w.total++;
    if (!a.correct) w.wrong++;
  }
  return [...m.values()].filter((w) => w.wrong > 0).sort((a, b) => b.wrong - a.wrong || b.wrong / b.total - a.wrong / a.total).slice(0, n);
}

/** Due count per study day, today (incl. overdue) first. `dayStart` = ms of the start of today (DAY_START_HOUR). */
export function upcomingDue(cards: Card[], dayStart: number, days = 7): number[] {
  const out = new Array<number>(days).fill(0);
  for (const c of cards) {
    if (c.orphaned) continue;
    const i = Math.max(0, Math.floor((c.dueAt - dayStart) / DAY_MS));
    if (i < days) out[i]++;
  }
  return out;
}

export interface BankStats { items: number; learned: number; due: number }
export function bankStats(bankCount: number, cards: Card[], now: number): BankStats {
  const learned = new Set<string>();
  let due = 0;
  for (const c of cards) {
    if (!c.itemId.startsWith('bank:') || c.orphaned) continue;
    if (c.stage >= 1) learned.add(c.itemId);
    if (c.dueAt <= dueCutoff(now)) due++;
  }
  return { items: bankCount, learned: learned.size, due };
}

export function daysBetween(from: string, to: string): number {
  const p = (s: string) => {
    const [y, m, d] = s.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((p(to) - p(from)) / DAY_MS);
}

export interface Pace { daysLeft: number; remaining: number; perDayNeeded: number; perDayNow: number; onPace: boolean }
/** Remaining = unlearned kanji, words and grammar across N5 and N4; pace now = new items per day over the last 14 days. */
export function examPace(examDate: string, today: string, remaining: number, activity: ActivityRow[]): Pace {
  const daysLeft = daysBetween(today, examDate);
  const since = addDays(today, -13);
  const added = activity.filter((r) => r.date >= since && r.date <= today).reduce((n, r) => n + (r.newItems ?? 0), 0);
  const perDayNow = added / 14;
  const perDayNeeded = daysLeft > 0 ? remaining / daysLeft : remaining;
  return { daysLeft, remaining, perDayNeeded, perDayNow, onPace: remaining === 0 || perDayNow >= perDayNeeded };
}

export interface Recap { week: string; xp: number; newItems: number; accuracy: number | null; prevXp: number; prevNewItems: number; prevAccuracy: number | null }
function weekTotals(activity: ActivityRow[], dates: Set<string>, xpMap: Map<string, number>) {
  let xp = 0, newItems = 0, answered = 0, correct = 0;
  for (const d of dates) xp += xpMap.get(d) ?? 0;
  for (const r of activity) if (dates.has(r.date)) { newItems += r.newItems ?? 0; answered += r.answered; correct += r.correct; }
  return { xp, newItems, accuracy: answered ? correct / answered : null };
}
/** Last ISO week against the one before it. Null when last week had no activity. */
export function weeklyRecap(activity: ActivityRow[], xpMap: Map<string, number>, today: string): Recap | null {
  const last = isoWeek(addDays(today, -7));
  const prev = isoWeek(addDays(today, -14));
  const lastDates = new Set<string>(), prevDates = new Set<string>();
  for (let i = 1; i <= 21; i++) {
    const d = addDays(today, -i);
    const w = isoWeek(d);
    if (w === last) lastDates.add(d);
    else if (w === prev) prevDates.add(d);
  }
  const a = weekTotals(activity, lastDates, xpMap);
  const b = weekTotals(activity, prevDates, xpMap);
  if (a.xp === 0 && a.newItems === 0 && a.accuracy === null) return null;
  return { week: last, xp: a.xp, newItems: a.newItems, accuracy: a.accuracy, prevXp: b.xp, prevNewItems: b.newItems, prevAccuracy: b.accuracy };
}
