// Pure helpers for the content pipeline: text normalisation, meanings, furigana alignment, readings.
import type { Furi } from '../../src/content/types.ts'

export const TILDE = /[～〜~]/g
const HAS_TILDE = /[～〜~]/
export const KANJI_RE = /[㐀-䶿一-鿿豈-﫿々]/
const KANJI_ONLY = /[㐀-䶿一-鿿豈-﫿]/
export const KANA_ONLY_RE = /^[ぁ-ゖァ-ヺーー]+$/

export const hasKanji = (s: string) => KANJI_RE.test(s)
export const isKanjiChar = (c: string) => KANJI_ONLY.test(c)

/** NFC, full-width ASCII to ASCII (except the tilde), ideographic space to space, collapse spaces. */
export function clean(s: string): string {
  let out = ''
  for (const ch of s.normalize('NFC')) {
    const cp = ch.codePointAt(0)!
    if (cp >= 0xff01 && cp <= 0xff5d) out += String.fromCharCode(cp - 0xfee0)
    else if (cp === 0x3000) out += ' '
    else out += ch
  }
  return out.replace(/\s+/g, ' ').trim()
}

export function toHira(s: string): string {
  let out = ''
  for (const ch of s) {
    const cp = ch.codePointAt(0)!
    out += cp >= 0x30a1 && cp <= 0x30f6 ? String.fromCodePoint(cp - 0x60) : ch
  }
  return out
}
export function toKata(s: string): string {
  let out = ''
  for (const ch of s) {
    const cp = ch.codePointAt(0)!
    out += cp >= 0x3041 && cp <= 0x3096 ? String.fromCodePoint(cp + 0x60) : ch
  }
  return out
}

/** Normalised answer-matching meanings: brackets removed, split on ; then on ,. */
export function splitMeanings(meaning: string): string[] {
  const noBrackets = meaning.replace(/\([^)]*\)/g, ' ')
  const out: string[] = []
  for (const part of noBrackets.split(';')) {
    for (const piece of part.split(',')) {
      const m = piece.replace(TILDE, '').replace(/\s+/g, ' ').trim().toLowerCase()
      if (m && !out.includes(m)) out.push(m)
    }
  }
  if (out.length === 0) {
    const m = meaning.replace(TILDE, '').replace(/[()]/g, '').replace(/\s+/g, ' ').trim().toLowerCase()
    if (m) out.push(m)
  }
  return out
}

export interface ParsedRow {
  written: string
  reading: string
  forms: string[]
  readings: string[]
  meaning: string
  meanings: string[]
  kanaOnly: boolean
  affix: '' | 'prefix' | 'suffix'
  rewritten: string[] // human readable notes for the report
}

const splitList = (s: string) => s.split(/\s*[;；、]\s*/).map(x => x.trim()).filter(Boolean)

/** Strip tildes from an affix form. A tilde in the middle (いくら～ても) becomes "…" in the written form. */
function stripAffix(s: string, middle: string): string {
  const trimmed = s.replace(/^[～〜~]+|[～〜~]+$/g, '')
  return trimmed.replace(TILDE, middle).replace(/\s+/g, '').trim()
}

export function parseRow(row: { expression: string; reading: string; meaning: string }): ParsedRow {
  const notes: string[] = []
  const rawExpr = clean(row.expression)
  const rawReading = clean(row.reading)
  const stripParens = (s: string) => s.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim()
  let expr = stripParens(rawExpr)
  let reading = stripParens(rawReading)
  if (hasKanji(reading) && !hasKanji(expr)) {
    notes.push(`expression and reading were swapped in the source: "${expr}" / "${reading}"`)
    ;[expr, reading] = [reading, expr]
  }
  if (expr !== rawExpr || reading !== rawReading) notes.push(`removed bracketed text: "${rawExpr}" / "${rawReading}"`)
  let forms = splitList(expr)
  let readings = splitList(reading)
  const isAffix = HAS_TILDE.test(expr) || HAS_TILDE.test(reading)
  let affix: '' | 'prefix' | 'suffix' = ''
  if (isAffix) {
    const first = forms[0] ?? ''
    const atStart = /^[～〜~]/.test(first)
    const atEnd = /[～〜~]$/.test(first)
    affix = atEnd && !atStart ? 'prefix' : 'suffix'
    const midForms = forms.some(f => HAS_TILDE.test(f.replace(/^[～〜~]+|[～〜~]+$/g, '')))
    forms = forms.map(f => stripAffix(f, '…'))
    readings = readings.map(r => stripAffix(r, ''))
    if (midForms) notes.push(`tilde inside a form, kept as "…": ${rawExpr}`)
    notes.push(`affix (${affix}): "${rawExpr}" / "${rawReading}"`)
  } else if (forms.length > 1 || readings.length > 1) {
    notes.push(`several forms: "${rawExpr}" / "${rawReading}" -> main ${forms[0]} / ${readings[0]}`)
  }
  forms = [...new Set(forms)]
  readings = [...new Set(readings)]
  if (readings.length === 0 && forms[0] && KANA_ONLY_RE.test(forms[0])) readings = [forms[0]]
  const meaning = clean(row.meaning)
  const written = forms[0] ?? ''
  return {
    written,
    reading: readings[0] ?? '',
    forms,
    readings,
    meaning,
    meanings: splitMeanings(meaning),
    kanaOnly: !hasKanji(written),
    affix,
    rewritten: notes,
  }
}

// ---------- readings ----------

const RENDAKU: Record<string, string> = {}
for (const [a, b] of ['かが', 'きぎ', 'くぐ', 'けげ', 'こご', 'さざ', 'しじ', 'すず', 'せぜ', 'そぞ', 'たど', 'ちぢ', 'つづ', 'てで', 'とど', 'はば', 'ひび', 'ふぶ', 'へべ', 'ほぼ'].map(p => [p[0], p[1]])) RENDAKU[a] = b
const HANDAKU: Record<string, string> = { は: 'ぱ', ひ: 'ぴ', ふ: 'ぷ', へ: 'ぺ', ほ: 'ぽ' }
const SOKUON_END = new Set(['つ', 'く', 'き', 'ち', 'り', 'ふ', 'う'])

/** A base reading plus its rendaku, handakuten and sokuon variants (all hiragana). */
export function readingVariants(base: string): string[] {
  const out = new Set<string>([base])
  const f = base[0]
  if (RENDAKU[f]) out.add(RENDAKU[f] + base.slice(1))
  if (HANDAKU[f]) out.add(HANDAKU[f] + base.slice(1))
  const lastCh = base[base.length - 1]
  if (base.length >= 2 && SOKUON_END.has(lastCh)) {
    const stem = base.slice(0, -1) + 'っ'
    out.add(stem)
    if (RENDAKU[f]) out.add(RENDAKU[f] + stem.slice(1))
    if (HANDAKU[f]) out.add(HANDAKU[f] + stem.slice(1))
  }
  // long vowel / nasal drift common in compounds
  return [...out]
}

export interface KanjiReadings {
  on: string[] // hiragana
  kun: string[] // hiragana stems (before the dot, no hyphens)
}

/** All base readings of a kanji as hiragana (on first, then kun stems). */
export function baseReadings(r: KanjiReadings | undefined): string[] {
  if (!r) return []
  return [...new Set([...r.on, ...r.kun].filter(Boolean))]
}

export function readingMap(on: string[], kun: string[]): KanjiReadings {
  return {
    on: [...new Set(on.map(x => toHira(x.replace(/-/g, ''))))],
    kun: [...new Set(kun.map(x => toHira(x.split('.')[0].replace(/-/g, ''))).filter(Boolean))],
  }
}

/** The base reading of `ch` that explains `ruby`, or null. */
export function matchBase(r: KanjiReadings | undefined, ruby: string): string | null {
  const bases = baseReadings(r)
  if (bases.includes(ruby)) return ruby
  for (const b of bases) if (readingVariants(b).includes(ruby)) return b
  return null
}

// ---------- furigana alignment ----------

interface Run {
  kanji: boolean
  text: string
}

export function toRuns(written: string): Run[] {
  const runs: Run[] = []
  for (const ch of written) {
    const k = KANJI_RE.test(ch)
    const last = runs[runs.length - 1]
    if (last && last.kanji === k) last.text += ch
    else runs.push({ kanji: k, text: ch })
  }
  return runs
}

export type ReadingLookup = (ch: string) => KanjiReadings | undefined

/** Split the ruby of one kanji run over its characters when exactly the plausibility allows; else null. */
export function splitRun(chars: string[], ruby: string, lookup: ReadingLookup): string[] | null {
  if (chars.length === 1) return [ruby]
  let best: string[] | null = null
  const rec = (i: number, p: number, acc: string[]) => {
    if (best) return
    if (i === chars.length) {
      if (p === ruby.length) best = [...acc]
      return
    }
    const remainingChars = chars.length - i - 1
    for (let len = 1; p + len <= ruby.length - remainingChars; len++) {
      const part = ruby.slice(p, p + len)
      if (matchBase(lookup(chars[i]), part) || (chars[i] === '々' && acc.length && part === acc[acc.length - 1])) {
        acc.push(part)
        rec(i + 1, p + len, acc)
        acc.pop()
        if (best) return
      }
    }
  }
  rec(0, 0, [])
  return best
}

export interface Alignment {
  furigana: Furi[]
  status: 'ok' | 'ambiguous' | 'fallback'
  readingUsed: string
  /** per single kanji character: observed ruby (only where determinable) */
  perKanji: { ch: string; ruby: string }[]
}

/** Align a written form to a reading (hiragana). */
export function alignFurigana(written: string, readings: string[], lookup: ReadingLookup): Alignment {
  const runs = toRuns(written)
  if (!runs.some(r => r.kanji)) {
    return { furigana: [[written]], status: 'ok', readingUsed: readings[0] ?? '', perKanji: [] }
  }
  for (let ri = 0; ri < readings.length; ri++) {
    const reading = toHira(readings[ri])
    const solutions: string[][] = []
    const rec = (i: number, p: number, acc: string[]) => {
      if (solutions.length > 60) return
      if (i === runs.length) {
        if (p === reading.length) solutions.push([...acc])
        return
      }
      const run = runs[i]
      if (!run.kanji) {
        const t = toHira(run.text)
        if (reading.startsWith(t, p)) {
          acc.push(run.text)
          rec(i + 1, p + t.length, acc)
          acc.pop()
        }
        return
      }
      for (let len = 1; p + len <= reading.length; len++) {
        acc.push(reading.slice(p, p + len))
        rec(i + 1, p + len, acc)
        acc.pop()
      }
    }
    rec(0, 0, [])
    if (solutions.length === 0) continue
    // score: how many kanji runs are explained by known readings
    const scored = solutions.map(sol => {
      let score = 0
      const splits: (string[] | null)[] = []
      sol.forEach((s, i) => {
        if (!runs[i].kanji) {
          splits.push(null)
          return
        }
        const sp = splitRun([...runs[i].text], s, lookup)
        splits.push(sp)
        if (sp && sp.every((part, j) => matchBase(lookup([...runs[i].text][j]), part) || part === '')) score += 1
      })
      return { sol, splits, score }
    })
    const max = Math.max(...scored.map(s => s.score))
    const top = scored.filter(s => s.score === max)
    const pick = top[0]
    const furigana: Furi[] = []
    const perKanji: { ch: string; ruby: string }[] = []
    runs.forEach((run, i) => {
      if (run.kanji) {
        furigana.push([run.text, pick.sol[i]])
        const chars = [...run.text]
        const sp = pick.splits[i]
        if (sp) chars.forEach((c, j) => perKanji.push({ ch: c, ruby: sp[j] }))
      } else furigana.push([run.text])
    })
    return { furigana, status: top.length > 1 ? 'ambiguous' : 'ok', readingUsed: readings[ri], perKanji }
  }
  return { furigana: [[written, toHira(readings[0] ?? '')]], status: 'fallback', readingUsed: readings[0] ?? '', perKanji: [] }
}
