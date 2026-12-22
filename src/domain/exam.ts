// Practice exams in the format of the real JLPT: parts, timing, answers and an honest estimate. Pure functions.
import { hashString, makeRng, shuffle } from './rng';

export type ExamLevel = 'n5';
export type ExamPartId = 'vocab' | 'grammar' | 'listening';
export type QuestionType = 'kanji' | 'spelling' | 'context' | 'paraphrase';

/** One question as written in src/content/exams. The right answer is always options[0]; the order shown is mixed later. */
export interface ExamQuestionSource {
  type: QuestionType;
  /** Kana with spaces, as on the N5 paper. [水|みず] is the underlined word, ＿＿ the gap to fill. */
  ja: string;
  /** Romaji of `ja`. {mizu} is the underlined word, ___ the gap. */
  r: string;
  en: string;
  options: [string, string, string, string];
  /** Romaji of each option, same order. Only for whole-sentence options; single words are converted. */
  optionsR?: [string, string, string, string];
  /** The course word this question tests: written form, or written/reading when two words share it. */
  word: string;
}
export interface ExamQuestion extends Omit<ExamQuestionSource, 'options' | 'optionsR'> {
  options: string[];
  optionsR?: string[];
  answer: number;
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
};

/** Mixes the options. The same question always gets the same order, so a reopened part and its answers line up. */
export function prepareQuestion(q: ExamQuestionSource): ExamQuestion {
  const order = shuffle([0, 1, 2, 3], makeRng(hashString(q.ja + q.options[0])));
  return { ...q, options: order.map((i) => q.options[i]!), optionsR: q.optionsR && order.map((i) => q.optionsR![i]!), answer: order.indexOf(0) };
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
export function stemRomaji(q: Pick<ExamQuestionSource, 'type' | 'r'>, answered = false): string {
  return q.r.replace(/\{([^}]+)\}/, (_, w: string) => (q.type === 'kanji' && !answered ? '___' : w));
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
