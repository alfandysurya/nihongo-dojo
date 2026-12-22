// npm run sentence-align: adds word colours to public/content/sentences.json. For each sentence, `a` lists which
// Japanese word matches which romaji word and English word (see alignLib.ts), so the app can colour them alike.
// `g` lists its verbs, particles and adjectives, which each have their own colour (see wordTypes.ts).
// Run after `npm run sentences`. Hand-checked pairs in curated/sentence-align/*.json (made with a language model and
// checked word by word) win; the dictionary matcher below only fills in sentences that have none.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import kuromoji from 'kuromoji'
import { furiReadings } from './romajiLib.ts'
import { alignSentence, type Align, type FullTok } from './alignLib.ts'
import { tokenize, typedSpans } from './wordTypes.ts'
import type { TypedSpan } from '../../src/content/types.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const P = (p: string) => resolve(root, p)
type S = { f: [string, string?][]; en: string; r?: string; a?: Align[]; g?: TypedSpan[] }
const all = JSON.parse(readFileSync(P('public/content/sentences.json'), 'utf8')) as Record<string, S[]>

// Glosses by written form: the course's words first, then the full lookup dictionary.
const gloss = new Map<string, string[]>()
for (const lv of ['n5', 'n4']) {
  const level = JSON.parse(readFileSync(P(`public/content/${lv}.json`), 'utf8')) as { words: { forms: string[]; reading: string; meanings: string[]; kanaOnly: boolean }[] }
  for (const w of level.words) for (const f of [...w.forms, ...(w.kanaOnly ? [w.reading] : [])]) if (!gloss.has(f)) gloss.set(f, w.meanings)
}
for (const f of readdirSync(P('public/content/lookup')).filter((f) => f.startsWith('w-'))) {
  for (const w of JSON.parse(readFileSync(P(`public/content/lookup/${f}`), 'utf8')) as { w: string; r: string; g: string[] }[]) {
    if (!gloss.has(w.w)) gloss.set(w.w, w.g)
    if (!gloss.has(w.r)) gloss.set(w.r, w.g)
  }
}

// Curated pairs: [japanese, romaji, english] substrings, in Japanese order.
const curated = new Map<string, [string, string, string][]>()
for (const f of readdirSync(P('curated/sentence-align')).filter((f) => f.endsWith('.json')))
  for (const { t, p } of JSON.parse(readFileSync(P(`curated/sentence-align/${f}`), 'utf8')) as { t: string; p: [string, string, string][] }[]) curated.set(t, p)

/** Turns curated substrings into offsets; drops any pair that is no longer in the sentence. */
function fromCurated(text: string, romaji: string, en: string, p: [string, string, string][]): Align[] {
  const out: Align[] = []
  const lower = romaji.toLowerCase()
  const used: [number, number][] = []
  let jc = 0, rc = 0
  for (const [ja, r, e] of p) {
    const ji = text.indexOf(ja, jc), ri = lower.indexOf(r.toLowerCase(), rc)
    const re = new RegExp(`(^|[^A-Za-z'])${e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z])`, 'g')
    let ei = -1
    for (let m; (m = re.exec(en)); ) {
      const st = m.index + m[1]!.length
      if (!used.some(([a, b]) => st < b && st + e.length > a)) { ei = st; break }
    }
    if (!ja || !r || !e || ji < 0 || ri < 0 || ei < 0) continue
    out.push([ji, ji + ja.length, ri, ri + r.length, ei, ei + e.length])
    used.push([ei, ei + e.length]); jc = ji + ja.length; rc = ri + r.length
  }
  return out
}

const tokenizer = await new Promise<kuromoji.Tokenizer<kuromoji.IpadicFeatures>>((ok, fail) =>
  kuromoji.builder({ dicPath: P('node_modules/kuromoji/dict') }).build((e, t) => (e ? fail(e) : ok(t))))
let n = 0, pairs = 0, fromList = 0
for (const list of Object.values(all)) for (const s of list) {
  const text = s.f.map(([t]) => t).join('')
  const cur = curated.get(text)
  if (cur) fromList++
  const toks = tokenizer.tokenize(text) as FullTok[]
  const a = cur ? fromCurated(text, s.r ?? '', s.en, cur) : alignSentence(text, s.r ?? '', s.en, toks, furiReadings(toks, s.f), (base, surface) => gloss.get(base) ?? gloss.get(surface))
  if (a.length) { s.a = a; pairs += a.length } else delete s.a
  s.g = typedSpans(tokenize(text, (t) => tokenizer.tokenize(t) as FullTok[]), s.f, s.r ?? '').spans
  n++
}
writeFileSync(P('public/content/sentences.json'), JSON.stringify(all))
console.log(`sentences.json: ${pairs} coloured word pairs in ${n} sentences (${fromList} from curated lists)`)
