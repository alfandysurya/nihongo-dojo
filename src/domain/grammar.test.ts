import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkGrammar, parseSentence } from '../../scripts/content/grammarLib';
import type { GrammarContent, Lesson } from '../content/types';
import type { Exercise } from './exercise';
import { chunkText, grammarSpans, orderIsRight, romajiLine, sentenceKana, sentenceText } from './grammar';
import { grammarWhy } from './grammarSession';
import type { Item, Stage } from './model';
import { makeRng } from './rng';
import { buildLesson, buildReviewExercise, buildTypingChallenge, buildWeakPractice, facetsFor, type SessionContext } from './session';
import { ladder } from './srs';

const grammar = JSON.parse(readFileSync(join(process.cwd(), 'public/content/grammar.json'), 'utf8')) as GrammarContent;
const items: Item[] = grammar.patterns.map((data) => ({ kind: 'grammar', id: data.id, data }));
const byId = new Map(items.map((i) => [i.id, i]));
const ctx: SessionContext = { getItem: (id) => byId.get(id), pool: (i) => items.filter((x) => x.id !== i.id) };

const water = parseSentence('This is water. | これ>This *は 水{みず}>water *です[ます,か]>is');
const lunch = parseSentence('I eat lunch at home. | 家{いえ}>home *で>at / 昼{ひる}ご飯{はん}>lunch を / 食{た}べます>eat');
const say = (s: typeof lunch, words: string[]) => words.map((w) => s.c.findIndex((c) => chunkText(c) === w));

describe('grammar sentences', () => {
  it('builds text, kana and romaji from the same words', () => {
    expect(sentenceText(water)).toBe('これは水です。');
    expect(sentenceKana(water)).toBe('これはみずです。');
    expect(romajiLine(water)).toBe('Kore wa mizu desu.');
  });

  it('a question asked by tone ends in a question mark', () => {
    const s = parseSentence('Will you eat? | -食{た}べる>eat ？');
    expect([sentenceText(s), romajiLine(s)]).toEqual(['食べる？', 'Taberu?']);
  });

  it('colours whole English words only ("is", not the end of "This")', () => {
    const { en } = grammarSpans(water);
    expect(en.map(([a, b]) => water.en.slice(a, b)).sort()).toEqual(['This', 'is', 'water']);
  });

  it('accepts the parts before the verb in any order, but not a split part or an early verb', () => {
    expect(orderIsRight(lunch, say(lunch, ['家', 'で', '昼ご飯', 'を', '食べます']))).toBe(true);
    expect(orderIsRight(lunch, say(lunch, ['昼ご飯', 'を', '家', 'で', '食べます']))).toBe(true);
    expect(orderIsRight(lunch, say(lunch, ['昼ご飯', 'で', '家', 'を', '食べます']))).toBe(false);
    expect(orderIsRight(lunch, say(lunch, ['食べます', '家', 'で', '昼ご飯', 'を']))).toBe(false);
    expect(orderIsRight(lunch, say(lunch, ['家', 'で']))).toBe(false);
  });
});

describe('grammar content', () => {
  it('has no broken sentence, option or furigana', () => { expect(checkGrammar(grammar)).toEqual([]); });

  it('follows the 50 lessons: 1-25 are N5, 26-50 are N4, every pattern taught once', () => {
    expect(grammar.skills.map((s) => Number(s.title.split('.')[0]))).toEqual(Array.from({ length: 50 }, (_, i) => i + 1));
    expect(grammar.units.map((u) => u.skillIds.length)).toEqual([25, 25]);
    expect(grammar.lessons.flatMap((l) => l.newItemIds)).toEqual(grammar.patterns.map((p) => p.id));
    expect(grammar.skills.flatMap((s) => s.lessonIds)).toEqual(grammar.lessons.map((l) => l.id));
  });

  it('the reason shown with answers is one whole sentence', () => {
    for (const p of grammar.patterns) expect(grammarWhy(p), p.id).toMatch(/[.!?]$/);
  });
});

/** Every question can be answered, and has one right answer among different options. */
function check(ex: Exercise) {
  if (ex.type === 'grammar-fill') {
    expect(new Set(ex.options.map((o) => chunkText(o))).size).toBe(ex.options.length);
    expect(chunkText(ex.options[ex.answer]!)).toBe(chunkText(ex.sentence.c[ex.blank]!));
  } else if (ex.type === 'grammar-order') {
    expect([...ex.tiles].sort((a, b) => a - b)).toEqual(ex.sentence.c.map((_, i) => i));
    expect(ex.tiles).not.toEqual(ex.sentence.c.map((_, i) => i));
  } else if (ex.type === 'grammar-meaning') {
    expect(new Set(ex.options).size).toBe(3);
    expect(ex.options[ex.answer]).toBe(ex.sentence.en);
  } else expect(ex.type).toBe('grammar-intro');
}

describe('grammar sessions', () => {
  it('each pattern has one card', () => { for (const i of items) expect(facetsFor(i)).toEqual(['meaning']); });

  it('every lesson: a card then a question per pattern, then a mix; about 12 questions at most', () => {
    grammar.lessons.forEach((l: Lesson, n) => {
      const exs = buildLesson(l, ctx, makeRng(n + 1));
      exs.forEach(check);
      expect(new Set(exs.map((e) => e.key)).size).toBe(exs.length);
      const asked = exs.filter((e) => e.type !== 'grammar-intro');
      expect(asked.length, l.id).toBe(4 * l.newItemIds.length);
      l.newItemIds.forEach((id, i) => {
        expect(exs[i * 2]).toMatchObject({ type: 'grammar-intro', itemId: id, cardId: null });
        expect(exs[i * 2 + 1]).toMatchObject({ itemId: id, cardId: `${id}#meaning`, facet: 'meaning' });
      });
    });
  });

  it('every pattern can be reviewed at every stage', () => {
    for (const i of items) for (const stage of [0, 1, 2, 3, 4] as Stage[]) for (const seed of [1, 2, 3]) {
      const ex = buildReviewExercise(ladder.introduce(i.id, 'meaning', 0, stage), ctx, makeRng(seed));
      expect(ex, `${i.id} ${stage}`).toBeTruthy();
      check(ex!);
    }
  });

  it('works in "Practice these" and stays out of the typing challenge', () => {
    const exs = buildWeakPractice(items.slice(0, 3), ctx, makeRng(1));
    exs.forEach(check);
    expect(exs).toHaveLength(12);
    expect(buildTypingChallenge(items, ctx, makeRng(1))).toEqual([]);
  });
});
