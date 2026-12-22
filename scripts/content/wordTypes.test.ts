// @vitest-environment node
import { readFileSync } from 'node:fs'
import kuromoji from 'kuromoji'
import { beforeAll, expect, it } from 'vitest'
import type { GrammarContent, TypedSpan } from '../../src/content/types.ts'
import { romajiLine, sentenceText } from '../../src/domain/grammar.ts'
import type { FullTok } from './alignLib.ts'
import { tokenize, typedSpans } from './wordTypes.ts'

let cut: (t: string) => FullTok[]
beforeAll(async () => {
  const tk = await new Promise<kuromoji.Tokenizer<kuromoji.IpadicFeatures>>((ok, fail) =>
    kuromoji.builder({ dicPath: 'node_modules/kuromoji/dict' }).build((e, t) => (e ? fail(e) : ok(t))))
  cut = (t) => tk.tokenize(t) as FullTok[]
}, 30_000)

/** "v 食べます tabemasu" for each coloured stretch. */
const typed = (f: [string, string?][], romaji: string) => {
  const text = f.map(([t]) => t).join('')
  return typedSpans(tokenize(text, cut), f, romaji).spans.map(([a, b, x, y, k]) => `${k} ${text.slice(a, b)} ${romaji.slice(x, y)}`)
}

it('finds verbs with their endings, particles and adjectives; nouns and です stay plain', () => {
  expect(typed([['私', 'わたし'], ['は'], ['新', 'あたら'], ['しい'], ['本', 'ほん'], ['を'], ['読', 'よ'], ['んでいます。']], 'Watashi wa atarashii hon o yonde imasu.'))
    .toEqual(['p は wa', 'a 新しい atarashii', 'p を o', 'v 読んでいます yonde imasu'])
  expect(typed([['静', 'しず'], ['かな'], ['町', 'まち'], ['です。']], 'Shizuka na machi desu.')).toEqual(['a 静かな Shizuka na'])
  expect(typed([['医者', 'いしゃ'], ['じゃありません。']], 'Isha ja arimasen.')).toEqual([])
})

it('puts right what the dictionary gets wrong', () => {
  expect(typed([['水', 'みず'], ['を'], ['飲', 'の'], ['んだ。']], 'Mizu o nonda.')).toEqual(['p を o', 'v 飲んだ nonda'])
  expect(typed([['見', 'み'], ['ていただけませんか。']], 'Mite itadakemasen ka.')).toEqual(['v 見ていただけません Mite itadakemasen', 'p か ka'])
  expect(typed([['窓', 'まど'], ['が'], ['開', 'あ'], ['きます。']], 'Mado ga akimasu.')).toEqual(['p が ga', 'v 開きます akimasu'])
  expect(typed([['ひらがなしか'], ['書', 'か'], ['けません。']], 'Hiragana shika kakemasen.')).toEqual(['p しか shika', 'v 書けません kakemasen'])
})

it('every sentence in the app has its word types, in order and inside the text', () => {
  const read = (f: string) => JSON.parse(readFileSync(`public/content/${f}.json`, 'utf8')) as unknown
  const all: { ja: string; r: string; g?: TypedSpan[] }[] = [
    ...Object.values(read('sentences') as Record<string, { f: [string, string?][]; r: string; g?: TypedSpan[] }[]>).flat().map((s) => ({ ja: s.f.map(([t]) => t).join(''), r: s.r, g: s.g })),
    ...(read('grammar') as GrammarContent).patterns.flatMap((p) => p.s).map((s) => ({ ja: sentenceText(s), r: romajiLine(s), g: s.g })),
  ]
  for (const { ja, r, g } of all) {
    expect(g, ja).toBeDefined()
    let j = 0, k = 0
    for (const [a, b, x, y] of g!) {
      expect(a >= j && b > a && b <= ja.length && x >= k && y > x && y <= r.length, ja).toBe(true)
      j = b; k = y
    }
  }
})
