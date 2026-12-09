// npm run sentences: builds public/content/sentences.json, up to 2 example sentences per N5/N4 word.
// Source: Kanjium sentences.txt (from Tatoeba, CC BY 2.0 FR; Kanjium CC BY-SA 4.0).
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseSentences, pickSentences, type WordIn } from './sentencesLib.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const P = (p: string) => resolve(root, p)
const sentences = parseSentences(readFileSync(P('sources/kanji-parts/sentences.txt'), 'utf8'))
const words: WordIn[] = []
const known = new Set<string>()
for (const lv of ['n5', 'n4']) {
  const level = JSON.parse(readFileSync(P(`public/content/${lv}.json`), 'utf8')) as { kanji: { char: string }[]; words: WordIn[] }
  for (const k of level.kanji) known.add(k.char)
  words.push(...level.words)
}
const out = pickSentences(words, sentences, known)
writeFileSync(P('public/content/sentences.json'), JSON.stringify(out))
console.log(`sentences.json: ${Object.keys(out).length} of ${words.length} words have sentences (${sentences.length} source sentences)`)
