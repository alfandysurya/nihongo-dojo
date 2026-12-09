import { localPref } from './localPref';

/** Your first name for the Home greeting. Set in Settings; saved on this device. */
export const namePref = localPref<string>('nd-name', '', (r) => r, (v) => v.trim().slice(0, 40));

/** Greeting for the local hour: morning おはよう until 11, こんにちは until 18, then こんばんは. */
export function greetingFor(hour: number): { ja: string; romaji: string; en: string } {
  if (hour >= 4 && hour < 11) return { ja: 'おはよう', romaji: 'Ohayō', en: 'Good morning' };
  if (hour >= 11 && hour < 18) return { ja: 'こんにちは', romaji: 'Konnichiwa', en: 'Hello' };
  return { ja: 'こんばんは', romaji: 'Konbanwa', en: 'Good evening' };
}
