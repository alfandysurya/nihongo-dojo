import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildKanjiParts, type Sources } from './kanjiPartsLib.ts'

const src = (f: string) => readFileSync(resolve('sources/kanji-parts', f), 'utf8')
const sources: Sources = { kanjidict: src('kanjidict.txt'), radicals: src('radicals.txt'), radicalVariants: src('radicals_variants.txt'), phonetics: src('phonetics.txt'), kradfile: src('kradfile-u') }
const out = buildKanjiParts(sources, ['休', '晴', '時', '持', '洋', '生', '銀'])

describe('kanji parts', () => {
  it('breaks a compound ideograph into its parts', () => {
    expect(out['休']!.parts.map((p) => p.c)).toEqual(['亻', '木'])
    expect(out['休']!.sound).toBeNull()
  })
  it('finds the meaning and sound parts of a phono-semantic compound', () => {
    expect(out['晴']!.parts).toEqual([{ c: '日', m: 'sun', role: 'meaning' }, { c: '青', m: 'blue', role: 'sound' }])
    expect(out['晴']!.sound).toEqual({ c: '青', reading: 'セイ' })
    expect(out['晴']!.family.map((f) => f.c)).toContain('清')
  })
  it('lists app kanji first in the sound family and uses the kanji\'s own reading', () => {
    expect(out['時']!.family[0]).toMatchObject({ c: '持', app: true })
    expect(out['洋']!.sound!.reading).toBe('ヨウ')
  })
  it('uses Japanese side forms and leaves single-part kanji empty', () => {
    expect(out['銀']!.parts[0]!.c).toBe('金')
    expect(out['生']!.parts).toEqual([])
  })
})
