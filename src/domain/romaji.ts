import { toRomaji } from 'wanakana';

/** Romaji for a kana reading (hiragana or katakana). Okurigana dots and affix hyphens are dropped. */
export function romaji(kana: string): string {
  return toRomaji(kana.replace(/[.\-．・]/g, ''));
}
