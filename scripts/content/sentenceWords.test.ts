// @vitest-environment node
import kuromoji from 'kuromoji'
import { beforeAll, expect, it } from 'vitest'
import type { FullTok } from './alignLib.ts'
import { tapWords, type Entry } from './sentenceWords.ts'
import { tokenize } from './wordTypes.ts'

let cut: (t: string) => FullTok[]
beforeAll(async () => {
  const tk = await new Promise<kuromoji.Tokenizer<kuromoji.IpadicFeatures>>((ok, fail) =>
    kuromoji.builder({ dicPath: 'node_modules/kuromoji/dict' }).build((e, t) => (e ? fail(e) : ok(t))))
  cut = (t) => tk.tokenize(t) as FullTok[]
}, 30_000)

const words: Record<string, Entry[]> = {
  食べる: [{ id: 'eat', reading: 'たべる' }], 本: [{ id: 'counter', reading: 'ほん', suffix: true }, { id: 'book', reading: 'ほん' }], 森: [{ id: 'forest', reading: 'もり' }],
  人: [{ id: 'person', reading: 'ひと' }, { id: 'from', reading: 'じん', suffix: true }], 寝る: [{ id: 'sleep', reading: 'ねる' }], さん: [{ id: 'san', reading: 'さん' }],
}
const tapped = (...f: [string, string?][]) => {
  const text = f.map(([t]) => t).join('')
  return tapWords(tokenize(text, cut), f, (x) => words[x] ?? []).map(([a, b, ...rest]) => [text.slice(a, b), ...rest].join(' '))
}

it('takes a verb with its endings back to the dictionary, with the grammar of the ending', () => {
  expect(tapped(['本', 'ほん'], ['を'], ['食', 'た'], ['べています。'])).toEqual(['本 book', 'を p:を n5:o', '食べています eat n5:te-imasu'])
  expect(tapped(['寝', 'ね'], ['ませんでした。'])).toEqual(['寝ませんでした sleep n5:mashita'])
})

it('tells apart words written the same, and leaves names out', () => {
  expect(tapped(['二', 'に'], ['本', 'ほん'], ['です。'])).toEqual(['本 counter', 'です p:です n5:wa-desu'])
  expect(tapped(['タイ'], ['人', 'じん'], ['です。'])).toEqual(['人 from', 'です p:です n5:wa-desu'])
  expect(tapped(['森', 'もり'], ['さんです。'])).toEqual(['さん san', 'です p:です n5:wa-desu'])
})
