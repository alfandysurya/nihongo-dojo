// @vitest-environment node
// Content tests over the committed public/content output (TSD "Testing": Content and Pipeline snapshots).
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import Papa from 'papaparse'
import { describe, expect, it } from 'vitest'
import { buildIndex, toExample, type ExampleSentence } from './load'
import { shardBucket } from './shard'
import { PARTICLES } from '../domain/particles'
import type { GrammarContent, GrammarSentence, KanaContent, LevelContent, LookupKanji, Manifest, TapWord } from './types'

const dir = join(process.cwd(), 'public/content')
const read = <T>(f: string) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as T
const kana = read<KanaContent>('kana.json')
const n5 = read<LevelContent>('n5.json')
const n4 = read<LevelContent>('n4.json')
const grammar = read<GrammarContent>('grammar.json')
const manifest = read<Manifest>('manifest.json')
const csvRows = (f: string) => Papa.parse(readFileSync(join(process.cwd(), 'sources', f), 'utf8'), { header: true, skipEmptyLines: true }).data.length
const idx = buildIndex({ kana, n5, n4, grammar })

describe('counts', () => {
  it('word counts equal the JLPT rows plus the added textbook words', () => {
    const added = (t: LevelContent) => t.words.filter(w => w.id.startsWith('word:book:')).length
    expect([csvRows('n5.csv'), csvRows('n4.csv')]).toEqual([718, 668])
    expect(n5.words.length - added(n5)).toBe(718)
    expect(n4.words.length - added(n4)).toBe(668)
    expect(added(n5) + added(n4)).toBe(csvRows('../curated/extra-words.csv'))
  })
  it('kanji counts match the accepted run', () => {
    expect([n5.kanji.length, n4.kanji.length]).toEqual([149, 216])
    expect(manifest.counts['kanji.n5']).toBe(149)
    expect(manifest.counts['kanji.n4']).toBe(216)
  })
  it('kana counts', () => {
    expect(kana.kana.filter(k => k.script === 'h')).toHaveLength(104)
    expect(kana.kana.filter(k => k.script === 'k')).toHaveLength(104)
  })
  it('manifest content version matches files', () => {
    expect(kana.contentVersion).toBe(manifest.contentVersion)
    expect(n5.contentVersion).toBe(manifest.contentVersion)
    expect(n4.contentVersion).toBe(manifest.contentVersion)
  })
})

describe('ids and references', () => {
  const ids: string[] = [...kana.kana.map(k => k.id), ...n5.kanji.map(k => k.id), ...n4.kanji.map(k => k.id), ...n5.words.map(w => w.id), ...n4.words.map(w => w.id)]
  it('are unique and free of ; and ～', () => {
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id).not.toMatch(/[;～]/)
  })
  it('kanjiIds, wordIds, twin and look-alike ids resolve', () => {
    for (const w of [...n5.words, ...n4.words]) for (const id of w.kanjiIds) expect(idx.kanjiById.has(id), `${w.id} -> ${id}`).toBe(true)
    for (const k of [...n5.kanji, ...n4.kanji]) for (const id of k.wordIds) expect(idx.wordById.has(id), `${k.id} -> ${id}`).toBe(true)
    for (const k of kana.kana) for (const id of [k.twinId, ...k.lookAlikes]) expect(idx.kanaById.has(id), `${k.id} -> ${id}`).toBe(true)
  })
  it('every look-alike pair has a short tip', () => {
    for (const k of kana.kana) for (const id of k.lookAlikes) {
      const o = idx.kanaById.get(id)!
      const tip = kana.tips[[k.char, o.char].sort().join('')]
      expect(tip, `${k.char}/${o.char}`).toBeTruthy()
      expect(tip!.length, `${k.char}/${o.char}`).toBeLessThanOrEqual(90)
    }
  })
  it('every lesson item exists, and each item is introduced once', () => {
    for (const t of [kana, n5, n4]) {
      const seen = new Map<string, number>()
      for (const l of t.lessons) {
        for (const id of [...l.newItemIds, ...l.itemIds]) expect(idx.item(id), `${l.id} -> ${id}`).toBeDefined()
        for (const id of l.newItemIds) seen.set(id, (seen.get(id) ?? 0) + 1)
        expect(idx.skillById.has(l.skillId)).toBe(true)
        expect(l.id).toMatch(new RegExp(`^lesson:${t.id}:\\d{4}$`))
      }
      for (const s of t.skills) {
        expect(idx.unitById.has(s.unitId)).toBe(true)
        for (const lid of s.lessonIds) expect(idx.lessonById.has(lid)).toBe(true)
      }
      for (const [id, n] of seen) expect(n, id).toBe(1)
    }
    expect(kana.lessons.flatMap(l => l.newItemIds)).toHaveLength(208)
    // N5 and N4 follow the textbook, so an N4 word can be taught on the N5 path: together they cover everything once.
    const taught = [...n5.lessons, ...n4.lessons].flatMap(l => l.newItemIds)
    expect(new Set(taught).size).toBe(taught.length)
    expect(taught).toHaveLength(n5.kanji.length + n5.words.length + n4.kanji.length + n4.words.length)
  })
  it('the paths are book lessons 1-25 and 26-50, then the JLPT extras', () => {
    const titles = (from: number, level: string) => [...Array.from({ length: 25 }, (_, i) => `Lesson ${from + i}`), `JLPT ${level} extras`]
    expect(n5.units.map(u => u.title)).toEqual(titles(1, 'N5'))
    expect(n4.units.map(u => u.title)).toEqual(titles(26, 'N4'))
  })
  it('every N5 list word is on the N5 path', () => {
    const path = new Set(n5.lessons.flatMap(l => l.newItemIds))
    expect(n5.words.filter(w => !path.has(w.id))).toEqual([])
  })
  it('no lesson id was used on the path before the regrouping (0001-0325)', () => {
    for (const l of [...n5.lessons, ...n4.lessons]) expect(Number(l.id.split(':')[2])).toBeGreaterThan(2000)
  })
  it('kanji are taught before the words that use them, or the word shows furigana', () => {
    const taught = new Set<string>()
    for (const t of [n5, n4]) {
      for (const l of t.lessons)
        for (const id of l.newItemIds) {
          if (id.startsWith('kanji:')) taught.add(id)
          else {
            const w = idx.wordById.get(id)!
            if (!w.kanaOnly && !w.showFurigana) for (const k of w.kanjiIds) expect(taught.has(k), `${w.written} needs ${k}`).toBe(true)
          }
        }
    }
  })
})

describe('field rules', () => {
  const kanjiAll = [...n5.kanji, ...n4.kanji]
  const wordsAll = [...n5.words, ...n4.words]
  it('every kanji has a primary meaning and quiz readings', () => {
    for (const k of kanjiAll) {
      expect(k.primaryMeaning, k.char).toBeTruthy()
      expect(k.quizReadings.length, k.char).toBeGreaterThan(0)
      expect(k.quizReadings.length).toBeLessThanOrEqual(3)
      for (const r of k.quizReadings) expect(r).toMatch(/^[ぁ-ゖー]+$/)
    }
  })
  it('every word has a kana reading, meanings and a theme', () => {
    for (const w of wordsAll) {
      expect(w.reading, w.id).toMatch(/^[ぁ-ゖァ-ヺー]+$/)
      expect(w.meanings.length, w.id).toBeGreaterThan(0)
      expect(w.theme).toBeTruthy()
      expect(w.written).not.toMatch(/[;～]/)
      expect(w.furigana.map(f => f[0]).join('')).toBe(w.written)
      if (w.kanaOnly) expect(w.kanjiIds).toEqual([])
    }
  })
  it('affixes are marked', () => {
    const affixes = wordsAll.filter(w => w.affix)
    expect(affixes.length).toBeGreaterThanOrEqual(71)
    expect(wordsAll.find(w => w.written === 'お')?.affix).toBe('prefix')
    expect(wordsAll.find(w => w.written === '円')?.affix).toBe('suffix')
  })
  it('lesson shapes: kanji 2-4 new per lesson, vocab 4-5, practice has no new items', () => {
    for (const t of [n5, n4]) {
      for (const l of t.lessons) {
        if (l.title === 'Practice') expect(l.newItemIds).toEqual([])
        else if (l.kind === 'kanji') expect(l.newItemIds.length).toBeGreaterThanOrEqual(2), expect(l.newItemIds.length).toBeLessThanOrEqual(4)
        else expect(l.newItemIds.length).toBeLessThanOrEqual(5)
      }
      for (const s of t.skills.filter(s => s.kind === 'kanji')) expect(s.itemIds.length).toBeGreaterThanOrEqual(4), expect(s.itemIds.length).toBeLessThanOrEqual(8)
    }
  })
})

describe('snapshots', () => {
  it('曜 is N5 with よう', () => {
    const k = idx.kanjiByChar.get('曜')!
    expect(k.level).toBe('n5')
    expect(k.quizReadings).toContain('よう')
  })
  it('分 is N5 and 始 is N4', () => {
    expect(idx.kanjiByChar.get('分')!.level).toBe('n5')
    expect(idx.kanjiByChar.get('始')!.level).toBe('n4')
  })
  it('会う links to 会 with furigana', () => {
    const w = n5.words.find(w => w.written === '会う')!
    expect(w.kanjiIds).toEqual(['kanji:会'])
    expect(w.furigana).toEqual([['会', 'あ'], ['う']])
    expect(idx.kanjiByChar.get('会')!.wordIds).toContain(w.id)
  })
  it('multi-form rows keep the first form as main', () => {
    const w = n5.words.find(w => w.written === '足')!
    expect(w.forms).toEqual(['足', '脚'])
    expect(w.meanings).toEqual(['foot', 'leg'])
  })
  it('kana-only words and affixes', () => {
    const w = n5.words.find(w => w.written === 'これ')!
    expect(w.kanaOnly).toBe(true)
    expect(w.furigana).toEqual([['これ']])
  })
  it('kana table: look-alikes and variants', () => {
    const shi = idx.kanaById.get('kana:h:shi')!
    expect(shi.alt).toContain('si')
    expect(idx.kanaById.get('kana:k:shi')!.lookAlikes).toContain('kana:k:tsu')
    expect(idx.kanaById.get('kana:h:sa')!.lookAlikes).toContain('kana:h:chi')
    expect(idx.kanaById.get('kana:h:sha')!.char).toBe('しゃ')
    expect(idx.kanaById.get('kana:h:sha')!.alt).toContain('sya')
  })
})

describe('lookup shards', () => {
  it('kanji shards hold every kanji under their bucket', () => {
    const files = readdirSync(join(dir, 'lookup'))
    expect(files.some(f => f.startsWith('k-'))).toBe(true)
    const shard = read<LookupKanji[]>(`lookup/k-${shardBucket('曜')}.json`)
    const e = shard.find(k => k.c === '曜')!
    expect(e.m[0]).toBe('weekday')
    expect(e.on).toContain('ヨウ')
  })
  it('word shards index by written and reading', () => {
    const byWritten = read<{ w: string; r: string; g: string[] }[]>(`lookup/w-${shardBucket('猫')}.json`)
    expect(byWritten.some(w => w.w === '猫')).toBe(true)
  })
})

describe('example sentences', () => {
  const own = read<Record<string, GrammarSentence[]>>('word-sentences.json')
  const tatoeba = read<Record<string, ExampleSentence[]>>('sentences.json')
  const glossary = read<Record<string, [string, string, string]>>('glossary.json')
  const all: { text: string; t?: TapWord[] }[] = [
    ...Object.values(tatoeba).flat(), ...[...Object.values(own).flat(), ...grammar.patterns.flatMap(p => p.s)].map(toExample),
  ].map(s => ({ text: s.f.map(([x]) => x).join(''), t: s.t }))

  it('every tappable word leads to a meaning and to grammar the course has', () => {
    for (const { text, t } of all) {
      let at = 0
      expect(t, text).toBeTruthy()
      for (const [a, b, id, ...patterns] of t!) {
        expect(a >= at && b > a && b <= text.length, text).toBe(true)
        at = b
        expect(id.startsWith('p:') ? PARTICLES[id.slice(2)] : idx.wordById.get(id) ?? glossary[id], `${id} in ${text}`).toBeTruthy()
        for (const p of patterns) expect(idx.grammarById.has(`grammar:${p}`), p).toBe(true)
      }
    }
  })
  it('our own sentences belong to a course word and box it', () => {
    for (const [id, list] of Object.entries(own)) {
      expect(idx.wordById.has(id), id).toBe(true)
      for (const s of list) expect(toExample(s).at, s.en).toBeDefined()
    }
  })
})
