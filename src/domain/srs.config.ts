// All SRS constants in one place.
export const SRS = {
  /** Days until next review after a right answer, indexed by the NEW stage (1..4). */
  intervalDays: [0, 1, 3, 7, 30] as const,
  /** ±fraction applied to intervals of 7 days or more. */
  jitter: 0.1,
  jitterFromDays: 7,
  reviewRoundSize: 20,
  /** Reviews a day (Settings can change it). What is left over waits, and new lessons wait with it. */
  reviewsPerDay: 60,
} as const;
