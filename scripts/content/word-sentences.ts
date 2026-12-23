// npm run word-sentences: builds public/content/word-sentences.json, our own example sentences for the course's words, from
// curated/word-sentences/lesson-NN.txt. "# 学生 がくせい" starts a word (add "suffix" or "prefix" for one with the same spelling);
// each line under it is a sentence in the format of the grammar files (see grammarLib.ts), where * marks the word itself.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import kuromoji from 'kuromoji'
import type { GrammarSentence, LevelContent } from '../../src/content/types.ts'
import { romajiLine, sentenceFuri, sentenceText } from '../../src/domain/grammar.ts'
import type { FullTok } from './alignLib.ts'
import { checkSentence, parseSentence } from './grammarLib.ts'
import { tokenize, typedSpans } from './wordTypes.ts'

const words = (['n5', 'n4'] as const).flatMap((lv) => (JSON.parse(readFileSync(`public/content/${lv}.json`, 'utf8')) as LevelContent).words)
const bare = (s: string) => s.replace(/[～〜]/g, '')
const tokenizer = await new Promise<kuromoji.Tokenizer<kuromoji.IpadicFeatures>>((ok, fail) =>
  kuromoji.builder({ dicPath: 'node_modules/kuromoji/dict' }).build((e, t) => (e ? fail(e) : ok(t))))

const out: Record<string, GrammarSentence[]> = {}
const bad: string[] = [], seen = new Set<string>()
for (const file of readdirSync('curated/word-sentences').filter((f) => f.endsWith('.txt')).sort()) {
  for (const block of readFileSync(`curated/word-sentences/${file}`, 'utf8').split(/^# /m).slice(1)) {
    const [head, ...lines] = block.trim().split('\n')
    const [written, reading, affix] = head!.split(' ')
    const same = words.filter((w) => bare(w.written) === bare(written!) && bare(w.reading) === bare(reading!))
    const word = same.length > 1 ? same.find((w) => w.affix === (affix ?? '')) : same[0]
    if (!word) { bad.push(`${file}: no course word "${head}"`); continue }
    if (out[word.id]) bad.push(`${file}: "${head}" twice`)
    out[word.id] = lines.filter(Boolean).map((line) => {
      const s = parseSentence(line)
      delete s.order
      const ja = sentenceText(s)
      if (seen.has(ja)) bad.push(`${head}: "${ja}" twice`)
      seen.add(ja)
      bad.push(...checkSentence(s, head!))
      if (!s.c.some((c) => c.main)) bad.push(`${head}: word not marked in "${ja}"`)
      const typed = typedSpans(tokenize(ja, (t) => tokenizer.tokenize(t) as FullTok[]), sentenceFuri(s), romajiLine(s))
      if (typed.lost.length) bad.push(`${ja}: romaji of ${typed.lost.join(', ')} not found`)
      s.g = typed.spans
      return s
    })
  }
}
if (bad.length) { console.error(bad.join('\n')); process.exit(1) }
writeFileSync('public/content/word-sentences.json', JSON.stringify(out))
console.log(`word-sentences.json: ${seen.size} sentences for ${Object.keys(out).length} words`)
