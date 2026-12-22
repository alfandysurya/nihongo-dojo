import { describe, expect, it } from 'vitest'
import { containsWord, needles, parseRuby, pickSentences, showsWord, type Furi, type SrcSentence } from './sentencesLib.ts'

describe('example sentences', () => {
  it('parses ruby html into furigana segments', () => {
    expect(parseRuby('<ruby><rb>私</rb><rp>(</rp><rt>わたし</rt><rp>)</rp></ruby>がご<ruby><rb>馳走</rb><rp>(</rp><rt>ちそう</rt><rp>)</rp></ruby>します。'))
      .toEqual([['私', 'わたし'], ['がご'], ['馳走', 'ちそう'], ['します。']])
  })
  it('matches inflected verbs by stem, but not inside other words', () => {
    expect(needles({ id: 'w', forms: ['食べる'], reading: 'たべる', kanaOnly: false, affix: '' })).toContain('食べ')
    expect(containsWord('朝ご飯を食べました。', '食べ')).toBe(true)
    expect(containsWord('秋分の日', '秋')).toBe(false)
    expect(containsWord('飲み物を差し上げましょうか。', '上げ')).toBe(false)
    expect(containsWord('私が見る', '見る')).toBe(true)
    expect(containsWord('彼女はブラインドを降ろした。', 'インド')).toBe(false)
    expect(containsWord('彼はインドへ行った。', 'インド')).toBe(true)
  })
  it('only takes sentences that read the word the way we teach it', () => {
    const s = (...furi: Furi[]): SrcSentence => ({ ja: furi.map((f) => f[0]).join(''), en: '', word: '', furi, grade: 5 })
    const w = (written: string, reading: string) => ({ id: 'w', forms: [written], reading, kanaOnly: false, affix: '' })
    expect(showsWord(s(['お'], ['金', 'かね'], ['がない。']), '金', w('金', 'きん'))).toBe(false)
    expect(showsWord(s(['金', 'きん'], ['の'], ['指輪', 'ゆびわ']), '金', w('金', 'きん'))).toBe(true)
    expect(showsWord(s(['角', 'かど'], ['を'], ['曲', 'ま'], ['がる。']), '曲', w('曲', 'きょく'))).toBe(false)
    expect(showsWord(s(['あの'], ['人気', 'にんき'], ['の'], ['店', 'みせ']), 'あの人', w('あの人', 'あのひと'))).toBe(false)
    expect(showsWord(s(['ご'], ['飯', 'はん'], ['を'], ['食', 'た'], ['べました。']), '食べ', w('食べる', 'たべる'))).toBe(true)
  })
  it('prefers short sentences with known kanji', () => {
    const mk = (ja: string, grade = 5): SrcSentence => ({ ja, en: ja, word: '', furi: [...ja].map((c): Furi => (c === '水' ? [c, 'みず'] : [c])), grade })
    const out = pickSentences([{ id: 'w', forms: ['水'], reading: 'みず', kanaOnly: false, affix: '' }], [mk('彼は水を飲んで鬱憤を晴らした。'), mk('水が飲みたい。'), mk('水を下さい。')], new Set(['水', '飲', '下']), 2)
    expect(out['w']!.map((s) => s.en)).toEqual(['水を下さい。', '水が飲みたい。'])
  })
})
