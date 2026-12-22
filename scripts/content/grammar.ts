// Builds public/content/grammar.json from curated/grammar/*.txt: npm run grammar
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildGrammar, checkGrammar } from './grammarLib.ts'

const read = (f: string) => readFileSync(join('curated/grammar', f), 'utf8')
const g = buildGrammar([
  { level: 'n5', title: 'N5 · Minna no Nihongo I', text: read('minna-1.txt') },
  { level: 'n4', title: 'N4 · Minna no Nihongo II', text: read('minna-2.txt') },
])
const bad = checkGrammar(g)
if (bad.length) {
  console.error(bad.join('\n'))
  process.exit(1)
}
writeFileSync('public/content/grammar.json', JSON.stringify(g))
console.log(`${g.patterns.length} patterns, ${g.lessons.length} lessons, ${g.patterns.reduce((n, p) => n + p.s.length, 0)} sentences`)
