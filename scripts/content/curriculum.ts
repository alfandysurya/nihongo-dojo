// Curriculum planning: groups items into units, skills and lessons. Frozen in curated/curriculum.json.
import { createHash } from 'node:crypto'
import type { Kana, Kanji, Lesson, Skill, Unit, Word } from '../../src/content/types.ts'

export interface TrackPlan {
  units: Unit[]
  skills: Skill[]
  lessons: Lesson[]
}
export interface CurriculumFile {
  version: 1
  hashes: Record<string, string> // lessonId -> hash of its items (detects hand edits)
  tracks: Record<'kana' | 'n5' | 'n4', TrackPlan>
}

export const itemsHash = (l: Lesson) =>
  createHash('sha1').update(JSON.stringify([l.newItemIds, l.itemIds])).digest('hex').slice(0, 8)

const pad = (n: number) => String(n).padStart(4, '0')

/** Splits n items into chunks of sizes as even as possible with at most `max` each. */
export function evenChunks<T>(items: T[], max: number): T[][] {
  if (items.length === 0) return []
  const k = Math.ceil(items.length / max)
  const out: T[][] = []
  let i = 0
  for (let c = 0; c < k; c++) {
    const size = Math.floor(items.length / k) + (c < items.length % k ? 1 : 0)
    out.push(items.slice(i, i + size))
    i += size
  }
  return out
}

class Builder {
  units: Unit[] = []
  skills: Skill[] = []
  lessons: Lesson[] = []
  private lessonNo: number
  private skillNo: number
  private unitNo: number
  track: string
  constructor(track: string, start?: TrackPlan) {
    this.track = track
    if (start) {
      this.units = start.units
      this.skills = start.skills
      this.lessons = start.lessons
    }
    this.lessonNo = this.lessons.reduce((m, l) => Math.max(m, Number(l.id.split(':')[2])), 0)
    this.skillNo = this.skills.length
    this.unitNo = this.units.length
  }
  unit(title: string): Unit {
    const u: Unit = { id: `unit:${this.track}:${String(++this.unitNo).padStart(2, '0')}`, title, skillIds: [] }
    this.units.push(u)
    return u
  }
  /** Adds a skill with its lessons: groups of new items, then a practice lesson. */
  skill(unit: Unit, kind: 'kana' | 'kanji' | 'vocab', title: string, groups: { title: string; ids: string[] }[], practice = true): Skill {
    const sk: Skill = { id: `skill:${this.track}:${String(++this.skillNo).padStart(3, '0')}`, title, kind, unitId: unit.id, lessonIds: [], itemIds: groups.flatMap(g => g.ids) }
    for (const g of groups) {
      const l: Lesson = { id: `lesson:${this.track}:${pad(++this.lessonNo)}`, kind, title: g.title, skillId: sk.id, newItemIds: g.ids, itemIds: [...g.ids] }
      this.lessons.push(l)
      sk.lessonIds.push(l.id)
    }
    if (practice) {
      const l: Lesson = { id: `lesson:${this.track}:${pad(++this.lessonNo)}`, kind, title: 'Practice', skillId: sk.id, newItemIds: [], itemIds: [...sk.itemIds] }
      this.lessons.push(l)
      sk.lessonIds.push(l.id)
    }
    this.skills.push(sk)
    unit.skillIds.push(sk.id)
    return sk
  }
  plan(): TrackPlan {
    return { units: this.units, skills: this.skills, lessons: this.lessons }
  }
}

// ---------- kana ----------

export function planKana(kana: Kana[]): TrackPlan {
  const b = new Builder('kana')
  const rowName: Record<string, string> = { a: 'Vowels', k: 'K row', s: 'S row', t: 'T row', n: 'N row', h: 'H row', m: 'M row', y: 'Y row', r: 'R row', w: 'W row and ん' }
  for (const script of ['h', 'k'] as const) {
    const name = script === 'h' ? 'Hiragana' : 'Katakana'
    const of = kana.filter(k => k.script === script)
    const u1 = b.unit(`${name}`)
    const basicRows: string[][] = [['a'], ['k'], ['s'], ['t'], ['n'], ['h'], ['m'], ['y'], ['r'], ['w', 'N']]
    for (const rows of basicRows) {
      const ks = of.filter(k => k.group === 'basic' && rows.includes(k.row)).sort((x, y) => rows.indexOf(x.row) - rows.indexOf(y.row) || x.col - y.col)
      const groups = evenChunks(ks, 3).map(c => ({ title: c.map(k => k.char).join(' '), ids: c.map(k => k.id) }))
      b.skill(u1, 'kana', `${name}: ${rowName[rows[0]]}`, groups)
    }
    const u2 = b.unit(`${name}: voiced sounds and combos`)
    const dak = of.filter(k => k.group === 'dakuten' && k.row !== 'p')
    b.skill(u2, 'kana', `${name}: dakuten (゛)`, ['g', 'z', 'd', 'b'].map(r => {
      const c = dak.filter(k => k.row === r)
      return { title: c.map(k => k.char).join(' '), ids: c.map(k => k.id) }
    }))
    const han = of.filter(k => k.row === 'p' && k.group === 'dakuten')
    b.skill(u2, 'kana', `${name}: handakuten (゜)`, [{ title: han.map(k => k.char).join(' '), ids: han.map(k => k.id) }])
    const comboSets: [string, string[]][] = [
      ['Combos 1', ['ky', 'sh', 'ch', 'ny']],
      ['Combos 2', ['hy', 'my', 'ry']],
      ['Combos 3', ['gy', 'j', 'by', 'py']],
    ]
    for (const [t, rows] of comboSets) {
      b.skill(u2, 'kana', `${name}: ${t}`, rows.map(r => {
        const c = of.filter(k => k.group === 'combo' && k.row === r)
        return { title: c.map(k => k.char).join(' '), ids: c.map(k => k.id) }
      }))
    }
  }
  return b.plan()
}

// ---------- levels ----------

export const THEME_ORDER = ['Phrases', 'Actions', 'Describing', 'Numbers', 'Time & calendar', 'People & family', 'Food & drink', 'Places & travel', 'Nature & weather', 'Body & health', 'School & work', 'Home & things', 'General']

function dominantTheme(words: Word[]): string {
  const c = new Map<string, number>()
  for (const w of words) c.set(w.theme, (c.get(w.theme) ?? 0) + 1)
  return [...c.entries()].sort((a, b) => b[1] - a[1] || THEME_ORDER.indexOf(a[0]) - THEME_ORDER.indexOf(b[0]))[0]?.[0] ?? 'General'
}

/** Splits a pool of words into vocab sets of 8-10; returns the sets and the words carried forward. */
function takeSets(pool: Word[], final: boolean): { sets: Word[][]; rest: Word[] } {
  const n = pool.length
  if (n === 0) return { sets: [], rest: [] }
  if (final) {
    if (n <= 10) return { sets: [pool], rest: [] }
    const k = Math.max(1, Math.round(n / 9))
    return { sets: evenChunks(pool, Math.ceil(n / k)), rest: [] }
  }
  const kEven = Math.ceil(n / 10)
  if (kEven <= Math.floor(n / 8)) return { sets: evenChunks(pool, 10), rest: [] }
  const k = Math.floor(n / 8)
  if (k === 0) return { sets: [], rest: pool }
  const sets: Word[][] = []
  let used = 0
  let extra = n - 8 * k
  for (let i = 0; i < k; i++) {
    const add = Math.min(2, extra)
    extra -= add
    sets.push(pool.slice(used, used + 8 + add))
    used += 8 + add
  }
  return { sets, rest: pool.slice(used) }
}

const themeIdx = (t: string) => THEME_ORDER.indexOf(t)

export function planLevel(level: 'n5' | 'n4', kanji: Kanji[], words: Word[]): TrackPlan {
  const b = new Builder(level)
  const ordered = [...kanji].sort((a, c) => (a.freq ?? 1e9) - (c.freq ?? 1e9) || a.strokes - c.strokes || a.char.localeCompare(c.char))
  const nSkills = Math.max(1, Math.floor(ordered.length / 6))
  const kanjiGroups = evenChunks(ordered, Math.ceil(ordered.length / nSkills))
  const skillIndex = new Map<string, number>()
  kanjiGroups.forEach((g, i) => g.forEach(k => skillIndex.set(k.id, i)))

  // when does each word become available
  const pos = new Map<string, number>()
  const spread: Word[] = []
  const anchored: Word[][] = kanjiGroups.map(() => [])
  for (const w of words) {
    const idx = w.kanjiIds.map(id => skillIndex.get(id)).filter((x): x is number => x !== undefined)
    if (w.kanaOnly || idx.length === 0) spread.push(w)
    else {
      const p = Math.max(...idx)
      pos.set(w.id, p)
      anchored[p].push(w)
    }
  }
  spread.sort((a, c) => themeIdx(a.theme) - themeIdx(c.theme))
  spread.forEach((w, j) => anchored[Math.floor((j * kanjiGroups.length) / spread.length)].push(w))

  const themeCount = new Map<string, number>()
  let unit: Unit | null = null
  let carry: Word[] = []
  const unitSize = 4
  kanjiGroups.forEach((g, i) => {
    if (i % unitSize === 0) unit = b.unit(`Unit ${i / unitSize + 1}`)
    const groups = evenChunks(g, 4).map(c => ({ title: c.map(k => k.char).join(' '), ids: c.map(k => k.id) }))
    b.skill(unit!, 'kanji', `Kanji: ${g.map(k => k.char).join('')}`, groups)
    const last = i === kanjiGroups.length - 1
    const pool = [...carry, ...anchored[i]].sort((a, c) => themeIdx(a.theme) - themeIdx(c.theme))
    const { sets, rest } = takeSets(pool, last)
    carry = rest
    for (const s of sets) {
      const th = dominantTheme(s)
      const cnt = (themeCount.get(th) ?? 0) + 1
      themeCount.set(th, cnt)
      const lessons = evenChunks(s, 5).map(c => ({ title: c.slice(0, 3).map(w => w.written).join(', '), ids: c.map(w => w.id) }))
      b.skill(unit!, 'vocab', cnt === 1 ? th : `${th} ${cnt}`, lessons)
    }
  })
  return b.plan()
}

/** Append new items (not in any lesson yet) as new skills and lessons at the end of a track. */
export function appendNew(level: 'n5' | 'n4', plan: TrackPlan, kanji: Kanji[], words: Word[]): { plan: TrackPlan; added: number } {
  const covered = new Set(plan.lessons.flatMap(l => l.newItemIds))
  const newKanji = kanji.filter(k => !covered.has(k.id))
  const newWords = words.filter(w => !covered.has(w.id))
  if (!newKanji.length && !newWords.length) return { plan, added: 0 }
  const b = new Builder(level, plan)
  const unit = b.unit('More')
  const ordered = [...newKanji].sort((a, c) => (a.freq ?? 1e9) - (c.freq ?? 1e9) || a.strokes - c.strokes)
  evenChunks(ordered, 8).forEach(g => {
    b.skill(unit, 'kanji', `Kanji: ${g.map(k => k.char).join('')}`, evenChunks(g, 4).map(c => ({ title: c.map(k => k.char).join(' '), ids: c.map(k => k.id) })))
  })
  const sorted = [...newWords].sort((a, c) => themeIdx(a.theme) - themeIdx(c.theme))
  evenChunks(sorted, 10).forEach(s => {
    b.skill(unit, 'vocab', `${dominantTheme(s)} (new)`, evenChunks(s, 5).map(c => ({ title: c.slice(0, 3).map(w => w.written).join(', '), ids: c.map(w => w.id) })))
  })
  return { plan: b.plan(), added: newKanji.length + newWords.length }
}
