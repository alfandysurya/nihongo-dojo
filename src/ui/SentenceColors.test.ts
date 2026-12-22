import { expect, it } from 'vitest';
import type { ExampleSentence } from '../content/load';
import { sentenceSpans } from './SentenceColors';

// 新しい本を読む。 = I read a new book.
const s: ExampleSentence = {
  f: [['新', 'あたら'], ['しい'], ['本', 'ほん'], ['を'], ['読', 'よ'], ['む。']], r: 'Atarashii hon o yomu.', en: 'I read a new book.',
  a: [[0, 3, 0, 9, 9, 12], [3, 4, 10, 13, 13, 17], [5, 7, 16, 20, 2, 6]],
  g: [[0, 3, 0, 9, 'a'], [4, 5, 14, 15, 'p'], [5, 7, 16, 20, 'v']],
};
const seen = (text: string, spans: ReturnType<typeof sentenceSpans>['ja']) => spans.map((x) => `${x.type ?? '-'}${x.box ? '□' : ''} ${text.slice(x.a, x.b)}`);

it('gives a word type the same colour in all three lines, and leaves nouns plain', () => {
  const sp = sentenceSpans(s);
  expect(seen('新しい本を読む。', sp.ja)).toEqual(['a 新しい', 'p を', 'v 読む']);
  expect(seen(s.r!, sp.r)).toEqual(['a Atarashii', 'p o', 'v yomu']);
  expect(seen(s.en, sp.en)).toEqual(['v read', 'a new']);
});

it('boxes the word being studied, which keeps its colour', () => {
  expect(seen(s.en, sentenceSpans(s, 5).en)).toEqual(['v□ read', 'a new']);
  expect(seen(s.en, sentenceSpans(s, 3).en)).toEqual(['v read', 'a new', '-□ book']);
});

it('cuts a boxed phrase where the colour changes', () => {
  const sp = sentenceSpans({ ...s, a: [[3, 7, 10, 20, 2, 6]] }, 3);
  expect(seen('新しい本を読む。', sp.ja)).toEqual(['a 新しい', '-□ 本', 'p□ を', 'v□ 読む']);
});
