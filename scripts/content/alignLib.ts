// Word alignment for example sentences: which Japanese word matches which romaji word and which English word,
// so the app can colour them alike (駅 / eki / station). Built at build time from kuromoji tokens + glosses.
import { toHiragana, toRomaji } from 'wanakana'
import type { Tok } from './romajiLib.ts'

export interface FullTok extends Tok { basic_form?: string }
/** [jaStart, jaEnd, romajiStart, romajiEnd, enStart, enEnd]: character offsets in the sentence text, its romaji and
 *  its English translation. */
export type Align = [number, number, number, number, number, number]

const CONTENT = new Set(['名詞', '動詞', '形容詞', '副詞', '形容動詞'])
const SKIP_DETAIL = new Set(['非自立', '代名詞', '数', '接尾'])

/** Glue verb endings and auxiliaries onto their word, like the romaji line does (通じ+て+いる = 通じている). */
function attaches(t: FullTok, prev: FullTok | undefined): boolean {
  if (!prev) return false
  if (t.pos === '助動詞') return true
  if (t.pos_detail_1 === '接尾' || t.pos_detail_1 === '非自立') return true
  if (t.pos === '助詞' && t.pos_detail_1 === '接続助詞' && /^(て|で|ば|ちゃ)$/.test(t.surface_form)) return true
  return false
}

interface Word { a: number; b: number; head: FullTok; kana: string }

function words(toks: FullTok[], readings: (string | undefined)[]): Word[] {
  const out: Word[] = []
  let pos = 0
  let prev: FullTok | undefined
  toks.forEach((t, i) => {
    const a = pos
    pos += t.surface_form.length
    const kana = toHiragana(readings[i] ?? (t.reading && t.reading !== '*' ? t.reading : t.surface_form))
    const last = out[out.length - 1]
    if (last && last.b === a && attaches(t, prev) && t.pos !== '記号') { last.b = pos; last.kana += kana }
    else out.push({ a, b: pos, head: t, kana })
    prev = t
  })
  return out
}

const STOP = new Set(['to', 'a', 'an', 'the', 'be', 'of', 'one', 'something', 'someone', 'etc', 'or', 'and', 'in', 'on', 'at', 'for', 'with', 'is', 'up', 'out', 'do', 'get'])

/** Content words of the English glosses ("to lead to" -> lead). */
export function glossWords(glosses: string[]): string[] {
  const out = new Set<string>()
  for (const g of glosses.slice(0, 4)) {
    for (const w of g.toLowerCase().replace(/\(.*?\)/g, ' ').split(/[^a-z']+/)) if (w.length >= 3 && !STOP.has(w)) out.add(w)
  }
  return [...out]
}

/** First English word (not already used) that matches a gloss word, allowing simple endings (lead -> leads, led no). */
export function findEnglish(en: string, gloss: string[], used: [number, number][]): [number, number] | null {
  const re = /[A-Za-z']+/g
  for (let m = re.exec(en); m; m = re.exec(en)) {
    const w = m[0].toLowerCase()
    const a = m.index, b = a + m[0].length
    if (used.some(([x, y]) => a < y && b > x)) continue
    for (const g of gloss) {
      const stem = g.length > 4 ? g.replace(/(e|y|ing|ed|s)$/, '') : g
      if (w === g || (w.startsWith(stem) && w.length - stem.length <= 4 && stem.length >= 3)) return [a, b]
    }
  }
  return null
}

/** Romaji of a word inside the romaji line, searching forward from `from`. */
function findRomaji(line: string, kana: string, from: number): [number, number] | null {
  const rom = toRomaji(kana).toLowerCase().replace(/\s+/g, '')
  if (rom.length < 2) return null
  const i = line.toLowerCase().indexOf(rom, from)
  return i < 0 ? null : [i, i + rom.length]
}

export function alignSentence(text: string, romaji: string, en: string, toks: FullTok[], readings: (string | undefined)[], glossOf: (basic: string, surface: string) => string[] | undefined): Align[] {
  const out: Align[] = []
  const usedEn: [number, number][] = []
  let rFrom = 0
  for (const w of words(toks, readings)) {
    const r = findRomaji(romaji, w.kana, rFrom)
    if (r) rFrom = r[1]
    const h = w.head
    if (!CONTENT.has(h.pos) || SKIP_DETAIL.has(h.pos_detail_1) || !r) continue
    const base = h.basic_form && h.basic_form !== '*' ? h.basic_form : h.surface_form
    const g = glossOf(base, text.slice(w.a, w.b))
    if (!g) continue
    const e = findEnglish(en, glossWords(g), usedEn)
    if (!e) continue
    usedEn.push(e)
    out.push([w.a, w.b, r[0], r[1], e[0], e[1]])
  }
  return out
}
