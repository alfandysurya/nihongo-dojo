// Which words of a sentence are verbs, particles and adjectives, so the app can give each its own colour. Nouns, adverbs
// and the copula (です, だ) have none. Built from kuromoji tokens, with its endings kept on their word (食べ+て+い+ます).
import { toHiragana, toRomaji } from 'wanakana'
import type { TypedSpan, WordType } from '../../src/content/types.ts'
import type { FullTok } from './alignLib.ts'
import { furiReadings } from './romajiLib.ts'

/** Cuts a sentence into tokens, and puts right what kuromoji gets wrong in our sentences. */
export function tokenize(text: string, cut: (text: string) => FullTok[]): FullTok[] {
  // It doesn't know ひらがな (it reads ひ + ら + が ...), but it knows カタカナ, which is as long.
  const kana = [...text.matchAll(/ひらがな/g)].map((m) => m.index)
  let pos = 0
  return cut(text.replaceAll('ひらがな', 'カタカナ')).flatMap((t, i, all) => {
    const at = pos
    pos += t.surface_form.length
    if (kana.includes(at)) return [{ ...t, surface_form: 'ひらがな', basic_form: 'ひらがな', reading: 'ヒラガナ' }]
    // あとでします: で + します, not です + ます.
    if (t.surface_form === 'でし' && all[i + 1]?.surface_form === 'ます')
      return [{ ...t, surface_form: 'で', basic_form: 'で', reading: 'デ', pos: '助詞', pos_detail_1: '格助詞' }, { ...t, surface_form: 'し', basic_form: 'する', reading: 'シ', pos: '動詞', pos_detail_1: '自立' }]
    return [t]
  })
}

/** The type of each token, or undefined for a plain word. */
export function tokenTypes(toks: FullTok[]): (WordType | undefined)[] {
  const out: (WordType | undefined)[] = []
  toks.forEach((_, i) => {
    const before = out[i - 1]
    out.push(typeOf(toks, i, before === 'v' || before === 'a' ? before : undefined))
  })
  // Kana words that kuromoji cuts into pieces.
  const text = toks.map((t) => t.surface_form).join('')
  for (const [words, type] of WHOLE) for (const m of text.matchAll(words)) {
    let pos = 0
    toks.forEach((t, i) => {
      const a = pos, b = (pos += t.surface_form.length)
      if (a < m.index + m[0].length && b > m.index) out[i] = type
    })
  }
  // お待ちください: the polite お belongs to the verb.
  toks.forEach((t, i) => { if (t.pos === '接頭詞' && /^[おご御]$/.test(t.surface_form) && out[i + 1] === 'v') out[i] = 'v' })
  return out
}

const SURU = new Set(['する', 'できる', '出来る', 'なさる', 'いたす', 'くださる', '下さる'])
/** Forms of だ: they follow nouns too, so they never carry a colour, except な (静かな). */
const COPULA = new Set(['だ', 'です', 'である'])
/** Nouns that kuromoji takes for verbs or adjectives when they are written in kana. */
const WHOLE: [RegExp, WordType | undefined][] = [
  [/ひげ|ゆりかご|めんどり|あわてん坊|あおむけ|いたるところ|がばっと|にこっと|さしあたって|どかんと|とばり|きゃ～|にゃーにゃー|よしき君|おせち|こむらがえり|ぎざぎざのかど|はらい(?=に)|もれなく/g, undefined],
  [/嫌い(?!ま)/g, 'a'],
  [/聞きなさいっ/g, 'v'],
]
const NOUNS = new Set(['いつ', 'だれ', 'まえ', '健康'])

/** `ending`: the type of the word before, when this token can be its ending. */
function typeOf(toks: FullTok[], i: number, ending: 'v' | 'a' | undefined): WordType | undefined {
  const t = toks[i]!, prev = toks[i - 1], next = toks[i + 1]
  const s = t.surface_form, d = t.pos_detail_1
  if (NOUNS.has(s)) return undefined
  if (s === 'くらい') return 'p'
  // 見ていただけませんか is cut as い + た + だけ + ません.
  if (s === 'だけ' && next?.basic_form === 'ます') return 'v'
  // 乗ってみたい: "want to try", not "looks like".
  if (s === 'みたい' && ending && /^[てで]$/.test(prev!.surface_form)) return ending
  // じゃない, ではありません: the "not" of です.
  if (t.basic_form === 'ない' || t.basic_form === 'ある') {
    if (/^じゃあ?$/.test(prev?.surface_form ?? '')) return undefined
    if (prev?.surface_form === 'は' && toks[i - 2]?.surface_form === 'で' && toks[i - 2]!.pos === '助動詞') return undefined
  }
  switch (t.pos) {
    case '動詞': return s !== t.basic_form && /^(かた|方)$/.test(next?.surface_form ?? '') ? undefined : 'v' // 読みかた is a noun
    case '助動詞':
      if (ending === 'v' && s.startsWith('だ') && /[んい]$/.test(prev!.surface_form)) return 'v' // 飲んだ, 泳いだ
      if (s === 'でし' && ending === 'v') return 'v' // 寝ませんでした
      if (COPULA.has(t.basic_form ?? '')) return s === 'な' && ending === 'a' ? 'a' : undefined
      return ending
    case '形容詞': return d === '自立' ? 'a' : ending ?? 'a'
    case '連体詞': return s.endsWith('な') && !/^[こそあど]んな$/.test(s) ? 'a' : undefined // 大きな
    case '名詞':
      if (next?.pos === '動詞' && SURU.has(next.basic_form ?? '') && (d === 'サ変接続' || s === '安定' || /^[おご御]$/.test(prev?.surface_form ?? ''))) return 'v'
      if (s === 'の' && prev?.pos === '名詞' && (!next || next.pos === '助動詞' || next.pos === '記号' || next.surface_form === 'じゃ')) return 'p' // 私のです
      // 健康を, 自由の: used as a noun.
      if (d === '形容動詞語幹') return next?.pos === '助詞' && /^[をがのは]$/.test(next.surface_form) ? undefined : 'a'
      if (d === '接尾' && s === 'そう') return ending
      return undefined
    case '助詞':
      if (/^じゃあ?$/.test(s)) return undefined
      if (ending && /^(て|で|ば|ちゃ|たり|だり)$/.test(s) && (d === '接続助詞' || d === '並立助詞')) return ending
      if (ending === 'a' && d === '副詞化') return 'a'
      return 'p'
  }
  return undefined
}

/** How each token is read: from the furigana of the sentence where it has it (開きます = あきます), else from kuromoji. */
export function tokenReadings(toks: FullTok[], f: [string, string?][]): string[] {
  const known = furiReadings(toks, f)
  let pos = 0
  return toks.map((t, i) => {
    const a = pos, b = (pos += t.surface_form.length)
    let kana = '', at = 0, whole = true
    for (const [text, ruby] of f) {
      const x = Math.max(a, at), y = Math.min(b, at + text.length)
      if (x < y) {
        if (ruby && y - x < text.length) whole = false
        kana += ruby ?? text.slice(x - at, y - at)
      }
      at += text.length
    }
    return toHiragana(whole && !/[一-鿿々0-9０-９]/.test(kana) ? kana : known[i] ?? (t.reading && t.reading !== '*' ? t.reading : t.surface_form))
  })
}

const letters = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
const SPOKEN: Record<string, string> = { は: 'wa', へ: 'e', を: 'o' }

/** Coloured stretches of a sentence. Neighbours of one type are joined. A stretch whose romaji can't be found is left out,
 *  so the two lines always agree. */
export function typedSpans(toks: FullTok[], f: [string, string?][], romaji: string): { spans: TypedSpan[]; lost: string[] } {
  // Where each letter of the romaji line stands.
  const at: number[] = []
  let line = ''
  ;[...romaji].forEach((c, i) => { if (/[a-z0-9]/i.test(c)) { at.push(i); line += c.toLowerCase() } })
  const types = tokenTypes(toks), readings = tokenReadings(toks, f)
  const groups: { a: number; b: number; type?: WordType; toks: number[] }[] = []
  let pos = 0
  toks.forEach((t, i) => {
    const last = groups[groups.length - 1]
    const type = types[i]
    if (last && last.type === type && type && t.pos !== '記号') { last.b = pos + t.surface_form.length; last.toks.push(i) }
    else groups.push({ a: pos, b: pos + t.surface_form.length, type, toks: [i] })
    pos += t.surface_form.length
  })
  const roma = (g: { toks: number[] }) => {
    let kana = '', out = ''
    const flush = () => { out += letters(toRomaji(kana)); kana = '' }
    for (const i of g.toks) {
      const t = toks[i]!
      if (t.pos === '記号') continue
      if (t.pos === '助詞' && SPOKEN[t.surface_form]) { flush(); out += SPOKEN[t.surface_form]; continue }
      kana += readings[i]!
    }
    flush()
    return out
  }
  const spans: TypedSpan[] = [], lost: string[] = []
  let from = 0
  groups.forEach((g, gi) => {
    const want = roma(g)
    if (!want) return
    let i = line.startsWith(want, from) ? from : -1
    // The line reads something differently: carry on from the next place where this word and the one after it fit.
    if (i < 0) {
      const after = groups.slice(gi + 1).map(roma).find((x) => x) ?? ''
      i = line.indexOf(want + after, from)
      if (i > from + 12) i = -1
    }
    if (i < 0) { if (g.type) lost.push(toks.slice(g.toks[0], g.toks.at(-1)! + 1).map((t) => t.surface_form).join('') + `=${want}`); return }
    from = i + want.length
    if (g.type) spans.push([g.a, g.b, at[i]!, at[from - 1]! + 1, g.type])
  })
  return { spans, lost }
}
