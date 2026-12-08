/** Seeded PRNG (mulberry32). Returns floats in [0, 1). */
export type Rng = () => number;
export function makeRng(seed: number): Rng { void seed; throw new Error('TODO') }
/** Stable 32-bit hash of a string (for date seeds). */
export function hashString(s: string): number { void s; throw new Error('TODO') }
export function shuffle<T>(arr: readonly T[], rng: Rng): T[] { void arr; void rng; throw new Error('TODO') }
export function pick<T>(arr: readonly T[], rng: Rng): T { void arr; void rng; throw new Error('TODO') }
