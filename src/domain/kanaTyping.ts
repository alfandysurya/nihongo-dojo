import { toHiragana, toKatakana } from 'wanakana';

/** Live romaji -> kana for the answer box, like a phone keyboard: kana appears as you type, and a final "n" shows as
 *  ん straight away ("jin" -> じん) instead of waiting. That ん stays soft: type a vowel or "y" next and it becomes
 *  the な/にゃ row ("jin" + "a" -> じな); "nn" before a vowel works like a keyboard ("konnichiha" -> こんにちは).
 *  `tail` is the romaji the last soft ん stands for ("n" or "nn"), empty when there is none. */
export interface LiveKana { value: string; tail: string }

export function liveKana(prev: LiveKana, raw: string, script: 'h' | 'k', atEnd = true): LiveKana {
  const n = script === 'k' ? 'ン' : 'ん';
  let v = raw;
  // The soft ん was just followed by more letters: give its romaji back so it can join them.
  if (prev.tail && atEnd && prev.value.endsWith(n) && v.length > prev.value.length && v.startsWith(prev.value)) {
    const added = v.slice(prev.value.length);
    // "nn" then a vowel reads as ん + な row, the way words are spelled (onna, sennen, konnichiha).
    const tail = prev.tail === 'nn' && /^[aiueo]/i.test(added) ? "n'n" : prev.tail;
    v = prev.value.slice(0, -1) + tail + added;
  }
  const conv = script === 'k' ? toKatakana(v, { IMEMode: true }) : toHiragana(v, { IMEMode: true, convertLongVowelMark: false });
  if (!atEnd) return { value: conv, tail: '' };
  if (/(^|[^nN])[nN]$/.test(conv)) return { value: conv.slice(0, -1) + n, tail: 'n' };
  if (/[nN]{2}$/.test(v) && conv.endsWith(n)) return { value: conv, tail: 'nn' };
  return { value: conv, tail: '' };
}
