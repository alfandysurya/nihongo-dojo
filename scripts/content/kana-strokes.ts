// npm run kana-strokes: builds public/content/kana-strokes.json ({ [char]: stroke paths }) for every single kana
// character used by kana.json, from the KanjiVG files in sources/kanjivg (CC BY-SA 3.0).
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseKanjiVG } from './kanjiStudyLib.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const P = (p: string) => resolve(root, p)

const kana = JSON.parse(readFileSync(P('public/content/kana.json'), 'utf8')) as { kana: { char: string }[] }
const chars = [...new Set(kana.kana.flatMap((k) => [...k.char]))].sort()
const out: Record<string, string[]> = {}
const missing: string[] = []
for (const c of chars) {
  const file = P(`sources/kanjivg/${c.codePointAt(0)!.toString(16).padStart(5, '0')}.svg`)
  if (!existsSync(file)) { missing.push(c); continue }
  const { strokes } = parseKanjiVG(readFileSync(file, 'utf8'), () => undefined)
  if (strokes.length) out[c] = strokes
  else missing.push(c)
}
writeFileSync(P('public/content/kana-strokes.json'), JSON.stringify(out))
console.log(`kana-strokes.json: ${Object.keys(out).length} characters, ${missing.length} missing${missing.length ? ` (${missing.join(' ')})` : ''}`)
