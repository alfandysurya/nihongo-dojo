import { DEFAULT_WRITE_TRIES, WRITE_TRIES_CHOICES, type WriteTries } from '../domain/strokeMatch';
import { localPref } from './localPref';

/** Writing questions (draw the kana or kanji stroke by stroke) in lessons and reviews. On by default. Stored per device. */
export const writingPref = localPref<boolean>('nd-writing', true, (raw) => raw !== 'off', (v) => (v ? 'on' : 'off'));

const valid = (n: unknown, fallback: number) => (WRITE_TRIES_CHOICES.includes(n as number) ? (n as number) : fallback);
/** Tries per writing question in reviews, for kana and for kanji. Stored per device. */
export const writeTriesPref = localPref<WriteTries>('nd-writing-tries', DEFAULT_WRITE_TRIES, (raw) => {
  const v = JSON.parse(raw) as Partial<WriteTries> | null;
  return { kana: valid(v?.kana, DEFAULT_WRITE_TRIES.kana), kanji: valid(v?.kanji, DEFAULT_WRITE_TRIES.kanji) };
});
