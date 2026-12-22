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
  constructor(track: string, start?: TrackPlan, firstLessonNo = 1) {
    this.track = track
    if (start) {
      this.units = start.units
      this.skills = start.skills
      this.lessons = start.lessons
    }
    this.lessonNo = this.lessons.reduce((m, l) => Math.max(m, Number(l.id.split(':')[2])), firstLessonNo - 1)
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

const themeIdx = (t: string) => THEME_ORDER.indexOf(t)

const byTheme = (a: Word, c: Word) => themeIdx(a.theme) - themeIdx(c.theme)
const byFreq = (a: Kanji, c: Kanji) => (a.freq ?? 1e9) - (c.freq ?? 1e9) || a.strokes - c.strokes || a.char.localeCompare(c.char)

/** The path was regrouped by textbook lesson after release. Lesson ids start here so none matches a lesson finished on the old path. */
export const BOOK_FIRST_LESSON_NO = 2001

function addKanji(b: Builder, unit: Unit, kanji: Kanji[]) {
  for (const g of evenChunks(kanji, 8)) {
    b.skill(unit, 'kanji', `Kanji: ${g.map(k => k.char).join('')}`, evenChunks(g, 4).map(c => ({ title: c.map(k => k.char).join(' '), ids: c.map(k => k.id) })))
  }
}
function addWords(b: Builder, unit: Unit, words: Word[]) {
  const used = new Map<string, number>()
  for (const s of evenChunks([...words].sort(byTheme), 10)) {
    const th = dominantTheme(s)
    const n = (used.get(th) ?? 0) + 1
    used.set(th, n)
    b.skill(unit, 'vocab', n === 1 ? th : `${th} ${n}`, evenChunks(s, 5).map(c => ({ title: c.slice(0, 3).map(w => w.written).join(', '), ids: c.map(w => w.id) })))
  }
}

/** Shares the level's kanji out evenly over the book lessons, each as close as possible to a lesson whose words use it.
 *  Kanji that no book word uses are returned as `rest`. */
function shareKanji(kanji: Kanji[], wordsByLesson: Map<number, Word[]>, from: number, to: number): { byLesson: Map<number, Kanji[]>; rest: Kanji[] } {
  const uses = new Map<string, number[]>()
  for (const [no, ws] of wordsByLesson) for (const w of ws) for (const id of w.kanjiIds) uses.set(id, [...(uses.get(id) ?? []), no])
  const firstUse = (k: Kanji) => Math.min(...uses.get(k.id)!)
  let left = kanji.filter(k => uses.has(k.id)).sort((a, c) => firstUse(a) - firstUse(c) || byFreq(a, c))
  const byLesson = new Map<number, Kanji[]>()
  for (let no = from; no <= to; no++) {
    const rank = (k: Kanji) => (uses.get(k.id)!.includes(no) ? 0 : firstUse(k) < no ? 1 : 2)
    const pick = [...left].sort((a, c) => rank(a) - rank(c)).slice(0, Math.ceil(left.length / (to - no + 1)))
    byLesson.set(no, pick)
    left = left.filter(k => !pick.includes(k))
  }
  return { byLesson, rest: kanji.filter(k => !uses.has(k.id)).sort(byFreq) }
}

/** N5 = Minna no Nihongo I (lessons 1-25), N4 = II (26-50), one unit per book lesson, then the JLPT items the book does not teach.
 *  `bookLesson` maps word ids to lesson numbers. A JLPT N5 word that only book II teaches stays on the N5 path, in its extras. */
export function planBook(kanji: Kanji[], words: Word[], bookLesson: Map<string, number>): { n5: TrackPlan; n4: TrackPlan } {
  const byLesson = new Map<number, Word[]>()
  const extras: Record<'n5' | 'n4', Word[]> = { n5: [], n4: [] }
  for (const w of words) {
    const no = bookLesson.get(w.id)
    if (no === undefined || (w.level === 'n5' && no > 25)) extras[w.level].push(w)
    else byLesson.set(no, [...(byLesson.get(no) ?? []), w])
  }
  const level = (lv: 'n5' | 'n4', from: number, to: number): TrackPlan => {
    const b = new Builder(lv, undefined, BOOK_FIRST_LESSON_NO)
    const used = new Map([...byLesson].filter(([no]) => no <= to))
    const share = shareKanji(kanji.filter(k => k.level === lv), used, from, to)
    for (let no = from; no <= to; no++) {
      const unit = b.unit(`Lesson ${no}`)
      addKanji(b, unit, share.byLesson.get(no) ?? [])
      addWords(b, unit, byLesson.get(no) ?? [])
    }
    const unit = b.unit(`JLPT ${lv.toUpperCase()} extras`)
    addKanji(b, unit, share.rest)
    addWords(b, unit, extras[lv])
    return b.plan()
  }
  return { n5: level('n5', 1, 25), n4: level('n4', 26, 50) }
}

/** Append new items (not in `covered`, the items of every track's lessons) as new skills and lessons at the end of a track. */
export function appendNew(level: 'n5' | 'n4', plan: TrackPlan, kanji: Kanji[], words: Word[], covered: Set<string>): { plan: TrackPlan; added: number } {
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
