import { localPref } from './localPref';

/** Writing questions (draw the kana or kanji stroke by stroke) in lessons and reviews. On by default. Stored per device. */
export const writingPref = localPref<boolean>('nd-writing', true, (raw) => raw !== 'off', (v) => (v ? 'on' : 'off'));
