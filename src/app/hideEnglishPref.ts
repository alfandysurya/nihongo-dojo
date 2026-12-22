import { localPref } from './localPref';

/** English under Japanese example sentences stays hidden until you tap. On by default. Stored per device. */
export const hideEnglishPref = localPref<boolean>('nd-hide-english', true, (raw) => raw !== 'off', (v) => (v ? 'on' : 'off'));
