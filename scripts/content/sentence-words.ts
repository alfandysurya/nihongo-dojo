// Adds `t` (what each word is, for tapping it) to every example sentence, and collects the meanings of words outside the course in
// glossary.json. Runs after every script that writes sentences (see package.json).
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import kuromoji from 'kuromoji'
import type { GrammarContent, GrammarSentence, LevelContent, TapWord } from '../../src/content/types.ts'
import { sentenceFuri } from '../../src/domain/grammar.ts'
import type { FullTok } from './alignLib.ts'
import { tapWords, type Entry } from './sentenceWords.ts'
import { tokenize } from './wordTypes.ts'

const C = 'public/content'
const read = <T>(f: string) => JSON.parse(readFileSync(`${C}/${f}.json`, 'utf8')) as T
const forms = new Map<string, Entry[]>()
const add = (form: string, e: Entry) => { const l = forms.get(form); if (!l) forms.set(form, [e]); else if (!l.some((x) => x.id === e.id)) l.push(e) }
for (const lv of ['n5', 'n4']) for (const w of read<LevelContent>(lv).words)
  for (const x of new Set([...w.forms, w.written, ...(w.kanaOnly ? [w.reading] : [])])) add(x.replace(/[～〜]/g, ''), { id: w.id, reading: w.reading.replace(/[～〜]/g, ''), suffix: w.affix === 'suffix' })
// A course word written in kana here but in kanji on its card (だれ, おいしい), when only one word is read that way.
const byReading = new Map<string, Entry[]>()
for (const e of new Set([...forms.values()].flat())) if (!e.suffix) byReading.set(e.reading, [...(byReading.get(e.reading) ?? []).filter((x) => x.id !== e.id), e])
const course = new Set(forms.keys())
/** Words our sentences use in a sense the word lists don't give. */
const OWN: [form: string, reading: string, meaning: string][] = [
  ['人', 'じん', 'person from (a country)'], ['たす', 'たす', 'plus'], ['ひく', 'ひく', 'minus'], ['一月', 'いちがつ', 'January'], ['ある', 'ある', 'there is, to have (things)'],
  ['いる', 'いる', 'there is (people, animals)'], ['かく', 'かく', 'to draw, to write'], ['こと', 'こと', 'thing, fact; makes a verb a noun'], ['ほう', 'ほう', 'side; the … one of two'],
]
const meaning = new Map<string, [string, string, string]>()
for (const [w, r, m] of OWN) { const id = `${w}|${r}|own`; meaning.set(id, [w, r, m]); forms.set(w, [{ id, reading: r, suffix: r === 'じん' }, ...(r === 'じん' || w === '一月' ? (forms.get(w) ?? []).filter((e) => e.reading !== r) : [])]) }
for (const f of readdirSync(`${C}/lookup`).filter((f) => f.startsWith('w-')))
  for (const w of JSON.parse(readFileSync(`${C}/lookup/${f}`, 'utf8')) as { w: string; r: string; g: string[] }[]) {
    const id = `${w.w}|${w.r}`
    meaning.set(id, [w.w, w.r, w.g.slice(0, 3).join(', ')])
    if (!course.has(w.w)) add(w.w, { id, reading: w.r })
    if (!course.has(w.r) && w.w === w.r) add(w.r, { id, reading: w.r })
  }

const tokenizer = await new Promise<kuromoji.Tokenizer<kuromoji.IpadicFeatures>>((ok, fail) =>
  kuromoji.builder({ dicPath: 'node_modules/kuromoji/dict' }).build((e, t) => (e ? fail(e) : ok(t))))
const used = new Set<string>()
let count = 0
const taps = (f: [string, string?][]): TapWord[] => {
  const t = tapWords(tokenize(f.map(([x]) => x).join(''), (x) => tokenizer.tokenize(x) as FullTok[]), f, (x) => forms.get(x) ?? (byReading.get(x)?.length === 1 ? byReading.get(x)! : []))
  for (const [, , id] of t) if (meaning.has(id)) used.add(id)
  count += t.length
  return t
}
const sentences = read<Record<string, { f: [string, string?][]; t?: TapWord[] }[]>>('sentences')
for (const s of Object.values(sentences).flat()) s.t = taps(s.f)
const own = read<Record<string, GrammarSentence[]>>('word-sentences')
for (const s of Object.values(own).flat()) s.t = taps(sentenceFuri(s))
const grammar = read<GrammarContent>('grammar')
const patterns = new Set(grammar.patterns.map((p) => p.id))
for (const s of grammar.patterns.flatMap((p) => p.s)) s.t = taps(sentenceFuri(s))
for (const s of [...Object.values(sentences).flat(), ...Object.values(own).flat(), ...grammar.patterns.flatMap((p) => p.s)])
  for (const [, , , ...notes] of s.t!) for (const n of notes) if (!patterns.has(`grammar:${n}`)) throw new Error(`No grammar pattern ${n}`)
writeFileSync(`${C}/sentences.json`, JSON.stringify(sentences))
writeFileSync(`${C}/word-sentences.json`, JSON.stringify(own))
writeFileSync(`${C}/grammar.json`, JSON.stringify(grammar))
writeFileSync(`${C}/glossary.json`, JSON.stringify(Object.fromEntries([...used].sort().map((id) => [id, meaning.get(id)]))))
console.log(`${count} tappable words, ${used.size} of them explained in glossary.json`)
