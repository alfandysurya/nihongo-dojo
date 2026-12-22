// npm run content: pinned sources + curated edits -> public/content/*.json. See docs/TSD.md "Content pipeline".
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import Papa from 'papaparse'
import { kana } from '../../curated/kana.ts'
import { lookalikeTips } from '../../curated/kana-lookalikes.ts'
import { shardBucket } from '../../src/content/shard.ts'
import { BOOK_WORD_PREFIX } from '../../src/content/types.ts'
import type { Kanji, KanaContent, Level, LevelContent, LookupKanji, LookupWord, Manifest, Word } from '../../src/content/types.ts'
import { alignFurigana, clean, isKanjiChar, KANA_ONLY_RE, matchBase, parseRow, readingMap, toHira, toKata, type KanjiReadings } from './lib.ts'
import { appendNew, itemsHash, planBook, planKana, type CurriculumFile, type TrackPlan } from './curriculum.ts'
import { seedTheme, THEMES } from './themes.ts'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const P = (...s: string[]) => join(ROOT, ...s)
const OUT = P('public/content')
const ACCEPT_COUNTS = process.argv.includes('--accept-counts')
/** A kanji moves up one level when it appears in at least this many of that level's words. */
const THRESHOLD = 2
const PRIORITIES = new Set(['ichi1', 'news1', 'spec1', 'gai1'])

const errors: string[] = []
const warnings: string[] = []
const fail = (m: string) => errors.push(m)

// ---------- load ----------
interface SrcKanji {
  meanings: string[]
  heisig_en: string | null
  on_readings: string[]
  kun_readings: string[]
  stroke_count: number
  freq_mainichi_shinbun: number | null
  jlpt: number | null
}
const jlptOnly: Record<string, SrcKanji & { kanji: string }> = JSON.parse(readFileSync(P('sources/kanji_jlpt_only.json'), 'utf8'))
const fullPath = P('sources/kanjiapi_full.json')
if (!existsSync(fullPath)) {
  console.error('sources/kanjiapi_full.json is missing. Run: npm run fetch-sources')
  process.exit(1)
}
interface Full {
  kanjis: Record<string, SrcKanji>
  words: Record<string, { meanings: { glosses: string[] }[]; variants: { written: string; pronounced: string; priorities: string[] }[] }[]>
}
const full: Full = JSON.parse(readFileSync(fullPath, 'utf8'))

const readCsv = (level: Level) =>
  (Papa.parse<Record<string, string>>(readFileSync(P(`sources/${level}.csv`), 'utf8'), { header: true, skipEmptyLines: true }).data)

// ---------- words ----------
const rewritten: string[] = []
const levels: Level[] = ['n5', 'n4']
const words: Record<Level, Word[]> = { n5: [], n4: [] }
const rowCounts: Record<Level, number> = { n5: 0, n4: 0 }

for (const level of levels) {
  const rows = readCsv(level)
  rowCounts[level] = rows.length
  for (const r of rows) {
    const p = parseRow({ expression: r.expression ?? '', reading: r.reading ?? '', meaning: r.meaning ?? '' })
    const guid = r.guid
    if (!guid) fail(`${level}: row without guid: ${r.expression}`)
    for (const n of p.rewritten) rewritten.push(`${level} ${n}`)
    words[level].push({
      id: `word:${(guid ?? '').replace(/;/g, '%3B').replace(/～/g, '%FF5E')}`, // ; and ～ are reserved in ids
      level,
      written: p.written,
      reading: toHira(p.reading) === p.reading ? p.reading : p.reading,
      forms: p.forms,
      readings: p.readings,
      meaning: p.meaning,
      meanings: p.meanings,
      kanaOnly: p.kanaOnly,
      affix: p.affix,
      kanjiIds: [],
      furigana: [],
      theme: seedTheme({ written: p.written, reading: p.reading, meaning: p.meaning, meanings: p.meanings, affix: p.affix, kanaOnly: p.kanaOnly }),
    })
  }
}
/** Everyday words that Minna no Nihongo teaches and the JLPT lists lack, with our own short meanings. */
const extraRows = Papa.parse<{ lesson: string; expression: string; reading: string; meaning: string }>(readFileSync(P('curated/extra-words.csv'), 'utf8'), { header: true, skipEmptyLines: true }).data
/** Word id -> Minna no Nihongo lesson (1-25 book I, 26-50 book II). */
const bookLesson = new Map<string, number>()
for (const r of Papa.parse<{ id: string; lesson: string }>(readFileSync(P('curated/book-lessons.csv'), 'utf8'), { header: true, skipEmptyLines: true }).data) bookLesson.set(r.id, Number(r.lesson))
// The kanji set and levels are counted on the JLPT lists only, so the added words never move a kanji.
const listWords = [...words.n5, ...words.n4]
for (const r of extraRows) {
  const p = parseRow(r)
  const id = `${BOOK_WORD_PREFIX}${p.written}:${p.reading}`
  const no = Number(r.lesson)
  const level: Level = no <= 25 ? 'n5' : 'n4'
  bookLesson.set(id, no)
  words[level].push({
    id, level, written: p.written, reading: p.reading, forms: p.forms, readings: p.readings, meaning: p.meaning, meanings: p.meanings,
    kanaOnly: p.kanaOnly, affix: p.affix, kanjiIds: [], furigana: [],
    theme: seedTheme({ written: p.written, reading: p.reading, meaning: p.meaning, meanings: p.meanings, affix: p.affix, kanaOnly: p.kanaOnly }),
  })
  rowCounts[level]++
}
const allWords = [...words.n5, ...words.n4]
for (const [id, no] of bookLesson) {
  if (!(no >= 1 && no <= 50)) fail(`book lesson out of range: ${id} ${no}`)
  if (!allWords.some(w => w.id === id)) fail(`book-lessons.csv: unknown word ${id}`)
}

// ---------- kanji levels ----------
const cnt5 = new Map<string, number>()
const cnt45 = new Map<string, number>()
for (const w of listWords) {
  for (const ch of new Set([...w.written].filter(isKanjiChar))) {
    if (w.level === 'n5') cnt5.set(ch, (cnt5.get(ch) ?? 0) + 1)
    cnt45.set(ch, (cnt45.get(ch) ?? 0) + 1)
  }
}
const srcLevel = (ch: string): number | null => jlptOnly[ch]?.jlpt ?? null // old scheme: 5 = N5 ... 1 = N1
const kanjiLevel = new Map<string, Level>()
const candidates = new Set<string>([...Object.keys(jlptOnly).filter(c => [3, 4, 5].includes(jlptOnly[c].jlpt ?? 0)), ...cnt45.keys()])
for (const ch of [...candidates].sort()) {
  if (!full.kanjis[ch] && !jlptOnly[ch]) continue
  const s = srcLevel(ch)
  const unlevelled = s === null
  const c5 = cnt5.get(ch) ?? 0
  const c45 = cnt45.get(ch) ?? 0
  let lv: Level | null = null
  if (s === 5) lv = 'n5'
  else if ((s === 4 || unlevelled) && c5 >= THRESHOLD) lv = 'n5'
  else if (s === 4) lv = 'n4'
  else if ((s === 3 || unlevelled) && c45 >= THRESHOLD) lv = 'n4'
  if (lv) kanjiLevel.set(ch, lv)
}

// ---------- kanji ----------
const readingsOf = new Map<string, KanjiReadings>()
for (const ch of kanjiLevel.keys()) {
  const k = jlptOnly[ch] ?? full.kanjis[ch]
  readingsOf.set(ch, readingMap(k.on_readings, k.kun_readings))
}
const lookup = (ch: string) => readingsOf.get(ch)

const isRadical = (m: string) => /radical/i.test(m)
const kanjiList: Kanji[] = []
for (const [ch, level] of [...kanjiLevel.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
  const k = jlptOnly[ch] ?? full.kanjis[ch]
  const fk = full.kanjis[ch]
  const heisig = [k.heisig_en, fk?.heisig_en].find(h => h && !isRadical(h)) ?? null
  const rest = (k.meanings.length ? k.meanings : fk?.meanings ?? []).filter(m => !isRadical(m))
  const meanings = [...new Set([...(heisig ? [heisig] : []), ...rest])]
  kanjiList.push({
    id: `kanji:${ch}`,
    char: ch,
    level,
    meanings,
    primaryMeaning: meanings[0] ?? '',
    on: k.on_readings.map(x => toKata(x.replace(/-/g, ''))),
    kun: k.kun_readings,
    quizReadings: [],
    strokes: k.stroke_count,
    freq: k.freq_mainichi_shinbun ?? null,
    wordIds: [],
  })
}
const kanjiById = new Map(kanjiList.map(k => [k.id, k]))

// ---------- furigana, links ----------
const ambiguous: string[] = []
const fallback: string[] = []
const observed = new Map<string, Map<string, number>>() // `${level}:${ch}` -> base -> count
const observedAny = new Map<string, Map<string, number>>()
const bump = (m: Map<string, Map<string, number>>, key: string, base: string) => {
  if (!m.has(key)) m.set(key, new Map())
  m.get(key)!.set(base, (m.get(key)!.get(base) ?? 0) + 1)
}
for (const w of allWords) {
  w.kanjiIds = [...new Set([...w.written].filter(isKanjiChar))].map(c => `kanji:${c}`).filter(id => kanjiById.has(id))
  for (const id of w.kanjiIds) kanjiById.get(id)!.wordIds.push(w.id)
  if (w.kanaOnly) {
    w.furigana = [[w.written]]
    continue
  }
  const al = alignFurigana(w.written, w.readings, lookup)
  w.furigana = al.furigana
  if (al.status === 'fallback') fallback.push(`${w.level} ${w.written} (${w.readings.join(' / ')}) whole-word ruby`)
  else if (al.status === 'ambiguous') ambiguous.push(`${w.level} ${w.written} (${al.readingUsed}) -> ${al.furigana.map(f => (f[1] ? `${f[0]}[${f[1]}]` : f[0])).join(' ')}`)
  for (const pk of al.perKanji) {
    if (!kanjiLevel.has(pk.ch)) continue
    const base = matchBase(lookup(pk.ch), pk.ruby)
    if (!base) continue
    bump(observed, `${w.level}:${pk.ch}`, base)
    bump(observedAny, pk.ch, base)
  }
}

// ---------- curated overrides (seed once) ----------
const kanjiCsvPath = P('curated/kanji.csv')
const themesCsvPath = P('curated/themes.csv')
const kanjiOverrides = new Map<string, { primaryMeaning: string; quizReadings: string }>()
if (existsSync(kanjiCsvPath)) {
  for (const r of Papa.parse<Record<string, string>>(readFileSync(kanjiCsvPath, 'utf8'), { header: true, skipEmptyLines: true }).data) {
    kanjiOverrides.set(r.char, { primaryMeaning: r.primaryMeaning, quizReadings: r.quizReadings })
  }
}
const manyReadings: string[] = []
const seededKanji: { char: string; primaryMeaning: string; quizReadings: string }[] = []
for (const k of kanjiList) {
  const rd = readingsOf.get(k.char)!
  const bases = [...rd.on, ...rd.kun]
  const own = observed.get(`${k.level}:${k.char}`)
  const any = observedAny.get(k.char)
  const pick = (m?: Map<string, number>) =>
    m ? [...m.entries()].sort((a, b) => b[1] - a[1] || bases.indexOf(a[0]) - bases.indexOf(b[0])).map(e => e[0]) : []
  let cands = pick(own)
  if (cands.length === 0) cands = pick(any)
  if (cands.length === 0 && bases.length) cands = [bases[0]]
  if (cands.length > 3) manyReadings.push(`${k.char} (${k.level}): ${cands.join(', ')}`)
  const seeded = { primaryMeaning: k.primaryMeaning, quizReadings: cands.slice(0, 3).join(' ') }
  const ov = kanjiOverrides.get(k.char)
  if (ov) {
    k.primaryMeaning = ov.primaryMeaning || seeded.primaryMeaning
    k.quizReadings = (ov.quizReadings || seeded.quizReadings).split(/\s+/).filter(Boolean)
    if (ov.primaryMeaning && !k.meanings.includes(ov.primaryMeaning)) k.meanings.unshift(ov.primaryMeaning)
  } else {
    k.quizReadings = seeded.quizReadings.split(' ').filter(Boolean)
    seededKanji.push({ char: k.char, ...seeded })
  }
}
if (seededKanji.length) {
  const existing = existsSync(kanjiCsvPath) ? Papa.parse<Record<string, string>>(readFileSync(kanjiCsvPath, 'utf8'), { header: true, skipEmptyLines: true }).data : []
  const rows = [...existing.map(r => ({ char: r.char, primaryMeaning: r.primaryMeaning, quizReadings: r.quizReadings })), ...seededKanji]
  mkdirSync(P('curated'), { recursive: true })
  writeFileSync(kanjiCsvPath, Papa.unparse(rows, { newline: '\n' }) + '\n')
  console.log(`curated/kanji.csv: seeded ${seededKanji.length} kanji`)
}

const themeOverrides = new Map<string, string>()
if (existsSync(themesCsvPath)) {
  for (const r of Papa.parse<Record<string, string>>(readFileSync(themesCsvPath, 'utf8'), { header: true, skipEmptyLines: true }).data) themeOverrides.set(r.id, r.theme)
}
const seededThemes: { id: string; written: string; theme: string }[] = []
for (const w of allWords) {
  const ov = themeOverrides.get(w.id)
  if (ov) w.theme = ov
  else seededThemes.push({ id: w.id, written: w.written, theme: w.theme })
}
if (seededThemes.length) {
  const existing = existsSync(themesCsvPath) ? Papa.parse<Record<string, string>>(readFileSync(themesCsvPath, 'utf8'), { header: true, skipEmptyLines: true }).data : []
  writeFileSync(themesCsvPath, Papa.unparse([...existing.map(r => ({ id: r.id, written: r.written, theme: r.theme })), ...seededThemes], { newline: '\n' }) + '\n')
  console.log(`curated/themes.csv: seeded ${seededThemes.length} words`)
}

// ---------- curriculum (frozen) ----------
const curPath = P('curated/curriculum.json')
const lessonLine = (l: unknown) => '      ' + JSON.stringify(l)
function writeCurriculum(c: CurriculumFile) {
  const track = (t: TrackPlan) =>
    `{\n    "units": [\n${t.units.map(u => '      ' + JSON.stringify(u)).join(',\n')}\n    ],\n    "skills": [\n${t.skills.map(s => '      ' + JSON.stringify(s)).join(',\n')}\n    ],\n    "lessons": [\n${t.lessons.map(lessonLine).join(',\n')}\n    ]\n  }`
  const text = `{\n  "version": 1,\n  "hashes": ${JSON.stringify(c.hashes)},\n  "tracks": {\n${(['kana', 'n5', 'n4'] as const).map(k => `  "${k}": ${track(c.tracks[k])}`).join(',\n')}\n  }\n}\n`
  writeFileSync(curPath, text)
}
let cur: CurriculumFile
if (existsSync(curPath)) {
  cur = JSON.parse(readFileSync(curPath, 'utf8')) as CurriculumFile
  for (const t of ['kana', 'n5', 'n4'] as const)
    for (const l of cur.tracks[t].lessons) {
      const h = cur.hashes[l.id]
      if (h && h !== itemsHash(l)) warnings.push(`curriculum: hand edit changed the items of ${l.id}`)
    }
  const covered = new Set(levels.flatMap(lv => cur.tracks[lv].lessons.flatMap(l => l.newItemIds)))
  for (const lv of levels) {
    const kj = kanjiList.filter(k => k.level === lv)
    const { plan, added } = appendNew(lv, cur.tracks[lv], kj, words[lv], covered)
    if (added) console.log(`curriculum: appended ${added} new item(s) to ${lv}`)
    cur.tracks[lv] = plan
  }
} else {
  cur = {
    version: 1,
    hashes: {},
    tracks: { kana: planKana(kana), ...planBook(kanjiList, allWords, bookLesson) },
  }
  console.log('curriculum: first run, froze curated/curriculum.json')
}
cur.hashes = {}
for (const t of ['kana', 'n5', 'n4'] as const) for (const l of cur.tracks[t].lessons) cur.hashes[l.id] = itemsHash(l)
writeCurriculum(cur)

// words that show a kanji before it is taught get showFurigana
{
  const taught = new Set<string>()
  const wordById = new Map(allWords.map(w => [w.id, w]))
  for (const lv of levels) {
    const tr = cur.tracks[lv]
    for (const l of tr.lessons) {
      for (const id of l.newItemIds) {
        if (l.kind === 'kanji') taught.add(id)
        else {
          const w = wordById.get(id)
          if (!w || w.kanaOnly) continue
          const chars = [...w.written].filter(isKanjiChar)
          if (chars.some(c => !taught.has(`kanji:${c}`))) w.showFurigana = true
        }
      }
    }
  }
}

// ---------- validation ----------
for (const lv of levels) if (words[lv].length !== rowCounts[lv]) fail(`${lv}: ${words[lv].length} words but ${rowCounts[lv]} source rows`)
const allIds = new Set<string>()
const addId = (id: string) => {
  if (/[;～]/.test(id)) fail(`id contains ; or ～: ${id}`)
  if (allIds.has(id)) fail(`duplicate id ${id}`)
  allIds.add(id)
}
kana.forEach(k => addId(k.id))
kanjiList.forEach(k => addId(k.id))
allWords.forEach(w => addId(w.id))
for (const w of allWords) {
  if (!KANA_ONLY_RE.test(w.reading)) fail(`word ${w.id} ${w.written}: main reading is not kana: "${w.reading}"`)
  if (!w.meaning || !w.meanings.length) fail(`word ${w.id} ${w.written}: no meaning`)
  for (const r of w.readings) if (!KANA_ONLY_RE.test(r)) fail(`word ${w.id} ${w.written}: reading is not kana: "${r}"`)
  for (const id of w.kanjiIds) if (!kanjiById.has(id)) fail(`word ${w.id}: kanjiId ${id} does not resolve`)
  if (!THEMES.includes(w.theme as (typeof THEMES)[number])) fail(`word ${w.id}: unknown theme ${w.theme}`)
}
for (const k of kanjiList) {
  if (!k.primaryMeaning) fail(`kanji ${k.char}: no primaryMeaning`)
  if (!k.quizReadings.length) fail(`kanji ${k.char}: no quiz reading`)
  for (const id of k.wordIds) if (!allIds.has(id)) fail(`kanji ${k.char}: wordId ${id} does not resolve`)
}
{
  const itemIds = new Set(allIds)
  const introduced = new Map<string, number>()
  for (const t of ['kana', 'n5', 'n4'] as const) {
    const tr = cur.tracks[t]
    const seen = new Set<string>()
    for (const l of tr.lessons) {
      if (seen.has(l.id)) fail(`duplicate lesson id ${l.id}`)
      seen.add(l.id)
      for (const id of [...l.newItemIds, ...l.itemIds]) if (!itemIds.has(id)) fail(`${l.id}: item ${id} not in content`)
    }
    const skillIds = new Set(tr.skills.map(s => s.id))
    for (const s of tr.skills) {
      for (const lid of s.lessonIds) if (!seen.has(lid)) fail(`${s.id}: lesson ${lid} missing`)
      if (!tr.units.some(u => u.id === s.unitId)) fail(`${s.id}: unit missing`)
    }
    for (const u of tr.units) for (const sid of u.skillIds) if (!skillIds.has(sid)) fail(`${u.id}: skill ${sid} missing`)
    for (const l of tr.lessons) for (const id of l.newItemIds) introduced.set(id, (introduced.get(id) ?? 0) + 1)
  }
  // every item is introduced exactly once, on any track
  for (const id of allIds) if (introduced.get(id) !== 1) fail(`${id} introduced ${introduced.get(id) ?? 0} times`)
}

// kanji counts vs last committed run
const counts: Record<string, number> = {
  'kana.hiragana': kana.filter(k => k.script === 'h').length,
  'kana.katakana': kana.filter(k => k.script === 'k').length,
  'kanji.n5': kanjiList.filter(k => k.level === 'n5').length,
  'kanji.n4': kanjiList.filter(k => k.level === 'n4').length,
  'words.n5': words.n5.length,
  'words.n4': words.n4.length,
  'lessons.kana': cur.tracks.kana.lessons.length,
  'lessons.n5': cur.tracks.n5.lessons.length,
  'lessons.n4': cur.tracks.n4.lessons.length,
}
const manifestPath = join(OUT, 'manifest.json')
const prevManifest: Manifest | null = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : null
if (prevManifest && !ACCEPT_COUNTS) {
  for (const key of ['kanji.n5', 'kanji.n4'])
    if (prevManifest.counts[key] !== undefined && prevManifest.counts[key] !== counts[key]) fail(`${key} changed: ${prevManifest.counts[key]} -> ${counts[key]} (rerun with --accept-counts to accept)`)
}

if (errors.length) {
  console.error(`\nContent validation FAILED (${errors.length}):`)
  for (const e of errors.slice(0, 60)) console.error('  - ' + e)
  process.exit(1)
}

// ---------- write ----------
mkdirSync(OUT, { recursive: true })
const stable = (o: unknown) => JSON.stringify(o)
const hash = (s: string, n = 12) => createHash('sha256').update(s).digest('hex').slice(0, n)

const kanaContent: KanaContent = { id: 'kana', contentVersion: '', ...cur.tracks.kana, kana, tips: lookalikeTips }
const levelContent = (lv: Level): LevelContent => ({ id: lv, contentVersion: '', ...cur.tracks[lv], kanji: kanjiList.filter(k => k.level === lv), words: words[lv] })
const n5c = levelContent('n5')
const n4c = levelContent('n4')
const version = hash(stable(kanaContent) + stable(n5c) + stable(n4c)).slice(0, 10)
kanaContent.contentVersion = n5c.contentVersion = n4c.contentVersion = version

const files: Record<string, string> = {
  'kana.json': stable(kanaContent),
  'n5.json': stable(n5c),
  'n4.json': stable(n4c),
  'grammar-n5.json': '[]',
  'grammar-n4.json': '[]',
}
for (const [f, text] of Object.entries(files)) writeFileSync(join(OUT, f), text)

// lookup shards
const lookupDir = join(OUT, 'lookup')
rmSync(lookupDir, { recursive: true, force: true })
mkdirSync(lookupDir, { recursive: true })
const kShards = new Map<string, LookupKanji[]>()
for (const ch of Object.keys(full.kanjis).sort()) {
  const k = full.kanjis[ch]
  const m = [...new Set([...(k.heisig_en ? [k.heisig_en] : []), ...k.meanings])].filter(x => !isRadical(x)).slice(0, 6)
  const key = shardBucket(ch)
  if (!kShards.has(key)) kShards.set(key, [])
  kShards.get(key)!.push({ c: ch, m, on: k.on_readings, kun: k.kun_readings, s: k.stroke_count })
}
const seenWord = new Set<string>()
const wShards = new Map<string, LookupWord[]>()
const addW = (e: LookupWord, ch: string) => {
  const key = shardBucket(ch)
  if (!wShards.has(key)) wShards.set(key, [])
  const arr = wShards.get(key)!
  if (!arr.some(x => x.w === e.w && x.r === e.r)) arr.push(e)
}
for (const key of Object.keys(full.words).sort()) {
  for (const entry of full.words[key]) {
    const glosses = entry.meanings.flatMap(m => m.glosses)
    for (const v of entry.variants) {
      if (!v.priorities.some(p => PRIORITIES.has(p))) continue
      const id = `${v.written}|${v.pronounced}`
      if (seenWord.has(id)) continue
      seenWord.add(id)
      const e: LookupWord = { w: clean(v.written), r: v.pronounced, g: glosses.slice(0, 3) }
      addW(e, e.w[0])
      if (shardBucket(e.r[0]) !== shardBucket(e.w[0])) addW(e, e.r[0])
    }
  }
}
const lookupFiles: Record<string, number> = {}
const writeShard = (prefix: string, m: Map<string, unknown[]>) => {
  for (const [key, arr] of [...m.entries()].sort()) {
    const text = stable(arr)
    writeFileSync(join(lookupDir, `${prefix}-${key}.json`), text)
    lookupFiles[`${prefix}-${key}.json`] = Buffer.byteLength(text)
  }
}
for (const arr of wShards.values()) arr.sort((a, b) => a.r.localeCompare(b.r) || a.w.localeCompare(b.w))
writeShard('k', kShards)
writeShard('w', wShards)

counts['lookup.kanji'] = Object.keys(full.kanjis).length
counts['lookup.words'] = seenWord.size
counts['lookup.shards'] = Object.keys(lookupFiles).length
const manifest: Manifest = {
  contentVersion: version,
  builtAt: prevManifest && prevManifest.contentVersion === version ? prevManifest.builtAt : new Date().toISOString(),
  counts,
  files: Object.fromEntries(Object.entries(files).map(([f, t]) => [f, hash(t, 16)])),
}
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n')

// ---------- report ----------
const rep = [
  '# Content pipeline report',
  '',
  `Content version ${version}. Counts: ${JSON.stringify(counts)}`,
  '',
  `## Rewritten rows (${rewritten.length})`,
  ...rewritten.map(r => `- ${r}`),
  '',
  `## Whole-word furigana fallback (${fallback.length})`,
  ...fallback.map(r => `- ${r}`),
  '',
  `## Ambiguous furigana alignment (${ambiguous.length})`,
  ...ambiguous.map(r => `- ${r}`),
  '',
  `## Kanji with more than 3 candidate readings (${manyReadings.length})`,
  ...manyReadings.map(r => `- ${r}`),
  '',
  `## Words showing furigana (kanji not taught earlier) (${allWords.filter(w => w.showFurigana).length})`,
  ...allWords.filter(w => w.showFurigana).map(w => `- ${w.level} ${w.written} (${w.reading})`),
  '',
  `## Warnings (${warnings.length})`,
  ...warnings.map(r => `- ${r}`),
  '',
]
writeFileSync(P('scripts/content/report.md'), rep.join('\n'))

// ---------- print ----------
const sz = (t: string) => `${(Buffer.byteLength(t) / 1024).toFixed(1)} KB (${(gzipSync(t).length / 1024).toFixed(1)} KB gz)`
console.log(`contentVersion ${version}`)
for (const [f, t] of Object.entries(files)) console.log(`  ${f}: ${sz(t)}`)
console.log('counts', counts)
const sizes = Object.values(lookupFiles)
console.log(`lookup: ${sizes.length} shards, total ${(sizes.reduce((a, b) => a + b, 0) / 1024 / 1024).toFixed(2)} MB, max ${(Math.max(...sizes) / 1024).toFixed(1)} KB`)
console.log(`furigana fallback ${fallback.length}, ambiguous ${ambiguous.length}, >3 readings ${manyReadings.length}, rewritten rows ${rewritten.length}`)
for (const w of warnings) console.warn('WARN ' + w)
void readdirSync
