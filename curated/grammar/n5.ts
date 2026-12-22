// N5 grammar patterns, in teaching order. Original wording and sentences. Built into public/content/grammar-n5.json.
import type { GrammarChunk, GrammarPattern, GrammarSentence } from '../../src/domain/grammar.ts';

/** '学生|がくせい' or '食|た べます' style: segments split by spaces, reading after a bar. */
const w = (ja: string, r: string, en?: string): GrammarChunk => ({
  f: ja.split(' ').map((seg) => { const [t, y] = seg.split('|'); return y ? [t!, y] : [t!]; }),
  r,
  ...(en ? { en } : {}),
});
/** A chunk that belongs to the pattern being taught. */
const p = (ja: string, r: string, en?: string): GrammarChunk => ({ ...w(ja, r, en), main: true });
const s = (en: string, ...chunks: GrammarChunk[]): GrammarSentence => ({ en, chunks, end: '。' });

export const N5_GRAMMAR: GrammarPattern[] = [
  {
    id: 'grammar:n5:wa-desu',
    meaning: 'A is B',
    parts: [{ slot: 'A' }, { ja: 'は', r: 'wa' }, { slot: 'B' }, { ja: 'です', r: 'desu' }],
    tip: 'は (wa) marks what you are talking about. It is written ha but said wa. です (desu) makes it polite.',
    examples: [
      s('I am a student.', w('私|わたし', 'watashi', 'I'), p('は', 'wa'), w('学生|がくせい', 'gakusei', 'a student'), p('です', 'desu', 'am')),
      s('This is water.', w('これ', 'kore', 'This'), p('は', 'wa'), w('水|みず', 'mizu', 'water'), p('です', 'desu', 'is')),
    ],
  },
  {
    id: 'grammar:n5:janai-desu',
    meaning: 'A is not B',
    parts: [{ slot: 'A' }, { ja: 'は', r: 'wa' }, { slot: 'B' }, { ja: 'じゃないです', r: 'janai desu' }],
    tip: 'Swap です (desu) for じゃないです (janai desu). The test also uses the formal ではありません (dewa arimasen).',
    examples: [
      s('I am not a teacher.', w('私|わたし', 'watashi', 'I'), w('は', 'wa'), w('先生|せんせい', 'sensei', 'a teacher'), p('じゃないです', 'janai desu', 'am not')),
      s('This is not a dog.', w('これ', 'kore', 'This'), w('は', 'wa'), w('犬|いぬ', 'inu', 'a dog'), p('じゃないです', 'janai desu', 'is not')),
    ],
  },
  {
    id: 'grammar:n5:ka',
    meaning: 'Is A B?',
    parts: [{ slot: 'sentence' }, { ja: 'か', r: 'ka' }],
    tip: 'Add か (ka) to the end to ask a question. The word order stays the same.',
    examples: [
      s('Is this a book?', w('これ', 'kore', 'this'), w('は', 'wa'), w('本|ほん', 'hon', 'a book'), w('です', 'desu', 'Is'), p('か', 'ka', '?')),
      s('Is Tanaka a doctor?', w('田中|たなか さん', 'Tanaka-san', 'Tanaka'), w('は', 'wa'), w('医者|いしゃ', 'isha', 'a doctor'), w('です', 'desu', 'Is'), p('か', 'ka', '?')),
    ],
  },
];
