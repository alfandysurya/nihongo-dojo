// Practice exams in the format of the real JLPT: parts, timing, answers and an honest estimate. Pure functions.
import { romaji } from './romaji';
import { hashString, makeRng, shuffle } from './rng';

export type ExamLevel = 'n5';
export type ExamPartId = 'vocab' | 'grammar' | 'listening';
export type QuestionType = 'kanji' | 'spelling' | 'context' | 'paraphrase' | 'form' | 'order' | 'text' | 'short' | 'medium' | 'notice';
type Four = [string, string, string, string];

/** Kana with spaces, as on the N5 paper, with romaji and English. ［1］ is a numbered gap. value: right column of a notice. */
export interface PassageLine { ja: string; r: string; en: string; value?: string }
export interface ExamPassage { title?: PassageLine; lines: PassageLine[] }

/** One question as written in src/content/exams. The order the options show in is mixed later. */
interface Source {
  /** Kana with spaces. [水|みず] is the underlined word, ＿＿ the gap to fill, ◇ the four pieces to put in order. */
  ja: string;
  /** Romaji of `ja`. {mizu} is the underlined word, ___ the gap, ◇ the pieces. */
  r: string;
  en: string;
  /** options[0] is the right answer. */
  options: Four;
  /** Romaji of each option, same order. Needed only when optionRomaji gets it wrong (particles inside a phrase). */
  optionsR?: Four;
}
export type ExamQuestionSource =
  /** word: the course word tested: written form, or written/reading when two words share it. */
  | (Source & { type: 'kanji' | 'spelling' | 'context' | 'paraphrase'; word: string })
  | (Source & { type: 'form'; grammar: string })
  /** order: the pieces as they belong. The third one is asked for (★), as the real test mostly does. */
  | (Omit<Source, 'options' | 'optionsR'> & { type: 'order'; grammar: string; order: Four; orderR?: Four })
  | (Pick<Source, 'options' | 'optionsR'> & { type: 'text'; grammar: string; passage: ExamPassage; gap: number })
  | (Source & { type: 'short' | 'medium' | 'notice'; passage: ExamPassage; optionsEn: Four });

export const STAR = 2;
/** A question ready to show. */
export interface ExamQuestion {
  type: QuestionType;
  ja: string;
  r: string;
  en: string;
  options: string[];
  optionsR: string[];
  optionsEn?: string[];
  answer: number;
  word?: string;
  grammar?: string;
  passage?: ExamPassage;
  gap?: number;
  /** The four pieces in the right order. */
  order?: string[];
  orderR?: string[];
}

export interface PartInfo { id: ExamPartId; title: string; questions: number; minutes: number; note?: string }
/** The real N5 since December 2020. */
export const EXAM_PARTS: Record<ExamLevel, PartInfo[]> = {
  n5: [
    { id: 'vocab', title: 'Vocabulary', questions: 21, minutes: 20 },
    { id: 'grammar', title: 'Grammar and reading', questions: 22, minutes: 40 },
    { id: 'listening', title: 'Listening', questions: 24, minutes: 30 },
  ],
};

export const TYPE_INFO: Record<QuestionType, { ask: string; label: string }> = {
  kanji: { ask: 'How is the underlined word read?', label: 'Read the kanji' },
  spelling: { ask: 'How is the underlined word written?', label: 'Pick the right spelling' },
  context: { ask: 'Which word fits the gap?', label: 'Pick the word that fits' },
  paraphrase: { ask: 'Which sentence means about the same?', label: 'Pick the same meaning' },
  form: { ask: 'What fits the gap?', label: 'Fill in the grammar' },
  order: { ask: 'Put the four pieces in order. Which one goes at ★?', label: 'Put the sentence in order' },
  text: { ask: 'What fits the blue gap?', label: 'Fill the gaps in a text' },
  short: { ask: 'Read the text and answer', label: 'Short texts' },
  medium: { ask: 'Read the text and answer', label: 'Longer texts' },
  notice: { ask: 'Find the answer in the notice', label: 'Find facts in a notice' },
};

const PARTICLES: Record<string, string> = { は: 'wa', を: 'o', へ: 'e' };
/** Romaji of a short option: word by word, with は, を and へ on their own read as particles, and です, でした and the か of
 *  ませんか set apart as in the lessons (tabemasen deshita). */
export function optionRomaji(o: string): string {
  return o.split(' ').map((w) => PARTICLES[w] ?? romaji(w).replace(/(?<=.)(desu|deshita)$/, ' $1').replace(/masenka$/, 'masen ka')).join(' ');
}

/** Mixes the options. The same question always gets the same order, so a reopened part and its answers line up. */
export function prepareQuestion(q: ExamQuestionSource): ExamQuestion {
  let options: string[], optionsR: string[], seed: string;
  let { ja, r, en } = { ja: '', r: '', en: '' };
  if (q.type === 'order') {
    const rs = q.orderR ?? q.order.map(optionRomaji);
    const first = [STAR, 0, 1, 3];
    options = first.map((i) => q.order[i]!);
    optionsR = first.map((i) => rs[i]!);
    seed = q.ja;
  } else {
    options = q.options;
    optionsR = q.optionsR ?? q.options.map(optionRomaji);
    seed = q.type === 'text' ? q.passage.lines[0]!.ja + q.gap : q.ja;
  }
  if (q.type === 'text') {
    // Shown with the answers: the sentence of the text that holds this gap.
    const line = q.passage.lines.find((l) => l.ja.includes(`［${q.gap}］`))!;
    ({ ja, r, en } = line);
  } else ({ ja, r, en } = q);
  const mix = shuffle([0, 1, 2, 3], makeRng(hashString(seed + options[0])));
  const put = <T,>(xs: readonly T[]): T[] => mix.map((i) => xs[i]!);
  return {
    type: q.type, ja, r, en, options: put(options), optionsR: put(optionsR), answer: mix.indexOf(0),
    ...('optionsEn' in q ? { optionsEn: put(q.optionsEn) } : {}),
    ...('word' in q ? { word: q.word } : {}),
    ...('grammar' in q ? { grammar: q.grammar } : {}),
    ...('passage' in q ? { passage: q.passage } : {}),
    ...(q.type === 'text' ? { gap: q.gap } : {}),
    ...(q.type === 'order' ? { order: [...q.order], orderR: q.orderR ? [...q.orderR] : q.order.map(optionRomaji) } : {}),
  };
}

/** `ja` split around the underlined word or gap. */
export interface Stem { before: string; target: { written: string; reading: string } | 'gap' | null; after: string }
export function parseStem(ja: string): Stem {
  const m = /\[([^|\]]+)\|([^\]]+)\]/.exec(ja);
  if (m) return { before: ja.slice(0, m.index), target: { written: m[1]!, reading: m[2]! }, after: ja.slice(m.index + m[0].length) };
  const gap = ja.indexOf('＿＿');
  if (gap >= 0) return { before: ja.slice(0, gap), target: 'gap', after: ja.slice(gap + 2) };
  return { before: ja, target: null, after: '' };
}

/** Romaji of the sentence while answering: the underlined kanji's reading stays hidden, because it is the answer. */
export function stemRomaji(q: Pick<ExamQuestion, 'type' | 'r'>): string {
  return q.r.replace(/\{([^}]+)\}/, (_, w: string) => (q.type === 'kanji' ? '___' : w)).replace('◇', '___ ___ ★ ___');
}

const FILL_GAP = /［(\d+)］/g;
/** The finished sentence in romaji: every gap filled with the right answer. fills: answers of all gaps of a text, from 1. */
export function answeredRomaji(q: ExamQuestion, fills: Record<number, string> = {}): string {
  const right = q.optionsR[q.answer]!;
  const s = q.r.replace(/[{}]/g, '').replace('___', right).replace('◇', q.orderR?.join(' ') ?? '')
    .replace(FILL_GAP, (_, n: string) => (Number(n) === q.gap ? right : fills[Number(n)] ?? '___'));
  return s.replace(/^./, (c) => c.toUpperCase()).replace(/([.!?] )([a-z])/g, (_, a: string, c: string) => a + c.toUpperCase());
}

export type Picks = (number | null)[];
export interface PartScore { right: number; total: number; byType: { type: QuestionType; right: number; total: number }[] }
/** Unanswered questions count as wrong, as on the real test. byType is weakest first. */
export function scorePart(questions: ExamQuestion[], picks: Picks): PartScore {
  const by = new Map<QuestionType, { type: QuestionType; right: number; total: number }>();
  let right = 0;
  questions.forEach((q, i) => {
    const row = by.get(q.type) ?? { type: q.type, right: 0, total: 0 };
    row.total++;
    if (picks[i] === q.answer) { row.right++; right++; }
    by.set(q.type, row);
  });
  return { right, total: questions.length, byType: [...by.values()].sort((a, b) => a.right / a.total - b.right / b.total) };
}

/** Our own cautious guess: the real test turns answers into scaled points in a way that is not published. */
export type Band = 'on-track' | 'close' | 'not-yet';
export function bandOf(right: number, total: number): Band {
  const share = total ? right / total : 0;
  return share >= 0.65 ? 'on-track' : share >= 0.5 ? 'close' : 'not-yet';
}

export const examPartKey = (level: ExamLevel, exam: number, part: ExamPartId): string => `exam:${level}:${exam}:${part}`;

/** 125 -> "2:05". */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
