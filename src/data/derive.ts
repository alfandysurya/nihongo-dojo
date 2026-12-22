// Pure helpers shared by repo.ts and queries.ts: per-date XP, goal-met dates, bank/override item shaping.
import type { ActivityRow, BankRow, Item, OverrideRow, VocabOfDayRow } from '../domain/model';
import type { Kanji, Word } from '../content/types';
import { dayXp } from '../domain/xp';

export function groupBy<T>(rows: T[], key: (r: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const r of rows) {
    const k = key(r);
    const a = m.get(k);
    if (a) a.push(r); else m.set(k, [r]);
  }
  return m;
}

/** XP per study date, summed across devices. */
export function xpByDate(activity: ActivityRow[], vocab: VocabOfDayRow[]): Map<string, number> {
  const acted = new Set(vocab.filter((v) => v.action === 'added').map((v) => v.date));
  const out = new Map<string, number>();
  for (const [date, rows] of groupBy(activity, (r) => r.date)) out.set(date, dayXp(rows, acted.has(date)));
  return out;
}

export function metDates(xp: Map<string, number>, goal: number): Set<string> {
  const s = new Set<string>();
  for (const [d, v] of xp) if (v >= goal) s.add(d);
  return s;
}

const HAS_KANJI = /[㐀-鿿]/;

/** Split a bank/override reading such as "イチ・イツ・ひと-・ひと.つ" or "いち, ひと" into separate readings. */
export function splitReadings(reading: string): string[] {
  const out = reading.split(/[・、,，;；/／\s]+/).map((r) => r.trim()).filter((r) => r && !/^[.\-．]+$/.test(r));
  return [...new Set(out)];
}

export function bankToItem(b: BankRow): Item {
  if (b.type === 'kanji') {
    const data: Kanji = {
      id: b.id, char: b.written, level: 'n5', meanings: b.meanings, primaryMeaning: b.meanings[0] ?? '',
      on: [], kun: [], quizReadings: splitReadings(b.reading), strokes: 0, freq: null, wordIds: [],
    };
    return { kind: 'kanji', id: b.id, data };
  }
  const kanaOnly = !HAS_KANJI.test(b.written);
  const readings = splitReadings(b.reading);
  const reading = readings[0] ?? '';
  const data: Word = {
    id: b.id, level: 'n5', written: b.written, reading, forms: [b.written], readings: readings.length ? readings : [''],
    meaning: b.meanings.join('; '), meanings: b.meanings, kanaOnly, affix: '', kanjiIds: [],
    furigana: kanaOnly || !reading ? [[b.written]] : [[b.written, reading]], theme: b.tags[0] ?? '',
  };
  return { kind: 'word', id: b.id, data };
}

export function applyOverride(item: Item, o: OverrideRow | undefined): Item {
  if (!o || o.deletedAt) return item;
  if (item.kind === 'kana' || item.kind === 'grammar') return item;
  if (item.kind === 'kanji') {
    const d: Kanji = { ...item.data };
    if (o.meanings?.length) { d.meanings = o.meanings; d.primaryMeaning = o.meanings[0]; }
    if (o.reading) d.quizReadings = splitReadings(o.reading);
    return { ...item, data: d };
  }
  const d: Word = { ...item.data };
  if (o.meanings?.length) { d.meanings = o.meanings; d.meaning = o.meanings.join('; '); }
  if (o.reading) {
    const mine = splitReadings(o.reading);
    if (mine.length) { d.reading = mine[0]; d.readings = [...mine, ...d.readings.filter((r) => !mine.includes(r))]; }
  }
  return { ...item, data: d };
}
