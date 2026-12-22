import type { ContentIndex } from '../../content/load';
import type { Word } from '../../content/types';
import { N5_EXAMS } from '../../content/exams/n5';
import { EXAM_PARTS, prepareQuestion, type ExamLevel, type ExamPartId, type ExamQuestion, type PartInfo } from '../../domain/exam';

const SOURCES = { n5: N5_EXAMS };

export const examCount = (level: ExamLevel): number => SOURCES[level].length;
export const partInfo = (level: ExamLevel, part: string): PartInfo | undefined => EXAM_PARTS[level].find((p) => p.id === part);

/** The questions of one part, options mixed. null when that part is not written yet. exam counts from 1. */
export function examQuestions(level: ExamLevel, exam: number, part: ExamPartId): ExamQuestion[] | null {
  return SOURCES[level][exam - 1]?.[part]?.map((q) => prepareQuestion(q)) ?? null;
}

/** The course word behind a question ("水", or "九/く" when the written form is shared). */
export function findWord(content: Pick<ContentIndex, 'n5' | 'n4'>, key: string): Word | undefined {
  const [written, reading] = key.split('/');
  return [...content.n5.words, ...content.n4.words].find((w) => w.written === written && (!reading || w.reading === reading));
}
