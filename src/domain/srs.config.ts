// All SRS constants in one place.
export const SRS = {
  /** Days until next review after a right answer, indexed by the NEW stage (1..4). */
  intervalDays: [0, 1, 3, 7, 30] as const,
  /** Stages dropped on a wrong answer, indexed by the current stage. Never below 1. One step at every stage, so a single
   *  slip on a well-known item costs one level (like WaniKani's early stages and FSRS, which never reset a mature card). */
  drop: [0, 1, 1, 1, 1] as const,
  /** ±fraction applied to intervals of 7 days or more. */
  jitter: 0.1,
  jitterFromDays: 7,
  reviewRoundSize: 20,
  reviewFirstThreshold: 100,
} as const;
