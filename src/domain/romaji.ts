import { toRomaji } from 'wanakana';

/** Course readings where は is the particle, said "wa": 実は, 今では, では, それでは, または, お名前は, ご注文は, それはいけませんね. */
const PARTICLE_WA = new Set(['じつは', 'いまでは', 'では', 'それでは', 'または', 'おなまえは', 'ごちゅうもんは', 'それはいけませんね']);
/** A word's reading as it is said: the particle は becomes わ. Anything else is returned unchanged. */
export const asSaid = (kana: string): string => (PARTICLE_WA.has(kana) ? kana.replace('は', 'わ') : kana);

/** Romaji for a kana reading (hiragana or katakana). Okurigana dots and affix hyphens are dropped. */
export function romaji(kana: string): string {
  return kana
    .split(/[・、,，;；/／]+/)
    .map((part) => toRomaji(asSaid(part.replace(/[.\-．\s]/g, ''))))
    .filter(Boolean)
    .join(' · ');
}
