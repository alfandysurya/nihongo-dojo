import { toRomaji } from 'wanakana';

/** Romaji for a kana reading (hiragana or katakana). Okurigana dots and affix hyphens are dropped. */
export function romaji(kana: string): string {
  return kana
    .split(/[・、,，;；/／]+/)
    .map((part) => toRomaji(part.replace(/[.\-．\s]/g, '')))
    .filter(Boolean)
    .join(' · ');
}
