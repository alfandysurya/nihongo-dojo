// npm run sentence-align: adds word colours to public/content/sentences.json. For each sentence, `a` lists which
// Japanese word matches which romaji word and English word (see alignLib.ts), so the app can colour them alike.
// Run after `npm run sentences`.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import kuromoji from 'kuromoji'
import { furiReadings } from './romajiLib.ts'
import { alignSentence, type Align, type FullTok } from './alignLib.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const P = (p: string) => resolve(root, p)
type S = { f: [string, string?][]; en: string; r?: string; a?: Align[] }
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

const tokenizer = await new Promise<kuromoji.Tokenizer<kuromoji.IpadicFeatures>>((ok, fail) =>
  kuromoji.builder({ dicPath: P('node_modules/kuromoji/dict') }).build((e, t) => (e ? fail(e) : ok(t))))
let n = 0, pairs = 0
for (const list of Object.values(all)) for (const s of list) {
  const text = s.f.map(([t]) => t).join('')
  const toks = tokenizer.tokenize(text) as FullTok[]
  const a = alignSentence(text, s.r ?? '', s.en, toks, furiReadings(toks, s.f), (base, surface) => gloss.get(base) ?? gloss.get(surface))
  if (a.length) { s.a = a; pairs += a.length } else delete s.a
  n++
}
writeFileSync(P('public/content/sentences.json'), JSON.stringify(all))
console.log(`sentences.json: ${pairs} coloured word pairs in ${n} sentences`)
