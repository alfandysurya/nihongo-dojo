// Builds lesson and review sessions. Pure: takes items, cards and an rng.
import { isKatakana, toHiragana } from 'wanakana';
import type { GrammarSentence, Lesson } from '../content/types';
import type { AnswerNote, Exercise, Prompt, WriteMode } from './exercise';
import { DEFAULT_WRITE_TRIES, type WriteTries } from './strokeMatch';
import { GrammarBuilder, isGrammar } from './grammarSession';
import { acceptedKanjiReadings, normMeaning, normReading, otherKanjiReadings, splitGloss } from './grading';
import type { Card, Facet, Item, Stage } from './model';
import type { Rng } from './rng';
import { shuffle } from './rng';
import { cardId } from './srs';
import { asSaid, romaji } from './romaji';

/** Facets an item has: kana -> recognize; kanji -> meaning, reading; word -> meaning (+ reading unless kanaOnly or affix);
 *  grammar -> meaning (its one card, whatever the question). */
export function facetsFor(item: Item): Facet[] {
  if (item.kind === 'kana') return ['recognize'];
  if (item.kind === 'kanji') return ['meaning', 'reading'];
  if (item.kind === 'grammar') return ['meaning'];
  return item.data.kanaOnly || item.data.affix ? ['meaning'] : ['meaning', 'reading'];
}

/** Can this item have a write card? Course kana (single character: combos are two) and course kanji. Never words or bank items.
 *  Whether strokes exist is a separate check (SessionContext.strokes). */
export function hasWriteFacet(item: Item): boolean {
  if (item.id.startsWith('bank:')) return false;
  if (item.kind === 'kana') return [...item.data.char].length === 1;
  return item.kind === 'kanji';
}

export interface SessionContext {
  getItem(id: string): Item | undefined;
  /** Pool for distractors: same kind and level as the item. */
  pool(item: Item): Item[];
  /** Merged overrides already applied by getItem. */
  /** Listening questions (audio only) are built only when the device can speak Japanese. Off when unset. */
  readonly listening?: boolean;
  /** KanjiVG stroke paths (109x109, in order) for a kana or kanji item; undefined when unknown. Without it no write exercises are built. */
  strokes?(item: Item): string[] | undefined;
  /** Writing questions in lessons and reviews (Settings). On when unset. The writing game ignores it. */
  readonly writing?: boolean;
  /** Tries for writing questions in reviews (Settings). The lesson limits when unset. */
  readonly writeTries?: WriteTries;
  /** Our own example sentences of a word. With them, some meaning questions ask for the word missing from a sentence. */
  sentences?(item: Item): GrammarSentence[] | undefined;
}

/** Stage given to cards created by completing a lesson. */
export const LESSON_STAGE: Stage = 1;
export const LEVEL_TEST_PASS = 0.8;

// ---------------------------------------------------------------- helpers

type Lang = 'ja' | 'en' | 'romaji';

function written(item: Item): string {
  if (item.kind === 'grammar') return item.data.meaning;
  return item.kind === 'word' ? item.data.written : item.data.char;
}
function primaryMeaning(item: Item): string {
  if (item.kind === 'kana') return item.data.romaji;
  if (item.kind === 'kanji') return item.data.primaryMeaning || item.data.meanings[0] || '';
  if (item.kind === 'grammar') return item.data.meaning;
  return item.data.meanings[0] || splitGloss(item.data.meaning)[0] || item.data.meaning;
}
/** Every accepted English meaning of an item. */
function meaningList(item: Item): string[] {
  if (item.kind === 'kana') return [item.data.romaji];
  if (item.kind === 'kanji') {
    const all = [item.data.primaryMeaning, ...item.data.meanings].flatMap((m) => [m, ...splitGloss(m)]);
    return [...new Set(all.filter(Boolean))];
  }
  if (item.kind === 'grammar') return [item.data.meaning];
  const all = item.data.meanings.length ? item.data.meanings : splitGloss(item.data.meaning);
  return all.filter(Boolean);
}
function meaningNorms(item: Item): Set<string> {
  return new Set(meaningList(item).map(normMeaning));
}
/** Readings accepted for a reading question (hiragana for kanji, as given for words). */
function acceptedReadings(item: Item): string[] {
  if (item.kind === 'kanji') return acceptedKanjiReadings(item.data);
  if (item.kind === 'word') {
    const rs = item.data.readings.length ? item.data.readings : [item.data.reading];
    return [...new Set([...rs, ...rs.map(asSaid)])];
  }
  return [];
}
function otherReadings(item: Item): string[] {
  return item.kind === 'kanji' ? otherKanjiReadings(item.data) : [];
}
function displayReading(item: Item): string {
  if (item.kind === 'word') return item.data.reading;
  if (item.kind === 'kanji') return acceptedKanjiReadings(item.data)[0] ?? otherKanjiReadings(item.data)[0] ?? '';
  return '';
}
function readingScript(item: Item): 'h' | 'k' {
  return item.kind === 'word' && isKatakana(item.data.reading.replace(/ー/g, '')) ? 'k' : 'h';
}
function scriptHint(item: Item): string | undefined {
  return item.kind === 'kana' ? (item.data.script === 'k' ? 'katakana' : 'hiragana') : undefined;
}
function wordHint(item: Item, fallback: string): string {
  return item.kind === 'word' && item.data.affix ? item.data.affix : fallback;
}
function writtenPrompt(item: Item, hint: string, withFurigana: boolean): Prompt {
  const p: Prompt = { text: written(item), lang: 'ja', hint: wordHint(item, hint) };
  if (withFurigana && item.kind === 'word') p.furigana = item.data.furigana;
  return p;
}

function spokenText(item: Item): string {
  return item.kind === 'word' ? item.data.reading : item.kind === 'kana' ? item.data.char : '';
}
function romajiOfKana(kana: string): string { return romaji(kana); }

/** How often an eligible question becomes a listening question (about 1 in 6). */
export const LISTEN_RATE = 1 / 6;

/** How often a word's meaning is asked with a sentence it is missing from, while the question is multiple choice. */
export const SENTENCE_RATE = 1 / 3;

/** Swap some eligible questions for listening ones (word or kana multiple choice, word reading typing). Keeps each
 *  question's card, so it counts and schedules like the one it replaces. Only draws from the rng when listening is on. */
function mixListening(exs: Exercise[], b: Builder): Exercise[] {
  if (!b.ctx.listening) return exs;
  return exs.map((ex) => {
    if (ex.type !== 'choice' && ex.type !== 'reading') return ex;
    if (ex.type === 'choice' && ex.ask) return ex;
    if (!ex.cardId || ex.cardId.startsWith('practice:')) return ex;
    const item = b.ctx.getItem(ex.itemId);
    if (!item || !b.canListen(item) || b.rng() >= LISTEN_RATE) return ex;
    const ref = { cardId: ex.cardId, facet: ex.facet };
    return (ex.type === 'choice' ? b.listenChoice(item, ref) : b.listenType(item, ref)) ?? ex;
  });
}

class Builder {
  private n = 0;
  ctx: SessionContext;
  rng: Rng;
  constructor(ctx: SessionContext, rng: Rng) { this.ctx = ctx; this.rng = rng }
  key(type: string, itemId: string): string { return `${type}:${itemId}:${this.n++}` }

  /** Up to `count` distractor texts, never equal (after `norm`) to a right answer or each other. */
  distractors(
    item: Item,
    textOf: (c: Item) => string | null,
    norm: (s: string) => string,
    bad: Iterable<string>,
    conflict?: (c: Item) => boolean,
    count = 3,
  ): string[] {
    const seen = new Set<string>(bad);
    let cands = this.ctx.pool(item).filter((c) => c.id !== item.id && c.kind === item.kind);
    if (item.kind === 'kana') {
      const sameScript = cands.filter((c) => c.kind === 'kana' && c.data.script === item.data.script);
      cands = sameScript;
      const look = item.data.lookAlikes
        .map((id) => this.ctx.getItem(id))
        .filter((c): c is Item => !!c && c.kind === 'kana' && c.id !== item.id && c.data.script === item.data.script);
      const lookIds = new Set(look.map((c) => c.id));
      cands = [...shuffle(look, this.rng), ...shuffle(cands.filter((c) => !lookIds.has(c.id)), this.rng)];
    } else {
      cands = shuffle(cands, this.rng);
    }
    const out: string[] = [];
    for (const c of cands) {
      if (out.length >= count) break;
      if (conflict?.(c)) continue;
      const t = textOf(c);
      if (!t) continue;
      const k = norm(t);
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(t);
    }
    return out;
  }

  private choice(item: Item, facet: Facet, prompt: Prompt, correct: string, optionLang: Lang, wrong: string[]): Exercise | null {
    if (wrong.length < 1) return null;
    const options = shuffle([correct, ...wrong], this.rng);
    return {
      type: 'choice', key: this.key('choice', item.id), cardId: cardId(item.id, facet), itemId: item.id, facet,
      prompt, options, optionLang, answer: options.indexOf(correct),
    };
  }

  /** Written form -> English meaning. */
  meaningChoice(item: Item): Exercise | null {
    const mine = meaningNorms(item);
    const correct = primaryMeaning(item);
    const wrong = this.distractors(item, primaryMeaning, normMeaning, mine, (c) => sharesMeaning(c, mine) || (c.kind === 'word' && item.kind === 'word' && c.data.written === item.data.written));
    return this.choice(item, 'meaning', writtenPrompt(item, 'meaning', true), correct, 'en', wrong);
  }
  /** English meaning -> written form. */
  reverseChoice(item: Item): Exercise | null {
    const mine = meaningNorms(item);
    const wrong = this.distractors(item, written, (s) => s, [written(item)], (c) => sharesMeaning(c, mine));
    const prompt: Prompt = { text: primaryMeaning(item), lang: 'en', hint: wordHint(item, 'meaning') };
    return this.choice(item, 'meaning', prompt, written(item), 'ja', wrong);
  }
  /** One of the word's own sentences with the word missing: pick it. */
  sentenceFill(item: Item): Exercise | null {
    const asks = (this.ctx.sentences?.(item) ?? []).flatMap((s) => { const blank = s.c.findIndex((c) => c.main && c.wrong?.length); return blank < 0 ? [] : [{ s, blank }]; });
    if (item.kind !== 'word' || !asks.length) return null;
    const { s, blank } = asks[Math.floor(this.rng() * asks.length)]!;
    const { f, r, wrong } = s.c[blank]!;
    const right = { f, r };
    const options = shuffle([right, ...wrong!], this.rng);
    return { type: 'grammar-fill', key: this.key('grammar-fill', item.id), cardId: cardId(item.id, 'meaning'), itemId: item.id, facet: 'meaning', sentence: s, blank, options, answer: options.indexOf(right), why: '' };
  }
  readingChoice(item: Item): Exercise | null {
    const correct = displayReading(item);
    if (!correct) return null;
    const mine = new Set([...acceptedReadings(item), ...otherReadings(item)].map(normReading));
    const wrong = this.distractors(item, displayReading, normReading, mine, (c) => {
      const theirs = [...acceptedReadings(c), ...otherReadings(c)].map(normReading);
      return theirs.some((r) => mine.has(r));
    });
    return this.choice(item, 'reading', writtenPrompt(item, 'reading', false), correct, 'ja', wrong);
  }
  readingTyping(item: Item): Exercise | null {
    if (item.kind === 'kana' || !facetsFor(item).includes('reading')) return null;
    return {
      type: 'reading', key: this.key('reading', item.id), cardId: cardId(item.id, 'reading'), itemId: item.id, facet: 'reading',
      prompt: writtenPrompt(item, 'reading', false), script: readingScript(item),
      accepted: acceptedReadings(item), other: otherReadings(item),
    };
  }
  meaningTyping(item: Item): Exercise | null {
    if (item.kind === 'kana') return null;
    return {
      type: 'meaning', key: this.key('meaning', item.id), cardId: cardId(item.id, 'meaning'), itemId: item.id, facet: 'meaning',
      prompt: writtenPrompt(item, 'meaning', true), accepted: meaningList(item),
    };
  }
  kanaToRomajiChoice(item: Item): Exercise | null {
    if (item.kind !== 'kana') return null;
    const mine = new Set([item.data.romaji, ...item.data.alt]);
    const wrong = this.distractors(item, (c) => (c.kind === 'kana' ? c.data.romaji : null), (s) => s, mine);
    const prompt: Prompt = { text: item.data.char, lang: 'ja', hint: scriptHint(item) };
    return this.choice(item, 'recognize', prompt, item.data.romaji, 'romaji', wrong);
  }
  romajiToKanaChoice(item: Item): Exercise | null {
    if (item.kind !== 'kana') return null;
    const mine = new Set([item.data.romaji, ...item.data.alt]);
    const wrong = this.distractors(item, written, (s) => s, [item.data.char],
      (c) => c.kind === 'kana' && (mine.has(c.data.romaji) || c.data.alt.some((a) => mine.has(a))));
    const prompt: Prompt = { text: item.data.romaji, lang: 'romaji', hint: scriptHint(item) };
    return this.choice(item, 'recognize', prompt, item.data.char, 'ja', wrong);
  }
  romajiTyping(item: Item): Exercise | null {
    if (item.kind !== 'kana') return null;
    return {
      type: 'romaji', key: this.key('romaji', item.id), cardId: cardId(item.id, 'recognize'), itemId: item.id, facet: 'recognize',
      prompt: { text: item.data.char, lang: 'ja', hint: scriptHint(item) },
    };
  }
  /** Can this item be asked as a listening question (spoken, then answered)? Words with a reading, and kana. */
  canListen(item: Item): boolean {
    if (item.kind === 'kana') return true;
    return item.kind === 'word' && !item.data.affix && !!item.data.reading;
  }
  /** Hear the item, pick its written form. Wrong options never sound the same (no homophones). cardId/facet copied from the question it replaces. */
  listenChoice(item: Item, cardRef: { cardId: string | null; facet: Facet | null }): Exercise | null {
    if (!this.canListen(item)) return null;
    const mine = new Set(item.kind === 'word' ? [...acceptedReadings(item), item.data.reading].map(normReading) : []);
    const cands = shuffle(this.ctx.pool(item).filter((c) => c.id !== item.id && c.kind === item.kind && this.canListen(c)), this.rng);
    const seen = new Set([written(item)]);
    const wrong: Item[] = [];
    for (const c of cands) {
      if (wrong.length >= 3) break;
      if (seen.has(written(c))) continue;
      if (c.kind === 'word' && [...acceptedReadings(c), c.data.reading].some((r) => mine.has(normReading(r)))) continue;
      if (c.kind === 'kana' && item.kind === 'kana' && (c.data.script !== item.data.script || c.data.romaji === item.data.romaji)) continue;
      seen.add(written(c));
      wrong.push(c);
    }
    if (!wrong.length) return null;
    const all = shuffle([item, ...wrong], this.rng);
    const answer = all.findIndex((i) => i.id === item.id);
    const romajiOf = (i: Item) => (i.kind === 'word' ? romajiOfKana(i.data.reading) : '');
    return {
      type: 'listen-choice', key: this.key('listen-choice', item.id), cardId: cardRef.cardId, itemId: item.id, facet: cardRef.facet,
      audio: spokenText(item), options: all.map(written), answer,
      ...(item.kind === 'word' ? { optionRomaji: all.map(romajiOf) } : {}),
    };
  }
  /** Hear a word, type its reading. Same accepted readings as reading typing. */
  listenType(item: Item, cardRef: { cardId: string | null; facet: Facet | null }): Exercise | null {
    if (item.kind !== 'word' || !this.canListen(item)) return null;
    return {
      type: 'listen-type', key: this.key('listen-type', item.id), cardId: cardRef.cardId, itemId: item.id, facet: cardRef.facet,
      audio: spokenText(item), script: readingScript(item), accepted: acceptedReadings(item), other: [],
    };
  }
  /** Can this item be written? Single kana characters and kanji, when stroke data is available. */
  canWrite(item: Item): boolean {
    if (item.kind !== 'kana' && item.kind !== 'kanji') return false;
    if (item.kind === 'kana' && [...item.data.char].length !== 1) return false;
    return !!this.ctx.strokes?.(item)?.length;
  }
  /** Draw the character from its sound / meaning, stroke by stroke. cardRef: the write card (lessons, reviews), else practice (no card). */
  writeExercise(item: Item, cardRef: { cardId: string | null; facet: Facet | null } = { cardId: null, facet: null }, mode: WriteMode = 'stroke'): Exercise | null {
    if (!this.canWrite(item)) return null;
    const strokes = this.ctx.strokes!(item)!;
    const base = { type: 'write' as const, key: this.key('write', item.id), cardId: cardRef.cardId, itemId: item.id, facet: cardRef.facet, strokes, mode };
    if (item.kind === 'kana') {
      return { ...base, char: item.data.char, prompt: { text: item.data.romaji, lang: 'romaji', hint: scriptHint(item) } };
    }
    if (item.kind !== 'kanji') return null;
    const reading = displayReading(item);
    return { ...base, char: item.data.char, prompt: { text: primaryMeaning(item), lang: 'en', hint: 'meaning' }, ...(reading ? { reading } : {}) };
  }
  intro(item: Item): Exercise {
    return { type: 'intro', key: this.key('intro', item.id), cardId: null, itemId: item.id, facet: null };
  }
  /** Match up to 5 items (of one kind) as pairs. */
  match(items: Item[]): Exercise | null {
    const pairs: { itemId: string; left: string; right: string }[] = [];
    const lefts = new Set<string>();
    const rights = new Set<string>();
    for (const it of items) {
      if (pairs.length >= 5) break;
      const left = written(it);
      const right = primaryMeaning(it);
      const rk = it.kind === 'kana' ? right : normMeaning(right);
      if (!left || !right || lefts.has(left) || rights.has(rk)) continue;
      lefts.add(left);
      rights.add(rk);
      pairs.push({ itemId: it.id, left, right });
    }
    if (pairs.length < 2) return null;
    return { type: 'match', key: this.key('match', pairs[0].itemId), cardId: null, itemId: pairs[0].itemId, facet: null, pairs };
  }

  choiceVariants(item: Item): (() => Exercise | null)[] {
    if (item.kind === 'kana') return [() => this.kanaToRomajiChoice(item), () => this.romajiToKanaChoice(item)];
    const v = [() => this.meaningChoice(item), () => this.reverseChoice(item)];
    if (facetsFor(item).includes('reading')) v.push(() => this.readingChoice(item));
    return v;
  }
  typingVariants(item: Item): (() => Exercise | null)[] {
    if (item.kind === 'kana') return [() => this.romajiTyping(item)];
    return facetsFor(item).includes('reading') ? [() => this.readingTyping(item)] : [() => this.meaningTyping(item)];
  }
}

function sharesMeaning(c: Item, mine: Set<string>): boolean {
  return [...meaningNorms(c)].some((m) => mine.has(m));
}

/** Round-robin over per-item thunk lists until `count` exercises are produced. */
function takeRoundRobin(lists: (() => Exercise | null)[][], count: number): Exercise[] {
  const out: Exercise[] = [];
  const idx = lists.map(() => 0);
  let progressed = true;
  while (out.length < count && progressed) {
    progressed = false;
    for (let i = 0; i < lists.length && out.length < count; i++) {
      while (idx[i] < lists[i].length) {
        const ex = lists[i][idx[i]++]();
        if (ex) { out.push(ex); progressed = true; break }
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------- public builders

const LESSON_SIZE = 12;

/** Lesson: intro cards for newItemIds, then ~12 exercises from choice to typing; for kana: kana->romaji choice,
 *  romaji->kana choice, romaji typing; kanji: meaning choice, reading choice, reading typing, reverse meaning, match;
 *  words: same, kana-only words / affixes meaning only. Items missed are re-asked by the player (not here). */
export function buildLesson(lesson: Lesson, ctx: SessionContext, rng: Rng): Exercise[] {
  const b = new Builder(ctx, rng);
  const out: Exercise[] = [];
  const seenIntro = new Set<string>();
  for (const id of lesson.newItemIds) {
    const it = ctx.getItem(id);
    if (it && !seenIntro.has(id)) { seenIntro.add(id); out.push(b.intro(it)) }
  }
  const ids = [...new Set([...lesson.newItemIds, ...lesson.itemIds])];
  const items = shuffle(ids.map((id) => ctx.getItem(id)).filter((i): i is Item => !!i), rng);
  if (items.length === 0) return out;
  if (lesson.kind === 'grammar') return new GrammarBuilder((i) => ctx.pool(i), rng).lesson(ids.map((id) => ctx.getItem(id)).filter((i) => !!i).filter(isGrammar));

  // match groups (one kind each, up to 5 items)
  const matches: Exercise[] = [];
  for (const kind of ['kana', 'kanji', 'word'] as const) {
    const ofKind = items.filter((i) => i.kind === kind);
    for (let i = 0; i < ofKind.length && matches.length < 2; i += 5) {
      const m = b.match(ofKind.slice(i, i + 5));
      if (m) matches.push(m);
    }
  }
  const typingLists = items.map((it) => shuffle(b.typingVariants(it), rng));
  const choiceLists = items.map((it) => shuffle(b.choiceVariants(it), rng));
  const maxTyping = Math.max(2, Math.round((LESSON_SIZE - matches.length) * 0.35));
  const typing = takeRoundRobin(typingLists, maxTyping);
  const choices = takeRoundRobin(choiceLists, LESSON_SIZE - matches.length - typing.length);
  // fewer choices than needed: top up with more typing
  const extraTyping = choices.length < LESSON_SIZE - matches.length - typing.length
    ? takeRoundRobin(typingLists, LESSON_SIZE - matches.length - typing.length - choices.length)
    : [];
  // One writing exercise per new kana or kanji, after the choices and before typing. It carries the item's write card id,
  // so finishing the lesson creates that card (completeLesson).
  const writes = ctx.strokes && ctx.writing !== false
    ? lesson.newItemIds.map((id) => ctx.getItem(id)).filter((i): i is Item => !!i).map((i) => b.writeExercise(i, writeRef(i))).filter((e): e is Exercise => !!e)
    : [];
  out.push(...mixListening([...choices], b), ...matches, ...writes, ...mixListening([...typing, ...extraTyping], b));
  return out;
}

/** The write card an item's writing exercise belongs to (null for items that cannot have one). */
function writeRef(item: Item): { cardId: string | null; facet: Facet | null } {
  return hasWriteFacet(item) ? { cardId: cardId(item.id, 'write'), facet: 'write' } : { cardId: null, facet: null };
}

/** Review question for one card: choice at stage <= 1, reading typing from stage 2 (reading facet),
 *  meaning typing from stage 3 (meaning facet; before that, sometimes the word missing from a sentence), kana: choice at 1, romaji typing from 2.
 *  A write card is always a write exercise (checked stroke by stroke, with the tries left shown); null when writing is off or there are no strokes. */
export function buildReviewExercise(card: Card, ctx: SessionContext, rng: Rng): Exercise | null {
  const b = new Builder(ctx, rng);
  if (card.facet === 'write') {
    const item = ctx.getItem(card.itemId);
    if (!item || !hasWriteFacet(item) || ctx.writing === false) return null;
    const ex = b.writeExercise(item, { cardId: card.id, facet: 'write' });
    return ex?.type === 'write' ? { ...ex, tries: (ctx.writeTries ?? DEFAULT_WRITE_TRIES)[item.kind === 'kana' ? 'kana' : 'kanji'] } : null;
  }
  const ex = buildPlainReview(card, ctx, rng);
  if (!ex) return null;
  return mixListening([ex], b)[0]!;
}

function buildPlainReview(card: Card, ctx: SessionContext, rng: Rng): Exercise | null {
  const item = ctx.getItem(card.itemId);
  if (!item || !facetsFor(item).includes(card.facet)) return null;
  if (isGrammar(item)) return new GrammarBuilder((i) => ctx.pool(i), rng).review(item, card.stage);
  const b = new Builder(ctx, rng);
  const flip = rng() < 0.5;
  if (item.kind === 'kana') {
    if (card.stage >= 2) return b.romajiTyping(item);
    return (flip ? b.romajiToKanaChoice(item) : b.kanaToRomajiChoice(item)) ?? b.kanaToRomajiChoice(item);
  }
  if (card.facet === 'reading') {
    return card.stage >= 2 ? b.readingTyping(item) : b.readingChoice(item);
  }
  if (card.stage >= 3) return b.meaningTyping(item);
  if (ctx.sentences?.(item)?.length && rng() < SENTENCE_RATE) {
    const fill = b.sentenceFill(item);
    if (fill) return fill;
  }
  return (flip ? b.reverseChoice(item) : b.meaningChoice(item)) ?? b.meaningChoice(item);
}

/** 3-question mini lesson for one item (vocab of the day "Add", bank items). */
export function buildMiniLesson(item: Item, ctx: SessionContext, rng: Rng): Exercise[] {
  const b = new Builder(ctx, rng);
  const out: Exercise[] = [b.intro(item)];
  let thunks: (() => Exercise | null)[];
  if (item.kind === 'kana') {
    thunks = [() => b.kanaToRomajiChoice(item), () => b.romajiToKanaChoice(item), () => b.romajiTyping(item)];
  } else if (facetsFor(item).includes('reading')) {
    thunks = [() => b.meaningChoice(item), () => b.readingChoice(item), () => b.readingTyping(item)];
  } else {
    thunks = [() => b.meaningChoice(item), () => b.reverseChoice(item), () => b.meaningTyping(item)];
  }
  for (const t of thunks) {
    const ex = t();
    if (ex) out.push(ex);
  }
  // keep three questions when a choice could not be built (small pool)
  const typing = b.typingVariants(item)[0]();
  if (out.length < 4 && typing && !out.some((e) => e.type === typing.type)) out.push(typing);
  if (ctx.writing !== false) {
    const w = b.writeExercise(item, writeRef(item));
    const last = out[out.length - 1];
    if (w) out.splice(last && (last.type === 'reading' || last.type === 'meaning' || last.type === 'romaji') ? out.length - 1 : out.length, 0, w);
  }
  return out;
}

/** Level test: 30 questions sampled across a level's kanji and words. Pass = 80%. */
export function buildLevelTest(items: Item[], ctx: SessionContext, rng: Rng): Exercise[] {
  const b = new Builder(ctx, rng);
  const pool = shuffle(items, rng);
  if (pool.length === 0) return [];
  const out: Exercise[] = [];
  const total = 30;
  for (let i = 0; i < total * 3 && out.length < total; i++) {
    const item = pool[i % pool.length];
    const round = Math.floor(i / pool.length);
    const typingTurn = out.length % 2 === 1;
    const variants = typingTurn
      ? [...b.typingVariants(item), ...(item.kind === 'kana' ? [] : [() => b.meaningTyping(item)])]
      : b.choiceVariants(item);
    const ex = variants[round % variants.length]() ?? variants.map((v) => v()).find(Boolean) ?? null;
    if (ex) out.push(ex);
  }
  return shuffle(out, rng);
}

/** Typing-only practice: `count` random items, each asked as reading typing or meaning typing (kana: romaji typing).
 *  Never touches SRS; the caller decides what to do with the answers. */
/** mode: which questions to ask. 'reading' skips items with no reading to type (kana-only words). */
export function buildTypingChallenge(items: Item[], ctx: SessionContext, rng: Rng, count = 15, mode: 'mixed' | 'reading' | 'meaning' = 'mixed'): Exercise[] {
  const b = new Builder(ctx, rng);
  const out: Exercise[] = [];
  for (const item of shuffle(items.filter((i) => !isGrammar(i)), rng)) {
    if (out.length >= count) break;
    const variants: (() => Exercise | null)[] =
      item.kind === 'kana'
        ? [() => b.romajiTyping(item)]
        : facetsFor(item).filter((f) => mode === 'mixed' || f === mode).map((f) => (f === 'reading' ? () => b.readingTyping(item) : () => b.meaningTyping(item)));
    if (!variants.length) continue;
    const first = Math.floor(rng() * variants.length);
    const ex = variants[first]() ?? variants.map((v) => v()).find(Boolean) ?? null;
    if (ex) out.push(ex);
  }
  return out;
}

/** Writing game: `count` random kana and kanji, each drawn stroke by stroke. Never touches SRS; ignores the Settings toggle. */
export function buildWritingChallenge(items: Item[], ctx: SessionContext, rng: Rng, count = 10, repeat = 1, mode: WriteMode = 'stroke'): Exercise[] {
  const b = new Builder(ctx, rng);
  const out: Exercise[] = [];
  for (const item of shuffle(items, rng)) {
    if (out.length >= count) break;
    for (let i = 0; i < repeat; i++) {
      const ex = b.writeExercise(item, undefined, mode);
      if (ex) out.push(ex);
    }
  }
  return out;
}

/** Harder practice for weak items: each item asked up to 3 ways, typing-heavy, in rounds (all items once, then again).
 *  Round 1: meaning -> written choice. Round 2: type the reading. Round 3: write it (kana, kanji). Round 4: type the meaning. A match round sits
 *  between rounds 1 and 2. Kana: romaji -> kana choice, then romaji typing. Never touches SRS. */
export function buildWeakPractice(all: Item[], ctx: SessionContext, rng: Rng): Exercise[] {
  const b = new Builder(ctx, rng);
  const grammar = new GrammarBuilder((i) => ctx.pool(i), rng).practice(all.filter(isGrammar));
  const items = all.filter((i) => !isGrammar(i));
  // Recap first: each item's study card again (meaning, readings, words), with an "I got it" button.
  const out: Exercise[] = items.map((it) => ({ ...b.intro(it), gotIt: true }) as Exercise);
  const rounds: (((it: Item) => Exercise | null))[] = [
    (it) => (it.kind === 'kana' ? b.romajiToKanaChoice(it) : b.reverseChoice(it) ?? b.meaningChoice(it)),
    (it) => (it.kind === 'kana' ? b.romajiTyping(it) : b.readingTyping(it) ?? b.meaningTyping(it)),
    (it) => (ctx.writing === false ? null : b.writeExercise(it)),
    (it) => (it.kind === 'kana' ? null : facetsFor(it).includes('reading') ? b.meaningTyping(it) : null),
    // Harder kanji questions: where it shows up, its Chinese reading, and what its words mean.
    (it) => kanjiWordUse(b, ctx, it),
    (it) => kanjiOnReading(b, it),
    (it) => kanjiWordMeaning(b, ctx, it),
  ];
  rounds.forEach((make, i) => {
    for (const it of shuffle(items, rng)) {
      const ex = make(it);
      if (ex) out.push(ex);
    }
    if (i === 0) {
      const m = b.match(shuffle(items, rng));
      if (m) out.push(m);
    }
  });
  return [...mixListening(out, b), ...grammar];
}

// ---------------------------------------------------------------- harder kanji questions (weak-item practice)

function kanjiWords(ctx: SessionContext, k: Item): Extract<Item, { kind: 'word' }>[] {
  if (k.kind !== 'kanji') return [];
  return k.data.wordIds.map((id) => ctx.getItem(id)).filter((w): w is Extract<Item, { kind: 'word' }> => w?.kind === 'word' && w.data.written.includes(k.data.char));
}
const wordNote = (w: Extract<Item, { kind: 'word' }>): AnswerNote => ({ ja: w.data.written, reading: w.data.reading, en: primaryMeaning(w) });
function askChoice(b: Builder, it: Item, prompt: Prompt, ask: string, correct: string, wrong: string[], optionLang: Lang, romajiOptions = false, note?: AnswerNote): Exercise | null {
  const opts = [...new Set(wrong.filter((w) => w !== correct))].slice(0, 3);
  if (opts.length < 2) return null;
  const options = shuffle([correct, ...opts], b.rng);
  return { type: 'choice', key: b.key('choice', it.id), cardId: null, itemId: it.id, facet: null, prompt, options, optionLang, answer: options.indexOf(correct), ask, romajiOptions, ...(note ? { note } : {}) };
}
/** "Which word uses 日?": one of its words vs words of other kanji that don't contain it. */
function kanjiWordUse(b: Builder, ctx: SessionContext, it: Item): Exercise | null {
  if (it.kind !== 'kanji') return null;
  const mine = kanjiWords(ctx, it);
  if (!mine.length) return null;
  const right = mine[Math.floor(b.rng() * mine.length)]!;
  const others = shuffle(ctx.pool(it).filter((c) => c.id !== it.id), b.rng).flatMap((c) => kanjiWords(ctx, c)).map((w) => w.data.written).filter((w) => !w.includes(it.data.char));
  return askChoice(b, it, { text: it.data.char, lang: 'ja', hint: it.data.primaryMeaning }, `Which word uses ${it.data.char}?`, right.data.written, others, 'ja', false, wordNote(right));
}
/** "Chinese reading (on) of 日?": its on reading vs other kanji's on readings. */
function kanjiOnReading(b: Builder, it: Item): Exercise | null {
  if (it.kind !== 'kanji' || !it.data.on.length) return null;
  const mine = new Set(it.data.on);
  // Prefer the on reading your words actually use (日: ニチ, not ジツ).
  const right = it.data.on.find((o) => it.data.quizReadings.includes(toHiragana(o))) ?? it.data.on[0]!;
  const others = shuffle(b.ctx.pool(it).filter((c) => c.id !== it.id), b.rng).flatMap((c) => (c.kind === 'kanji' ? c.data.on : [])).filter((o) => !mine.has(o));
  return askChoice(b, it, { text: it.data.char, lang: 'ja' }, 'Which is its Chinese reading (on)?', right, others, 'ja', true);
}
/** "日 appears in 毎日. What does 毎日 mean?" */
function kanjiWordMeaning(b: Builder, ctx: SessionContext, it: Item): Exercise | null {
  if (it.kind !== 'kanji') return null;
  const mine = kanjiWords(ctx, it).filter((w) => w.data.written !== it.data.char);
  if (!mine.length) return null;
  const w = mine[Math.floor(b.rng() * mine.length)]!;
  const right = primaryMeaning(w);
  const norms = meaningNorms(w);
  const others = shuffle(ctx.pool(w).filter((c) => c.id !== w.id && c.kind === 'word'), b.rng).map(primaryMeaning).filter((m) => m && !norms.has(normMeaning(m)));
  return askChoice(b, it, { text: w.data.written, lang: 'ja', furigana: w.data.furigana, hint: `uses ${it.data.char}` }, `What does this word with ${it.data.char} mean?`, right, others, 'en', false, wordNote(w));
}

/** Building blocks and sound part of a kanji (content/kanji-parts.json), as the kanji card shows them. */
export interface CardParts { parts: { c: string; m: string; role?: 'meaning' | 'sound' }[]; sound: { c: string; reading: string } | null }
const partsLabel = (p: CardParts) => p.parts.map((x) => x.c).join(' + ');

/** "Which is its Japanese reading (kun)?": its kun reading vs other kanji's kun readings. */
function kanjiKunReading(b: Builder, it: Item): Exercise | null {
  if (it.kind !== 'kanji' || !it.data.kun.length) return null;
  const clean = (r: string) => r.replace(/^-|-$/g, '').replace(/\./g, '');
  const mine = new Set(it.data.kun.map(clean));
  const quiz = new Set(it.data.quizReadings.map(clean));
  const plain = it.data.kun.filter((k) => !k.startsWith('-') && !k.endsWith('-')).map(clean);
  const right = it.data.kun.map(clean).find((k) => quiz.has(k)) ?? plain[0] ?? clean(it.data.kun[0]!);
  const others = shuffle(b.ctx.pool(it).filter((c) => c.id !== it.id), b.rng).flatMap((c) => (c.kind === 'kanji' ? c.data.kun.map(clean) : [])).filter((k) => k && !mine.has(k));
  return askChoice(b, it, { text: it.data.char, lang: 'ja' }, 'Which is its Japanese reading (kun)?', right, others, 'ja', true);
}
/** "Which building blocks make 晴?": 日 + 青 vs other kanji's blocks. */
function kanjiBlocks(b: Builder, it: Item, parts: Record<string, CardParts>): Exercise | null {
  if (it.kind !== 'kanji') return null;
  const p = parts[it.data.char];
  if (!p || p.parts.length < 2) return null;
  const right = partsLabel(p);
  const others = shuffle(b.ctx.pool(it).filter((c) => c.id !== it.id), b.rng).map((c) => (c.kind === 'kanji' && (parts[c.data.char]?.parts.length ?? 0) >= 2 ? partsLabel(parts[c.data.char]!) : '')).filter(Boolean);
  return askChoice(b, it, { text: it.data.char, lang: 'ja', hint: it.data.primaryMeaning }, `Which building blocks make ${it.data.char}?`, right, others, 'ja', false, { ja: it.data.char, en: p.parts.map((x) => `${x.c} ${x.m}`.trim()).join(' + ') });
}
/** "Which part gives 晴 its sound (セイ)?": the sound part vs its other parts and other blocks. */
function kanjiSoundPart(b: Builder, it: Item, parts: Record<string, CardParts>): Exercise | null {
  if (it.kind !== 'kanji') return null;
  const p = parts[it.data.char];
  if (!p?.sound) return null;
  const right = p.sound.c;
  const others = [...p.parts.map((x) => x.c), ...shuffle(b.ctx.pool(it), b.rng).flatMap((c) => (c.kind === 'kanji' ? parts[c.data.char]?.parts.map((x) => x.c) ?? [] : []))].filter((c) => c !== right && c !== it.data.char);
  return askChoice(b, it, { text: it.data.char, lang: 'ja', hint: 'reading' }, `Which part gives ${it.data.char} its sound (${p.sound.reading})?`, right, others, 'ja', false, { ja: right, reading: p.sound.reading, en: `${right} gives ${it.data.char} its sound` });
}

/** Everything on one kanji's card as questions: the card first, then (shuffled) meaning and reading typing, its kun
 *  and on readings, its building blocks and sound part, a word that uses it, what one of its words means, and typing
 *  that word's reading. Practice only: no SRS cards. */
export function kanjiCardQuestions(it: Item, ctx: SessionContext, rng: Rng, parts: Record<string, CardParts>): Exercise[] {
  if (it.kind !== 'kanji') return [];
  const b = new Builder(ctx, rng);
  const words = kanjiWords(ctx, it).filter((w) => w.data.written !== it.data.char && facetsFor(w).includes('reading'));
  const word = words.length ? words[Math.floor(rng() * words.length)]! : null;
  const qs = [
    b.meaningTyping(it), b.readingTyping(it), kanjiKunReading(b, it), kanjiOnReading(b, it),
    kanjiBlocks(b, it, parts), kanjiSoundPart(b, it, parts), kanjiWordUse(b, ctx, it), kanjiWordMeaning(b, ctx, it),
    word ? b.readingTyping(word) : null,
  ].filter((e): e is Exercise => !!e).map((e) => ({ ...e, cardId: `practice:${e.key}` }) as Exercise); // counted in accuracy, never saved
  return [{ ...b.intro(it), title: 'Study the card' } as Exercise, ...shuffle(qs, rng)];
}

/** Whole-card quiz over several kanji, one card after another, until about `count` questions. */
export function buildKanjiCardQuiz(items: Item[], ctx: SessionContext, rng: Rng, parts: Record<string, CardParts>, count = 24): Exercise[] {
  const out: Exercise[] = [];
  for (const it of shuffle(items.filter((i) => i.kind === 'kanji'), rng)) {
    if (out.length >= count) break;
    out.push(...kanjiCardQuestions(it, ctx, rng, parts));
  }
  return out;
}
