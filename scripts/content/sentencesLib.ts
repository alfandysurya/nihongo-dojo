// Pure logic for picking example sentences per word (tested in sentencesLib.test.ts).

export type Furi = [text: string, ruby?: string]
export interface SrcSentence { ja: string; en: string; word: string; furi: Furi[]; grade: number }
export interface SentenceOut { f: Furi[]; en: string; r?: string }
export interface WordIn { id: string; forms: string[]; reading: string; readings?: string[]; kanaOnly: boolean; affix: string }

/** Parses Kanjium sentences.txt (TSV, quoted): id, japanese, english, particle, word, kanji, furigana, obi2. */
export function parseSentences(tsv: string): SrcSentence[] {
  const out: SrcSentence[] = []
  for (const line of tsv.split('\n')) {
    const f = line.split('\t').map((x) => x.replace(/^"|"$/g, '').replace(/""/g, '"'))
    if (f.length < 8 || f[0] === 'id') continue
    out.push({ ja: f[1]!, en: f[2]!, word: f[4]!, furi: parseRuby(f[6]!), grade: parseInt(f[7]!, 10) || 13 })
  }
  return out
}

/** "<ruby><rb>私</rb><rp>(</rp><rt>わたし</rt><rp>)</rp></ruby>が" -> [["私","わたし"],["が"]] */
export function parseRuby(html: string): Furi[] {
  const out: Furi[] = []
  const re = /<ruby><rb>(.*?)<\/rb>(?:<rp>.*?<\/rp>)?<rt>(.*?)<\/rt>(?:<rp>.*?<\/rp>)?<\/ruby>/g
  let last = 0
  for (let m = re.exec(html); m; m = re.exec(html)) {
    if (m.index > last) out.push([html.slice(last, m.index)])
    out.push([m[1]!, m[2]!])
    last = m.index + m[0].length
  }
  if (last < html.length) out.push([html.slice(last)])
  return out
}

const KANJI = /[一-龯㐀-䶿々]/
const KANA_END = /[぀-ゟ]$/

/** Strings that show the word in a sentence: each form, plus the stem of inflecting words (食べる -> 食べ). */
export function needles(w: WordIn): string[] {
  const out = new Set<string>()
  for (const form of w.forms) {
    const f = form.replace(/[～〜]/g, '')
    if (!f) continue
    if (!KANJI.test(f) && f.length < 3) continue // short kana words match everywhere
    out.add(f)
    if (KANJI.test(f) && KANA_END.test(f) && /[うくぐすつぬぶむるい]$/.test(f)) {
      const stem = f.slice(0, -1)
      if (stem.length >= 2) out.add(stem)
    }
  }
  return [...out]
}

const HIRA = /[\u3041-\u309f]/
const KATA = /[\u30a1-\u30fa\u30fc]/
/** True when `needle` appears as its own word: not glued to a kanji (or, for kana words, to kana) before it,
 *  a katakana word not part of a longer one (インド but not ブラインド), and a one-kanji word not followed by another kanji (赤 but not 赤字). */
export function containsWord(text: string, needle: string, readsRight: (at: number) => boolean = () => true): boolean {
  for (let i = text.indexOf(needle); i >= 0; i = text.indexOf(needle, i + 1)) {
    const prev = text[i - 1] ?? ''
    const next = text[i + needle.length] ?? ''
    if (prev && KANJI.test(prev)) continue
    if (prev && HIRA.test(needle[0]!) && HIRA.test(prev)) continue
    if (KATA.test(needle[0]!) && (KATA.test(prev) || KATA.test(next))) continue
    if (needle.length === 1 && next && KANJI.test(next)) continue
    // compound verbs: 差し上げる, 仰ぎ見る (verb stem ending in an i-row kana, then the word)
    if (KANJI.test(needle[0]!) && /[いきぎしじちにひびみり]/.test(prev) && KANJI.test(text[i - 2] ?? '')) continue
    if (!readsRight(i)) continue
    return true
  }
  return false
}

const toHira = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
/** How the sentence reads the `len` characters from `at`, or null when they cut through one furigana group
 *  (人 in 人気). Kanji without furigana also give null: their reading is unknown. */
export function readingAt(furi: Furi[], at: number, len: number): string | null {
  let pos = 0
  let out = ''
  for (const [text, ruby] of furi) {
    const from = Math.max(at, pos)
    const to = Math.min(at + len, pos + text.length)
    if (from < to) {
      const part = text.slice(from - pos, to - pos)
      if (ruby !== undefined && part !== text) return null
      if (ruby === undefined && KANJI.test(part)) return null
      out += ruby ?? part
    }
    pos += text.length
  }
  return toHira(out)
}

/** True when the sentence uses the word with the reading we teach: 金 as かね, not as きん; 曲 but not 曲がる.
 *  A verb or adjective stem only has to match the start of the reading. */
export function showsWord(s: SrcSentence, needle: string, w: WordIn): boolean {
  const readings = [w.reading, ...(w.readings ?? [])].flatMap((r) => r.split(/[;、,/・]/)).map((r) => toHira(r.replace(/[～〜\s]/g, ''))).filter(Boolean)
  const whole = w.forms.some((f) => f.replace(/[～〜]/g, '') === needle)
  const text = s.furi.map(([t]) => t).join('')
  return containsWord(text, needle, (at) => {
    if (!KANJI.test(needle)) return true
    const r = readingAt(s.furi, at, needle.length)
    if (r === null) return false
    // Some lists write 運動 but read it うんどうする.
    if (whole) return readings.some((x) => x === r || x === r + 'する')
    // 来 changes its reading (来る くる, 来た きた, 来ない こない), so only what comes before it is compared.
    return readings.some((x) => x.startsWith(needle.endsWith('来') ? r.slice(0, -1) : r))
  })
}

/** Picks up to `max` short, easy sentences for each word; prefers sentences built from known kanji. */
export function pickSentences(words: WordIn[], sentences: SrcSentence[], knownKanji: Set<string>, max = 2): Record<string, SentenceOut[]> {
  const out: Record<string, SentenceOut[]> = {}
  const unknownKanji = (s: SrcSentence) => [...s.ja].filter((c) => KANJI.test(c) && c !== '々' && !knownKanji.has(c)).length
  for (const w of words) {
    if (w.affix) continue
    const ns = needles(w)
    if (!ns.length) continue
    const hits = sentences.filter((s) => s.ja.length <= 40 && ns.some((n) => showsWord(s, n, w)))
    if (!hits.length) continue
    const score = (s: SrcSentence) => unknownKanji(s) * 12 + s.ja.length + s.grade * 1.5 - (w.forms.includes(s.word) ? 6 : 0)
    hits.sort((a, b) => score(a) - score(b))
    const picked: SentenceOut[] = []
    for (const s of hits) {
      if (picked.length >= max) break
      if (unknownKanji(s) > 2) continue
      picked.push({ f: s.furi, en: s.en })
    }
    if (picked.length) out[w.id] = picked
  }
  return out
}
