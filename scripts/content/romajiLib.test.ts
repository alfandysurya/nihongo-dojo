// @vitest-environment node
import { resolve } from 'node:path'
import kuromoji from 'kuromoji'
import { beforeAll, describe, expect, it } from 'vitest'
import { tokensToRomaji, type Tok } from './romajiLib.ts'

let tk: kuromoji.Tokenizer<kuromoji.IpadicFeatures>
beforeAll(async () => {
  tk = await new Promise((ok, fail) => kuromoji.builder({ dicPath: resolve('node_modules/kuromoji/dict') }).build((e, t) => (e ? fail(e) : ok(t))))
}, 30000)
const r = (ja: string, f?: [string, string?][]) => tokensToRomaji(tk.tokenize(ja) as Tok[], f)

describe('sentence romaji', () => {
  it('spaces words and reads particles as spoken', () => {
    expect(r('私はスーパーでよく彼女と会う。')).toBe('Watashi wa suupaa de yoku kanojo to au.')
    expect(r('学校へ行って、本を読む。')).toBe('Gakkou e itte, hon o yomu.')
  })
  it('prefers the furigana reading', () => {
    expect(r('二人は面と向かった。', [['二人', 'ふたり'], ['は'], ['面', 'めん'], ['と'], ['向', 'む'], ['かった。']])).toBe('Futari wa men to mukatta.')
  })
})
