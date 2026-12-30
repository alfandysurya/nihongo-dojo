import { describe, expect, it } from 'vitest';
import type { GrammarSentence, Kana, Kanji, Lesson, Word } from '../content/types';
import type { Exercise } from './exercise';
import { gradeMeaning, normMeaning, normReading } from './grading';
import type { Item } from './model';
import { makeRng } from './rng';
import { ladder } from './srs';
import { buildLesson, buildLevelTest, buildMiniLesson, buildReviewExercise, buildTypingChallenge, buildWeakPractice, buildWritingChallenge, facetsFor, hasWriteFacet, type SessionContext } from './session';

const kanaRows: [string, string, string[], string[]][] = [
  ['あ', 'a', [], []], ['い', 'i', [], []], ['う', 'u', [], []], ['え', 'e', [], []], ['お', 'o', [], []],
  ['か', 'ka', [], []], ['し', 'shi', ['si'], ['kana:k:tsu']], ['つ', 'tsu', ['tu'], []], ['ち', 'chi', ['ti'], ['kana:h:sa']], ['さ', 'sa', [], ['kana:h:chi']],
];
const kana: Kana[] = [];
for (const [c, r, alt, look] of kanaRows) {
  kana.push({ id: `kana:h:${r}`, char: c, script: 'h', romaji: r, alt, group: 'basic', row: 'a', col: 0, twinId: `kana:k:${r}`, lookAlikes: look.map((x) => x.replace('kana:k:tsu', 'kana:h:tsu')) });
}
const kata = ['ア', 'イ', 'ウ'].map((c, i): Kana => ({ id: `kana:k:${'aiu'[i]}`, char: c, script: 'k', romaji: 'aiu'[i], alt: [], group: 'basic', row: 'a', col: i, twinId: `kana:h:${'aiu'[i]}`, lookAlikes: [] }));

const kj = (char: string, meanings: string[], on: string[], kun: string[], quiz: string[]): Kanji => ({
  id: `kanji:${char}`, char, level: 'n5', meanings, primaryMeaning: meanings[0], on, kun, quizReadings: quiz, strokes: 4, freq: 1, wordIds: [],
});
const kanji: Kanji[] = [
  kj('日', ['day', 'sun'], ['ニチ', 'ジツ'], ['ひ', 'か'], ['にち', 'ひ']),
  kj('月', ['month', 'moon'], ['ゲツ', 'ガツ'], ['つき'], ['げつ', 'つき']),
  kj('火', ['fire'], ['カ'], ['ひ'], ['か', 'ひ']),
  kj('水', ['water'], ['スイ'], ['みず'], ['すい', 'みず']),
  kj('木', ['tree', 'wood'], ['モク', 'ボク'], ['き'], ['もく', 'き']),
  kj('金', ['gold', 'money'], ['キン'], ['かね'], ['きん', 'かね']),
  kj('土', ['earth'], ['ド'], ['つち'], ['ど', 'つち']),
  kj('食', ['eat'], ['ショク'], ['た.べる'], ['しょく', 'た']),
];
const wd = (n: number, written: string, reading: string, meanings: string[], over: Partial<Word> = {}): Word => ({
  id: `word:${n}`, level: 'n5', written, reading, forms: [written], readings: [reading], meaning: meanings.join('; '), meanings,
  kanaOnly: false, affix: '', kanjiIds: [], furigana: [[written, reading]], theme: 't', ...over,
});
const words: Word[] = [
  wd(1, '食べる', 'たべる', ['to eat']),
  wd(2, '水', 'みず', ['water']),
  wd(3, '犬', 'いぬ', ['dog']),
  wd(4, '猫', 'ねこ', ['cat']),
  wd(5, 'コーヒー', 'コーヒー', ['coffee'], { kanaOnly: true, furigana: [['コーヒー']] }),
  wd(6, 'さん', 'さん', ['Mr.; Ms.'], { kanaOnly: true, affix: 'suffix', furigana: [['さん']] }),
  wd(7, '山', 'やま', ['mountain']),
  wd(8, '川', 'かわ', ['river']),
  wd(9, '車', 'くるま', ['car']),
  wd(10, '本', 'ほん', ['book']),
  wd(11, '日', 'ひ', ['day']),
];
const items: Item[] = [
  ...kana.map((d): Item => ({ kind: 'kana', id: d.id, data: d })),
  ...kata.map((d): Item => ({ kind: 'kana', id: d.id, data: d })),
  ...kanji.map((d): Item => ({ kind: 'kanji', id: d.id, data: d })),
  ...words.map((d): Item => ({ kind: 'word', id: d.id, data: d })),
];
const byId = new Map(items.map((i) => [i.id, i]));
const ctx: SessionContext = {
  getItem: (id) => byId.get(id),
  pool: (item) => items.filter((i) => i.kind === item.kind),
};
const lesson = (kind: Lesson['kind'], ids: string[], newIds = ids): Lesson => ({ id: 'lesson:n5:0001', kind, title: 't', skillId: 's', newItemIds: newIds, itemIds: ids });

/** Checks every choice exercise: the answer is in range, options unique and no distractor is also right. */
function validate(exs: Exercise[]) {
  const keys = new Set<string>();
  for (const ex of exs) {
    expect(keys.has(ex.key)).toBe(false);
    keys.add(ex.key);
    const item = byId.get(ex.itemId)!;
    expect(item).toBeTruthy();
    if (ex.type === 'choice') {
      expect(ex.options.length).toBeGreaterThanOrEqual(2);
      expect(ex.options.length).toBeLessThanOrEqual(4);
      expect(ex.answer).toBeGreaterThanOrEqual(0);
      expect(ex.answer).toBeLessThan(ex.options.length);
      const norm = (s: string) => (ex.optionLang === 'en' ? normMeaning(s) : normReading(s));
      expect(new Set(ex.options.map(norm)).size).toBe(ex.options.length);
      ex.options.forEach((o, i) => {
        if (i === ex.answer) return;
        if (ex.optionLang === 'en' && item.kind !== 'kana' && item.kind !== 'grammar') {
          const mine = item.kind === 'kanji' ? item.data.meanings : item.data.meanings;
          expect(gradeMeaning(o, mine)).toBe(false);
        }
        if (ex.facet === 'reading' && item.kind === 'kanji') {
          expect([...item.data.quizReadings, ...item.data.on, ...item.data.kun].map(normReading)).not.toContain(normReading(o.replace('.', '')));
        }
        if (ex.facet === 'reading' && item.kind === 'word') expect(item.data.readings.map(normReading)).not.toContain(normReading(o));
        if (item.kind === 'kana') {
          const right = ex.optionLang === 'romaji' ? [item.data.romaji, ...item.data.alt] : [item.data.char];
          expect(right).not.toContain(o);
          if (ex.optionLang === 'ja') expect(ex.prompt.text).toBe(item.data.romaji);
          const other = items.find((i) => i.kind === 'kana' && i.data.char === o);
          if (ex.optionLang === 'ja' && other?.kind === 'kana') expect(other.data.romaji).not.toBe(item.data.romaji);
        }
      });
      if (ex.optionLang === 'ja' && ex.facet === 'meaning') expect(ex.options[ex.answer]).toBe(item.kind === 'word' ? item.data.written : (item.data as Kanji).char);
    }
    if (ex.type === 'match') {
      expect(ex.pairs.length).toBeGreaterThanOrEqual(2);
      expect(ex.pairs.length).toBeLessThanOrEqual(5);
      expect(new Set(ex.pairs.map((p) => p.right)).size).toBe(ex.pairs.length);
      expect(ex.cardId).toBeNull();
    }
    if (ex.type === 'intro') expect(ex.cardId).toBeNull();
    else if (ex.type !== 'match') expect(ex.cardId).toBe(`${ex.itemId}#${ex.facet}`);
  }
}
const order = (exs: Exercise[]) => exs.map((e) => (e.type === 'intro' ? 0 : e.type === 'choice' ? 1 : e.type === 'match' ? 2 : 3));

describe('facetsFor', () => {
  it('per kind', () => {
    expect(facetsFor(byId.get('kana:h:a')!)).toEqual(['recognize']);
    expect(facetsFor(byId.get('kanji:日')!)).toEqual(['meaning', 'reading']);
    expect(facetsFor(byId.get('word:1')!)).toEqual(['meaning', 'reading']);
    expect(facetsFor(byId.get('word:5')!)).toEqual(['meaning']);
    expect(facetsFor(byId.get('word:6')!)).toEqual(['meaning']);
  });
});

describe('buildLesson', () => {
  for (let seed = 1; seed <= 20; seed++) {
    it(`kana lesson valid (seed ${seed})`, () => {
      const ids = ['kana:h:shi', 'kana:h:chi', 'kana:h:tsu', 'kana:h:sa', 'kana:h:a'];
      const exs = buildLesson(lesson('kana', ids), ctx, makeRng(seed));
      validate(exs);
      expect(exs.filter((e) => e.type === 'intro')).toHaveLength(5);
      expect(exs.length).toBeGreaterThanOrEqual(10);
      const o = order(exs);
      expect(o).toEqual([...o].sort((a, b) => a - b));
      expect(exs.some((e) => e.type === 'romaji')).toBe(true);
      expect(exs.some((e) => e.type === 'choice' && e.optionLang === 'romaji')).toBe(true);
      expect(exs.some((e) => e.type === 'choice' && e.optionLang === 'ja')).toBe(true);
      // romaji -> kana never offers the twin romaji (し vs シ is excluded by script, し vs si is the same kana)
      for (const e of exs) if (e.type === 'choice' && e.optionLang === 'romaji') expect(e.options.filter((x) => x === 'shi').length).toBeLessThanOrEqual(1);
    });
    it(`kanji lesson valid (seed ${seed})`, () => {
      const ids = ['kanji:日', 'kanji:月', 'kanji:火', 'kanji:水', 'kanji:木', 'kanji:食'];
      const exs = buildLesson(lesson('kanji', ids), ctx, makeRng(seed));
      validate(exs);
      expect(exs.length).toBeGreaterThanOrEqual(12);
      const o = order(exs);
      expect(o).toEqual([...o].sort((a, b) => a - b));
      expect(exs.some((e) => e.type === 'reading')).toBe(true);
      expect(exs.some((e) => e.type === 'match')).toBe(true);
    });
    it(`word lesson valid (seed ${seed})`, () => {
      const ids = words.map((w) => w.id);
      const exs = buildLesson(lesson('vocab', ids), ctx, makeRng(seed));
      validate(exs);
      for (const e of exs) {
        if (e.type === 'reading') expect(['word:5', 'word:6']).not.toContain(e.itemId);
        if (e.type === 'choice' && e.facet === 'reading') expect(['word:5', 'word:6']).not.toContain(e.itemId);
      }
    });
  }
  it('word specifics: furigana, katakana script, affix hint', () => {
    const exs = buildLesson(lesson('vocab', ['word:1', 'word:5', 'word:6', 'word:2', 'word:3', 'word:4']), ctx, makeRng(3));
    const meaning = exs.find((e) => e.type === 'choice' && e.itemId === 'word:1' && e.facet === 'meaning' && e.optionLang === 'en');
    if (meaning && meaning.type === 'choice') expect(meaning.prompt.furigana).toEqual([['食べる', 'たべる']]);
    for (const e of exs) if (e.type === 'choice' && e.itemId === 'word:6' && e.prompt.lang === 'ja') expect(e.prompt.hint).toBe('suffix');
    const mini = buildMiniLesson(byId.get('word:6')!, ctx, makeRng(1));
    expect(mini.some((e) => e.type === 'reading')).toBe(false);
    const k = buildMiniLesson(byId.get('word:1')!, ctx, makeRng(1)).find((e) => e.type === 'reading');
    expect(k && k.type === 'reading' && k.script).toBe('h');
    const typing = buildReviewExercise({ ...ladder.introduce('word:5', 'meaning', 0, 3) }, ctx, makeRng(1));
    expect(typing?.type).toBe('meaning');
  });
  it('kanji reading typing uses accepted/other readings', () => {
    const exs = buildLesson(lesson('kanji', ['kanji:日', 'kanji:食', 'kanji:月']), ctx, makeRng(2));
    const r = exs.find((e) => e.type === 'reading' && e.itemId === 'kanji:食');
    expect(r).toBeTruthy();
    const r2 = exs.find((e) => e.type === 'reading' && e.itemId === 'kanji:日');
    if (r2 && r2.type === 'reading') expect(r2.other).toEqual(['じつ', 'か']);
    if (r && r.type === 'reading') {
      expect(r.accepted).toEqual(expect.arrayContaining(['しょく', 'た', 'たべる']));
      expect(r.other).toEqual([]);
    }
  });
  it('practice lessons have no intros; missing items are skipped', () => {
    const exs = buildLesson(lesson('kana', ['kana:h:a', 'kana:h:i', 'kana:h:u', 'nope'], []), ctx, makeRng(1));
    expect(exs.some((e) => e.type === 'intro')).toBe(false);
    validate(exs);
    expect(exs.length).toBeGreaterThan(0);
  });
  it('is deterministic for a seed', () => {
    const l = lesson('kanji', kanji.map((k) => k.id));
    expect(buildLesson(l, ctx, makeRng(9))).toEqual(buildLesson(l, ctx, makeRng(9)));
  });
  it('distractors with look-alikes first', () => {
    let hit = 0;
    for (let s = 1; s <= 10; s++) {
      const exs = buildLesson(lesson('kana', ['kana:h:chi', 'kana:h:sa'], []), ctx, makeRng(s));
      const e = exs.find((x) => x.type === 'choice' && x.itemId === 'kana:h:chi' && x.optionLang === 'ja');
      if (e && e.type === 'choice' && e.options.includes('さ')) hit++;
    }
    expect(hit).toBe(10);
  });
});

describe('buildReviewExercise', () => {
  const card = (id: string, facet: 'recognize' | 'meaning' | 'reading', stage: 0 | 1 | 2 | 3 | 4) => ladder.introduce(id, facet, 0, stage);
  it('kana: choice at 1, romaji typing from 2', () => {
    expect(buildReviewExercise(card('kana:h:a', 'recognize', 1), ctx, makeRng(1))?.type).toBe('choice');
    expect(buildReviewExercise(card('kana:h:a', 'recognize', 2), ctx, makeRng(1))?.type).toBe('romaji');
  });
  it('kanji reading and meaning ladders', () => {
    expect(buildReviewExercise(card('kanji:日', 'reading', 1), ctx, makeRng(1))?.type).toBe('choice');
    expect(buildReviewExercise(card('kanji:日', 'reading', 2), ctx, makeRng(1))?.type).toBe('reading');
    expect(buildReviewExercise(card('kanji:日', 'meaning', 2), ctx, makeRng(1))?.type).toBe('choice');
    expect(buildReviewExercise(card('kanji:日', 'meaning', 3), ctx, makeRng(1))?.type).toBe('meaning');
  });
  it('null for unknown items or absent facets', () => {
    expect(buildReviewExercise(card('nope', 'meaning', 1), ctx, makeRng(1))).toBeNull();
    expect(buildReviewExercise(card('word:5', 'reading', 1), ctx, makeRng(1))).toBeNull();
  });
});

describe('buildMiniLesson / buildLevelTest', () => {
  it('mini lesson: intro + 3 questions', () => {
    for (const id of ['kana:h:a', 'kanji:日', 'word:1', 'word:5']) {
      const exs = buildMiniLesson(byId.get(id)!, ctx, makeRng(4));
      validate(exs);
      expect(exs[0].type).toBe('intro');
      expect(exs).toHaveLength(4);
    }
  });
  it('level test: 30 valid mixed questions', () => {
    const pool = items.filter((i) => i.kind !== 'kana');
    const exs = buildLevelTest(pool, ctx, makeRng(5));
    validate(exs);
    expect(exs).toHaveLength(30);
    expect(exs.some((e) => e.type === 'choice')).toBe(true);
    expect(exs.some((e) => e.type === 'reading' || e.type === 'meaning')).toBe(true);
    expect(buildLevelTest([], ctx, makeRng(1))).toEqual([]);
  });
});

describe('buildTypingChallenge', () => {
  it('produces only typing exercises, respecting facets and count', () => {
    const exs = buildTypingChallenge(items, ctx, makeRng(3), 15);
    expect(exs).toHaveLength(15);
    for (const ex of exs) {
      expect(['reading', 'meaning', 'romaji']).toContain(ex.type);
      const item = byId.get(ex.itemId)!;
      expect(facetsFor(item)).toContain(ex.facet);
      if (item.kind === 'kana') expect(ex.type).toBe('romaji');
    }
    expect(new Set(exs.map((e) => e.itemId)).size).toBe(15);
  });
  it('returns fewer when fewer items exist and never reading for kana-only words', () => {
    const only = items.filter((i) => i.id === 'word:5' || i.id === 'word:6');
    const exs = buildTypingChallenge(only, ctx, makeRng(1));
    expect(exs).toHaveLength(2);
    expect(exs.every((e) => e.type === 'meaning')).toBe(true);
  });
  it('uses the rng and mixes reading and meaning', () => {
    const pool = items.filter((i) => i.kind === 'kanji');
    const a = buildTypingChallenge(pool, ctx, makeRng(1), 8).map((e) => e.itemId + e.type);
    const b = buildTypingChallenge(pool, ctx, makeRng(2), 8).map((e) => e.itemId + e.type);
    expect(a).not.toEqual(b);
    const types = new Set(buildTypingChallenge(pool, ctx, makeRng(5), 8).map((e) => e.type));
    expect(types.size).toBe(2);
  });
});

describe('buildWeakPractice', () => {
  it('asks each kanji/word with a reading 3 ways, mostly typing, plus a match round', () => {
    const picked = items.filter((i) => i.kind !== 'kana' && facetsFor(i).includes('reading')).slice(0, 4);
    const exs = buildWeakPractice(picked, ctx, makeRng(5));
    for (const it of picked) expect(exs.filter((e) => e.itemId === it.id && e.type !== 'match' && e.type !== 'intro' && !(e.type === 'choice' && e.ask)).length).toBe(3);
    expect(exs.filter((e) => e.type === 'reading' || e.type === 'meaning').length).toBe(picked.length * 2);
    expect(exs.some((e) => e.type === 'match')).toBe(true);
  });
  it('asks the on reading the course uses', () => {
    const k = items.find((i) => i.id === 'kanji:日')!;
    const kk = { ...k, data: { ...(k as Extract<typeof k, { kind: 'kanji' }>).data, on: ['ジツ', 'ニチ'] } } as typeof k;
    const e = buildWeakPractice([kk], ctx, makeRng(3)).find((x) => x.type === 'choice' && x.ask?.includes('Chinese'));
    expect(e?.type === 'choice' && e.options[e.answer]).toBe('ニチ');
  });
  it('recaps every item first with an "I got it" card, and adds harder kanji questions', () => {
    const picked = items.filter((i) => i.kind === 'kanji').slice(0, 3);
    const exs = buildWeakPractice(picked, ctx, makeRng(7));
    expect(exs.slice(0, picked.length).every((e) => e.type === 'intro' && e.gotIt)).toBe(true);
    const on = exs.filter((e) => e.type === 'choice' && e.ask?.includes('Chinese reading'));
    expect(on.length).toBe(picked.length);
    for (const e of on) {
      if (e.type !== 'choice') continue;
      const k = picked.find((p) => p.id === e.itemId)!;
      expect(k.kind === 'kanji' && k.data.on.includes(e.options[e.answer]!)).toBe(true);
      expect(e.cardId).toBeNull();
    }
  });
});

describe('listening questions', () => {
  const on: SessionContext = { ...ctx, listening: true };
  const vocab = ['word:1', 'word:2', 'word:3', 'word:4', 'word:5', 'word:6', 'word:7', 'word:8'];
  const listens = (exs: Exercise[]) => exs.filter((e) => e.type === 'listen-choice' || e.type === 'listen-type');

  it('never builds them when listening is off (no voice), and leaves the rng stream alone', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const exs = buildLesson(lesson('vocab', vocab), ctx, makeRng(seed));
      expect(listens(exs)).toHaveLength(0);
      expect(buildLesson(lesson('vocab', vocab), { ...ctx, listening: false }, makeRng(seed))).toEqual(exs);
    }
    expect(buildReviewExercise(ladder.introduce('word:2', 'reading', 0, 2), ctx, makeRng(3))?.type).toBe('reading');
  });

  it('mixes some into lessons, only for eligible words, keeping cards and unique keys', () => {
    let total = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const exs = buildLesson(lesson('vocab', vocab), on, makeRng(seed));
      const l = listens(exs);
      total += l.length;
      expect(l.length).toBeLessThanOrEqual(8);
      validate(exs);
      for (const ex of l) {
        if (ex.type !== 'listen-choice' && ex.type !== 'listen-type') continue;
        const item = byId.get(ex.itemId)!;
        expect(item.kind).toBe('word');
        expect(ex.itemId).not.toBe('word:6'); // affix
        expect(ex.cardId).toBe(`${ex.itemId}#${ex.facet}`);
        if (ex.type === 'listen-choice') {
          expect(ex.audio).toBe((item.data as Word).reading);
          expect(ex.options[ex.answer]).toBe((item.data as Word).written);
          expect(new Set(ex.options).size).toBe(ex.options.length);
          expect(ex.optionRomaji).toHaveLength(ex.options.length);
          // no option sounds like the answer
          ex.options.forEach((o, i) => { if (i !== ex.answer) expect(words.find((w) => w.written === o)!.reading).not.toBe(ex.audio); });
        } else {
          expect(ex.accepted).toContain((item.data as Word).reading);
        }
      }
    }
    expect(total).toBeGreaterThan(0);
    expect(buildLesson(lesson('vocab', vocab), on, makeRng(5))).toEqual(buildLesson(lesson('vocab', vocab), on, makeRng(5)));
  });

  it('does not offer homophones as wrong options', () => {
    const twin = wd(12, '陽', 'ひ', ['sun']); // same sound as word:11
    const pool = [...items, { kind: 'word', id: twin.id, data: twin } as Item];
    const c2: SessionContext = { getItem: (id) => pool.find((i) => i.id === id), pool: (it) => pool.filter((i) => i.kind === it.kind), listening: true };
    for (let seed = 1; seed <= 30; seed++) {
      const ex = buildReviewExercise(ladder.introduce('word:11', 'reading', 0, 1), c2, makeRng(seed));
      if (ex?.type === 'listen-choice') expect(ex.options).not.toContain('陽');
    }
  });

  it('reviews: reading card becomes listen-choice at stage 1 and listen-type from stage 2 for some seeds; kana get choice only', () => {
    const types = (c: ReturnType<typeof ladder.introduce>) => new Set(Array.from({ length: 60 }, (_, s) => buildReviewExercise(c, on, makeRng(s + 1))?.type));
    const w1 = types(ladder.introduce('word:2', 'reading', 0, 1));
    expect(w1.has('listen-choice')).toBe(true);
    expect(w1.has('listen-type')).toBe(false);
    const w2 = types(ladder.introduce('word:2', 'reading', 0, 2));
    expect(w2.has('listen-type')).toBe(true);
    const k = types(ladder.introduce('kana:h:a', 'recognize', 0, 2));
    expect(k.has('listen-type')).toBe(false);
    const kc = types(ladder.introduce('kana:h:a', 'recognize', 0, 1));
    expect(kc.has('listen-choice')).toBe(true);
    // kanji and meaning-typing questions are never swapped
    expect(types(ladder.introduce('kanji:日', 'reading', 0, 2))).toEqual(new Set(['reading']));
    expect(types(ladder.introduce('word:2', 'meaning', 0, 3))).toEqual(new Set(['meaning']));
  });

  it('weak practice can include them for words', () => {
    let n = 0;
    for (let seed = 1; seed <= 30; seed++) n += listens(buildWeakPractice(words.slice(0, 6).map((w) => byId.get(w.id)!), on, makeRng(seed))).length;
    expect(n).toBeGreaterThan(0);
  });
});

describe('writing questions', () => {
  const withStrokes: SessionContext = { ...ctx, strokes: (it) => (it.kind === 'word' ? undefined : ['M10,10 L90,10']) };
  const writes = (exs: Exercise[]) => exs.filter((e): e is Extract<Exercise, { type: 'write' }> => e.type === 'write');

  it('are not built without stroke data, or when switched off', () => {
    for (let seed = 1; seed <= 20; seed++) {
      expect(writes(buildLesson(lesson('kana', ['kana:h:a', 'kana:h:i']), ctx, makeRng(seed)))).toHaveLength(0);
      expect(writes(buildLesson(lesson('kana', ['kana:h:a', 'kana:h:i']), { ...withStrokes, writing: false }, makeRng(seed)))).toHaveLength(0);
      expect(buildReviewExercise(ladder.introduce('kana:h:a', 'recognize', 0, 2), { ...withStrokes, writing: false }, makeRng(seed))?.type).toBe('romaji');
    }
  });

  it('lesson: one per new kana or kanji, carrying its write card, before typing, never showing the character', () => {
    const exs = buildLesson(lesson('kanji', ['kanji:日', 'kanji:月', 'kanji:火']), withStrokes, makeRng(5));
    const w = writes(exs);
    expect(w.map((e) => e.char).sort()).toEqual(['日', '月', '火'].sort());
    expect(w.every((e) => e.cardId === `${e.itemId}#write` && e.facet === 'write' && !e.prompt.text.includes(e.char))).toBe(true);
    const lastWrite = exs.lastIndexOf(w[w.length - 1]!);
    expect(exs.slice(0, lastWrite).some((e) => e.type === 'reading' || e.type === 'meaning')).toBe(false);
    expect(w[0]!.reading).toBeTruthy();
    const k = writes(buildLesson(lesson('kana', ['kana:h:shi']), withStrokes, makeRng(5)))[0]!;
    expect(k.prompt).toMatchObject({ text: 'shi', lang: 'romaji', hint: 'hiragana' });
  });

  it('review: a write card is always a write exercise, checked stroke by stroke with the tries left shown, keeping its card', () => {
    for (const [id, stage] of [['kana:h:a', 0], ['kana:h:a', 3], ['kanji:日', 0], ['kanji:日', 4]] as const) {
      for (let seed = 1; seed <= 20; seed++) {
        const c = ladder.introduce(id, 'write', 0, stage);
        const ex = buildReviewExercise(c, withStrokes, makeRng(seed));
        expect(ex).toMatchObject({ type: 'write', cardId: `${id}#write`, facet: 'write', mode: 'stroke', tries: id.startsWith('kana:') ? 3 : 4, itemId: id });
      }
    }
  });

  it('review: the tries set in Settings are used, for kana and kanji apart', () => {
    const mine = { ...withStrokes, writeTries: { kana: 1, kanji: 5 } };
    expect(buildReviewExercise(ladder.introduce('kana:h:a', 'write', 0, 2), mine, makeRng(1))).toMatchObject({ tries: 1 });
    expect(buildReviewExercise(ladder.introduce('kanji:日', 'write', 0, 2), mine, makeRng(1))).toMatchObject({ tries: 5 });
  });

  it('review: meaning, reading and recognize cards are never swapped for writing any more', () => {
    for (let seed = 1; seed <= 200; seed++) {
      expect(buildReviewExercise(ladder.introduce('kana:h:a', 'recognize', 0, 3), withStrokes, makeRng(seed))?.type).not.toBe('write');
      expect(buildReviewExercise(ladder.introduce('kanji:日', 'meaning', 0, 3), withStrokes, makeRng(seed))?.type).not.toBe('write');
    }
  });

  it('review: a write card is skipped (null) without strokes, with writing off, for words and for other facets of nothing', () => {
    const c = ladder.introduce('kanji:日', 'write', 0, 2);
    expect(buildReviewExercise(c, ctx, makeRng(1))).toBeNull();
    expect(buildReviewExercise(c, { ...withStrokes, writing: false }, makeRng(1))).toBeNull();
    expect(buildReviewExercise(ladder.introduce('word:2', 'write', 0, 2), withStrokes, makeRng(1))).toBeNull();
  });

  it('hasWriteFacet: single kana and course kanji only', () => {
    expect(hasWriteFacet(byId.get('kana:h:a')!)).toBe(true);
    expect(hasWriteFacet(byId.get('kanji:日')!)).toBe(true);
    expect(hasWriteFacet(byId.get('word:2')!)).toBe(false);
    expect(hasWriteFacet({ ...byId.get('kanji:日')!, id: 'bank:x' })).toBe(false);
  });

  it('modes: everything is stroke by stroke, except the game when asked to check at the end; only reviews show the tries left', () => {
    expect(buildReviewExercise(ladder.introduce('kana:h:a', 'write', 0, 3), withStrokes, makeRng(1))).toMatchObject({ type: 'write', mode: 'stroke', tries: 3 });
    expect(writes(buildLesson(lesson('kana', ['kana:h:a']), withStrokes, makeRng(1))).every((e) => e.mode === 'stroke' && e.tries === undefined)).toBe(true);
    const weak = buildWeakPractice([byId.get('kana:h:a')!, byId.get('kanji:日')!], withStrokes, makeRng(2));
    expect(writes(weak).every((e) => e.mode === 'stroke')).toBe(true);
    expect(writes(buildWritingChallenge(items, withStrokes, makeRng(2), 5)).every((e) => e.mode === 'stroke')).toBe(true);
    expect(writes(buildWritingChallenge(items, withStrokes, makeRng(2), 5, 1, 'end')).every((e) => e.mode === 'end')).toBe(true);
  });

  it('every new kana and kanji in a lesson gets exactly one write exercise whenever strokes exist and writing is on', () => {
    for (let seed = 1; seed <= 20; seed++) {
      for (const [kind, ids] of [['kana', ['kana:h:a', 'kana:h:i', 'kana:h:u', 'kana:h:e', 'kana:h:o']], ['kanji', ['kanji:日', 'kanji:月']]] as const) {
        const w = writes(buildLesson(lesson(kind, [...ids]), withStrokes, makeRng(seed)));
        expect(w.map((e) => e.itemId).sort()).toEqual([...ids].sort());
      }
    }
  });

  it('mini lessons write the new kana or kanji too, stroke by stroke', () => {
    for (const id of ['kana:h:a', 'kanji:日']) {
      const w = writes(buildMiniLesson(byId.get(id)!, withStrokes, makeRng(3)));
      expect(w).toHaveLength(1);
      expect(w[0]!.mode).toBe('stroke');
    }
  });

  it('weak practice and the game include kana and kanji, never words', () => {
    const weak = buildWeakPractice([byId.get('kana:h:a')!, byId.get('kanji:日')!, byId.get('word:2')!], withStrokes, makeRng(2));
    expect(writes(weak).map((e) => e.char).sort()).toEqual(['あ', '日'].sort());
    const game = buildWritingChallenge(items, withStrokes, makeRng(2), 10);
    expect(game).toHaveLength(10);
    expect(game.every((e) => e.type === 'write')).toBe(true);
    expect(buildWritingChallenge(items, ctx, makeRng(2))).toEqual([]);
    expect(writes(buildWritingChallenge(items, { ...withStrokes, writing: false }, makeRng(2)))).toHaveLength(10);
  });
});

describe('a word missing from its sentence', () => {
  const item = byId.get('word:2')!;
  const sentence = { en: 'I drink water.', c: [{ f: [['水', 'みず']], r: 'mizu', main: true, wrong: [{ f: [['本', 'ほん']], r: 'hon' }] }, { f: [['を']], r: 'o' }, { f: [['飲', 'の'], ['みます']], r: 'nomimasu' }] } as GrammarSentence;
  const withSentence: SessionContext = { ...ctx, sentences: (i) => (i.id === item.id ? [sentence] : undefined) };
  const ask = (facet: 'meaning' | 'reading', stage: 1 | 3, c = withSentence) => Array.from({ length: 300 }, (_, n) => buildReviewExercise({ ...ladder.introduce(item.id, facet, 0), stage }, c, makeRng(n))!);

  it('is about 1 in 3 meaning questions, on the same card', () => {
    const fills = ask('meaning', 1).flatMap((e) => (e.type === 'grammar-fill' ? [e] : []));
    expect(fills.length).toBeGreaterThan(70);
    expect(fills.length).toBeLessThan(130);
    for (const e of fills) {
      expect(e.cardId).toBe('word:2#meaning');
      expect(e.blank).toBe(0);
      expect(e.options[e.answer]!.r).toBe('mizu');
    }
  });
  it('never replaces a typed answer, a reading question, or anything when there is no sentence', () => {
    for (const e of [...ask('meaning', 3), ...ask('reading', 1), ...ask('meaning', 1, ctx)]) expect(e.type).not.toBe('grammar-fill');
  });
});
