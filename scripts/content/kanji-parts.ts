// npm run kanji-parts: builds public/content/kanji-parts.json for every kanji in n5.json + n4.json.
// For each kanji: the parts it is built from (meaning part, sound part, other parts) with short meanings,
// and its "sound family": other kanji that share the sound part and usually its on reading.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildKanjiParts, type Sources } from './kanjiPartsLib.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const P = (p: string) => resolve(root, p)
const src = (f: string) => readFileSync(P(`sources/kanji-parts/${f}`), 'utf8')

const sources: Sources = {
  kanjidict: src('kanjidict.txt'),
  radicals: src('radicals.txt'),
  radicalVariants: src('radicals_variants.txt'),
  phonetics: src('phonetics.txt'),
  kradfile: src('kradfile-u'),
}
const appKanji: string[] = []
for (const lv of ['n5', 'n4']) {
  const level = JSON.parse(readFileSync(P(`public/content/${lv}.json`), 'utf8')) as { kanji: { char: string }[] }
  for (const k of level.kanji) appKanji.push(k.char)
}
const out = buildKanjiParts(sources, appKanji)
writeFileSync(P('public/content/kanji-parts.json'), JSON.stringify(out))
const n = Object.keys(out).length
const withSound = Object.values(out).filter((e) => e.sound).length
console.log(`kanji-parts.json: ${n} kanji, ${withSound} with a sound part`)
