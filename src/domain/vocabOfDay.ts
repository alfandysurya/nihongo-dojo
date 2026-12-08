// Vocab of the day pick. Pure: seeded by a hash of the date.
export interface VocabPickInput {
  date: string;
  dayIndex: number; // days since epoch of the date
  unlearnedAtLevel: string[]; // word ids at the learner's current level with no meaning card
  mostMissed30d: string | null; // most-missed word id in the last 30 days
  unlearnedBank: string[]; // bank item ids with no cards
}
/** Every 7th day with unlearned bank items: a bank item; every 4th day: most-missed word; else seeded pick from unlearned. */
export function pickVocabOfDay(i: VocabPickInput): string | null { void i; throw new Error('TODO') }
