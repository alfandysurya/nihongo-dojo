// Grammar questions: fill in the blank, put the words in order, pick the meaning. Pure, like session.ts.
import type { GrammarPattern, GrammarSentence } from '../content/types';
import type { Exercise } from './exercise';
import type { Item } from './model';
import type { Rng } from './rng';
import { shuffle } from './rng';
import { cardId } from './srs';

export type GrammarItem = Extract<Item, { kind: 'grammar' }>;
export const isGrammar = (i: Item): i is GrammarItem => i.kind === 'grammar';

/** Questions per pattern in a lesson. */
const PER_PATTERN = 4;

/** The tip's first sentence: enough to say why an answer is right. */
export function grammarWhy(p: GrammarPattern): string {
  return /^.*?[.!?](?= [A-Zぁ-んァ-ヶ一-鿿]|$)/.exec(p.tip)?.[0] ?? p.tip;
}

export class GrammarBuilder {
  private n = 0;
  private rng: Rng;
  /** Other patterns of the level: their sentences are the wrong meanings. */
  private pool: (item: Item) => Item[];
  constructor(pool: (item: Item) => Item[], rng: Rng) { this.pool = pool; this.rng = rng; }

  private base(it: GrammarItem, type: string) {
    return { key: `${type}:${it.id}:g${this.n++}`, cardId: cardId(it.id, 'meaning'), itemId: it.id, facet: 'meaning' as const };
  }

  intro(it: GrammarItem): Exercise {
    return { type: 'grammar-intro', ...this.base(it, 'grammar-intro'), cardId: null, facet: null, pattern: it.data };
  }

  fill(it: GrammarItem, s: GrammarSentence): Exercise | null {
    const blanks = s.c.flatMap((c, i) => (c.wrong ? [i] : []));
    if (!blanks.length) return null;
    const blank = blanks[Math.floor(this.rng() * blanks.length)]!;
    const { f, r, wrong } = s.c[blank]!;
    const right = { f, r };
    const options = shuffle([right, ...wrong!], this.rng);
    return { type: 'grammar-fill', ...this.base(it, 'grammar-fill'), sentence: s, blank, options, answer: options.indexOf(right), why: grammarWhy(it.data) };
  }

  order(it: GrammarItem, s: GrammarSentence): Exercise | null {
    if (!s.order) return null;
    const start = s.c.map((_, i) => i);
    let tiles = shuffle(start, this.rng);
    if (tiles.every((t, i) => t === i)) tiles = [...start.slice(1), 0]; // never hand over the answer
    return { type: 'grammar-order', ...this.base(it, 'grammar-order'), sentence: s, tiles };
  }

  meaning(it: GrammarItem, s: GrammarSentence): Exercise | null {
    // The pattern's own other sentences first, then others.
    const own = shuffle(it.data.s, this.rng).map((x) => x.en);
    const others = shuffle(this.pool(it).filter(isGrammar), this.rng).slice(0, 6).map((p) => p.data.s[0]!.en);
    const wrong = [...new Set([...own, ...others])].filter((en) => en !== s.en).slice(0, 2);
    if (wrong.length < 2) return null;
    const options = shuffle([s.en, ...wrong], this.rng);
    return { type: 'grammar-meaning', ...this.base(it, 'grammar-meaning'), sentence: s, options, answer: options.indexOf(s.en) };
  }

  /** The first question of the wanted kinds that one of the sentences allows; kinds in order of preference. */
  ask(it: GrammarItem, kinds: ('fill' | 'order' | 'meaning')[], sentences: GrammarSentence[] = shuffle(it.data.s, this.rng)): Exercise | null {
    for (const kind of kinds) {
      for (const s of sentences) {
        const ex = this[kind](it, s);
        if (ex) return ex;
      }
    }
    return null;
  }

  /** Each new pattern is followed at once by an easy question on a sentence from its card; then everything is mixed. */
  lesson(items: GrammarItem[]): Exercise[] {
    const out: Exercise[] = [];
    const rounds: Exercise[][] = Array.from({ length: PER_PATTERN - 1 }, () => []);
    for (const it of items) {
      const shown = it.data.s.slice(0, 2), fresh = [...it.data.s.slice(2), ...shown];
      out.push(this.intro(it));
      const first = this.ask(it, ['fill', 'meaning'], shown);
      if (first) out.push(first);
      const used = first && first.type === 'grammar-fill' ? first.sentence : null;
      const rest = [
        this.ask(it, ['meaning'], fresh),
        this.ask(it, ['fill', 'order', 'meaning'], fresh.filter((s) => s !== used)),
        this.ask(it, ['order', 'fill', 'meaning'], [...fresh].reverse()),
      ];
      rest.forEach((ex, i) => { if (ex) rounds[i]!.push(ex); });
    }
    return [...out, ...rounds.flatMap((r) => shuffle(r, this.rng))];
  }

  /** One review question: pick an answer while the pattern is new, build sentences once it holds. */
  review(it: GrammarItem, stage: number): Exercise | null {
    const flip = this.rng() < 0.5;
    if (stage <= 1) return this.ask(it, flip ? ['fill', 'meaning'] : ['meaning', 'fill']);
    return this.ask(it, flip ? ['order', 'fill'] : ['fill', 'order']);
  }

  /** "Practice these": the cards again, then each pattern three ways. */
  practice(items: GrammarItem[]): Exercise[] {
    const kinds = [['meaning', 'fill'], ['fill', 'meaning'], ['order', 'fill']] as const;
    return [...items.map((it) => this.intro(it)), ...kinds.flatMap((k) => shuffle(items, this.rng).flatMap((it) => this.ask(it, [...k]) ?? []))];
  }
}
