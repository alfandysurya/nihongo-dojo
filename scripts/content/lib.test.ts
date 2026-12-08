// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { alignFurigana, parseRow, readingMap, splitMeanings } from './lib.ts'

describe('parseRow', () => {
  it('multi-form rows keep the first form as main', () => {
    const p = parseRow({ expression: '足; 脚', reading: 'あし', meaning: 'foot; leg' })
    expect(p.written).toBe('足')
    expect(p.forms).toEqual(['足', '脚'])
    expect(p.meanings).toEqual(['foot', 'leg'])
  })
  it('affixes lose the tilde', () => {
    expect(parseRow({ expression: '～円', reading: '～えん', meaning: 'Yen' })).toMatchObject({ written: '円', reading: 'えん', affix: 'suffix' })
    expect(parseRow({ expression: 'お～', reading: 'お～', meaning: 'honorable ~' })).toMatchObject({ written: 'お', affix: 'prefix', kanaOnly: true })
  })
  it('brackets are removed before splitting meanings', () => {
    expect(splitMeanings('busy (people, days)')).toEqual(['busy'])
    expect(splitMeanings('to meet, to see')).toEqual(['to meet', 'to see'])
  })
})

describe('alignFurigana', () => {
  const lookup = (ch: string) => ({ 食: readingMap(['ショク'], ['た.べる']), 物: readingMap(['ブツ'], ['もの']) } as Record<string, ReturnType<typeof readingMap>>)[ch]
  it('aligns kanji and kana runs', () => {
    expect(alignFurigana('食べ物', ['たべもの'], lookup).furigana).toEqual([['食', 'た'], ['べ'], ['物', 'もの']])
  })
  it('falls back to whole-word ruby', () => {
    const a = alignFurigana('食べ物', ['ぜんぜん'], lookup)
    expect(a.status).toBe('fallback')
    expect(a.furigana).toEqual([['食べ物', 'ぜんぜん']])
  })
})
