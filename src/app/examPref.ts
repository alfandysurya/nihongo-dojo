import { localPref } from './localPref';
import type { Picks } from '../domain/exam';

/** Exam difficulty: romaji under the Japanese, or none as on the real test (default). Stored per device. */
export const examRomajiPref = localPref<boolean>('nd-exam-romaji', false);

/** A part being taken. The clock runs from startedAt even when the app is closed, as on test day. */
export interface ExamRun { startedAt: number; picks: Picks; index: number }
export const examRuns = localPref<Record<string, ExamRun>>('nd-exam-runs', {});
/** Your last finished try of each part, so its answers can be opened again on this device. */
export const examLast = localPref<Record<string, Picks>>('nd-exam-last', {});

export function setRun(key: string, run: ExamRun | null): void {
  const all = { ...examRuns.get() };
  if (run) all[key] = run; else delete all[key];
  examRuns.set(all);
}
