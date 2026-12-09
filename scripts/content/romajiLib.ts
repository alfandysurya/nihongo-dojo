// Sentence romaji from kuromoji tokens: words spaced, particles read as spoken (は = wa, へ = e, を = o),
// verb endings and auxiliaries kept on their word.
import { toHiragana, toRomaji } from 'wanakana'

export interface Tok { surface_form: string; pos: string; pos_detail_1: string; reading?: string; basic_form?: string }

const PUNCT: Record<string, string> = { '。': '.', '、': ',', '！': '!', '？': '?', '「': '"', '」': '"', '・': ' ', '…': '...', '（': '(', '）': ')' }

function attaches(t: Tok, prev: Tok | undefined): boolean {
  if (!prev) return true
  if (t.pos === '助動詞') return true
  if (t.pos_detail_1 === '接尾' || t.pos_detail_1 === '非自立') return true
  if (t.pos === '助詞' && t.pos_detail_1 === '接続助詞' && /^(て|で|ば|ちゃ)$/.test(t.surface_form)) return true
  if (t.pos === '動詞' && prev.pos === '動詞' && /^(て|で)$/.test(prev.surface_form)) return false
  return false
}

/** Readings from the sentence's own furigana, which beat kuromoji's guesses (二人 = ふたり, not ににん). */
export function furiReadings(toks: Tok[], furi: [string, string?][]): (string | undefined)[] {
  const segs: { a: number; b: number; kana: string; ruby: boolean }[] = []
  let pos = 0
  for (const [t, r] of furi) { segs.push({ a: pos, b: pos + t.length, kana: r ?? t, ruby: !!r }); pos += t.length }
  const out: (string | undefined)[] = []
  const used = new Set<number>()
  pos = 0
  for (const t of toks) {
    const a = pos, b = pos + t.surface_form.length
    pos = b
    const hit = segs.map((sg, i) => ({ ...sg, i })).filter((sg) => sg.a < b && sg.b > a)
    if (!hit.some((h) => h.ruby)) { out.push(undefined); continue }
    if (!hit.length) { out.push(undefined); continue }
    const first = hit[0], last = hit[hit.length - 1]
    if (first.a === a && last.b === b) out.push(hit.map((h) => h.kana).join(''))
    else if (hit.length === 1 && first.a <= a && first.b >= b) {
      // kuromoji split one furigana segment (a compound): give its whole reading to the first piece.
      out.push(used.has(first.i) ? '' : first.kana)
    } else out.push(undefined)
    used.add(first.i)
  }
  return out
}

export function tokensToRomaji(toks: Tok[], furi?: [string, string?][]): string {
  const fr = furi ? furiReadings(toks, furi) : []
  // Group tokens into words (kana), then romanize each word whole so っ before a glued ending survives (行って = itte).
  const parts: { kana?: string; text?: string }[] = []
  let prev: Tok | undefined
  toks.forEach((t, idx) => {
    if (t.pos === '記号' || PUNCT[t.surface_form]) {
      parts.push({ text: PUNCT[t.surface_form] ?? '' })
      prev = undefined
      return
    }
    let particle: string | undefined
    if (t.pos === '助詞' && t.surface_form === 'は') particle = 'wa'
    else if (t.pos === '助詞' && t.surface_form === 'へ') particle = 'e'
    else if (t.pos === '助詞' && t.surface_form === 'を') particle = 'o'
    const kana = toHiragana(fr[idx] ?? (t.reading && t.reading !== '*' ? t.reading : t.surface_form))
    const last = parts[parts.length - 1]
    if (!particle && prev && attaches(t, prev) && last?.kana !== undefined) last.kana += kana
    else parts.push(particle ? { text: ' ' + particle } : { kana })
    prev = t
  })
  let out = parts.map((p) => (p.kana !== undefined ? ' ' + toRomaji(p.kana) : p.text)).join('')
  out = out.replace(/\s+/g, ' ').replace(/\s+([.,!?)"])/g, '$1').replace(/([.,!?])(?=[a-z])/gi, '$1 ').trim()
  return out.charAt(0).toUpperCase() + out.slice(1)
}
