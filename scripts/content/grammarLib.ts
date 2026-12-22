// Parses curated/grammar/*.txt into grammar.json. The format, line by line:
//   # 14 The て form                      a lesson of the textbook (our own title)
//   ## te-kudasai | Please do | verb_て_(te) +ください      id | meaning | how to build it
//                                         (+ = fixed Japanese, otherwise a slot; _ = space; / = another way)
//   た (ta) ...                           the tip; its first sentence is also shown with answers
//   = 書{か}きます -> 書{か}いて            a row of the form table (optional)
//   Please read this. | これ>this を 読{よ}んで[読{よ}みて,読{よ}って]*>read *ください>Please
//                                         an example: English | words
// In a word: 漢字{かんじ} = furigana, _ = a space in the romaji only, >x = its English words, * = part of the pattern,
// [a,b] = it can be the blank, with these wrong options, ^ = a name (capital letter), は! = the particle, said "wa".
// A final " ？" = a question asked by tone alone, written with ？ instead of 。
// A sentence starting with "-" is never asked as "put the words in order". " / " splits it into parts that may trade
// places before the last one.
import { createHash } from 'node:crypto'
import { toRomaji } from 'wanakana'
import type { Furi, GrammarChunk, GrammarContent, GrammarPart, GrammarPattern, GrammarSentence, Lesson, Level, Skill, Unit } from '../../src/content/types.ts'
import { chunkText, grammarSpans } from '../../src/domain/grammar.ts'
import { evenChunks } from './curriculum.ts'

const KANJI = '㐀-鿿々〆ヶ'
const PATTERNS_PER_LESSON = 3
/** Particles as spoken, when they stand alone. */
const SPOKEN: Record<string, string> = { は: 'わ', へ: 'え', では: 'でわ', には: 'にわ' }

/** Grammar endings are several words each: "takaidesu" reads better as "takai desu". */
const WORD_BREAKS: [RegExp, string][] = [
  [/masen(ka|deshita)\b/g, 'masen $1'],
  [/mashouka\b/g, 'mashou ka'],
  [/([a-z])(desu|deshita|datta|dattara)\b/g, '$1 $2'],
  [/\b(desu|deshita)ka\b/g, '$1 ka'],
  [/([a-z]) ?desuka\b/g, '$1 desu ka'],
  [/jaarimasen\b/g, 'ja arimasen'],
  [/([a-z])ja (arimasen)/g, '$1 ja $2'],
  [/([a-z]{2,})janai\b/g, '$1 ja nai'],
  [/([td]e)(iru|ita|imasu|imashita)\b/g, '$1 $2'],
  [/nakutemo/g, 'nakute mo'],
  [/\b(made|mae|tame|you|toori|ome)ni\b/g, '$1 ni'],
  [/\bno(wa|ga|o)\b/g, 'no $1'],
  [/\b(koto|hou|no ?hou)ga/g, '$1 ga'],
  [/\bnohou\b/g, 'no hou'],
  [/\bbaaiwa\b/g, 'baai wa'],
  [/\bshumiwa\b/g, 'shumi wa'],
  [/\batode\b/g, 'ato de'],
  [/\bgaarimas/g, 'ga arimas'],
  [/([a-z])narimas/g, '$1 narimas'],
  [/([a-z]{2,})dekimas/g, '$1 dekimas'],
  [/\bmoii\b/g, 'mo ii'],
  [/\bwaikemasen\b/g, 'wa ikemasen'],
  [/\bkamoshiremasen\b/g, 'kamo shiremasen'],
  [/\bdekudasai\b/g, 'de kudasai'],
  [/ga(arimas|dekimas)/g, 'ga $1'],
  [/([td]e)(wa ike|kudasai)/g, '$1 $2'],
  [/masuka\b/g, 'masu ka'],
  [/mashitaka\b/g, 'mashita ka'],
  [/iruno\b/g, 'iru no'],
  [/\b(genki|nigiyaka)(da|de|na|no)\b/g, '$1 $2'],
  [/\b(futte|takakute)mo\b/g, '$1 mo'],
  [/\bame ?demo\b/g, 'ame de mo'],
  [/\bdonokurai\b/g, 'dono kurai'],
  [/\bdochiraga\b/g, 'dochira ga'],
  [/ {2,}/g, ' '],
]

/** '食{た}べます' -> furigana segments + romaji. */
export function parseText(src: string): { f: Furi[]; r: string } {
  const name = src.startsWith('^')
  const raw = name ? src.slice(1) : src
  const f: Furi[] = []
  let kana = ''
  for (const m of raw.matchAll(new RegExp(`([${KANJI}0-9]+[${KANJI}0-9ぁ-んァ-ヶー]*?)\\{([^}]+)\\}|([^{}])`, 'g'))) {
    if (m[1]) {
      f.push([m[1], m[2]!])
      kana += m[2]!
      // 勉強します: two words in romaji.
      if (m[1].length > 1 && /^(し[^いか]|す[るれ]|さ[せれ]|でき)/.test(raw.slice(m.index + m[0].length))) kana += '_'
    } else {
      const ch = m[3]!
      if (ch === '!') { kana = kana.slice(0, -1) + (SPOKEN[kana.at(-1)!] ?? kana.at(-1)!); continue }
      kana += ch
      if (ch === '_') continue
      const last = f[f.length - 1]
      if (last && !last[1]) last[0] += ch
      else f.push([ch])
    }
  }
  const bare = kana.replace(/[、。]/g, '')
  const tail = kana.slice(bare.length)
  let r = ((SPOKEN[bare] ?? bare) + tail).split('_').map((p) => toRomaji(p.replace(/を/g, 'お'))).join(' ')
  r = r.replace(/、/g, ',').replace(/。/g, '.').replace(/[「」‘’]/g, '"').replace(/？/g, '?').replace(/・/g, ', ').trim()
  for (const [from, to] of WORD_BREAKS) r = r.replace(from, to)
  if (name) {
    r = r.charAt(0).toUpperCase() + r.slice(1)
    if (raw.endsWith('さん')) r = r.replace(/san$/, '-san')
  }
  return { f, r }
}

export function parseChunk(src: string): GrammarChunk {
  const m = /^([^[>]+)(?:\[([^\]]+)\])?([*、。]*)(?:>([^、。」]+))?([、。」]*)$/.exec(src)
  if (!m) throw new Error(`Cannot read the word "${src}"`)
  const [, body, wrong, after, en, end] = m
  const main = /\*/.test(body! + after!)
  const punct = (after! + end!).replace(/\*/g, '')
  return {
    ...parseText(body!.replace(/\*/g, '') + punct),
    ...(en ? { en: en.replace(/_/g, ' ') } : {}),
    ...(main ? { main: true as const } : {}),
    // A comma after the blank belongs to every option, so it gives nothing away.
    ...(wrong ? { wrong: wrong.split(',').map((x) => parseText(x + punct)) } : {}),
  }
}

export function parseSentence(line: string): GrammarSentence {
  const [en, ja] = line.split(' | ')
  const fixed = ja!.startsWith('-')
  const asks = ja!.endsWith(' ？')
  const parts = (fixed ? ja!.slice(1) : ja!).replace(/ ？$/, '').split(' / ').map((p) => p.trim().split(/ +/))
  const c: GrammarChunk[] = []
  for (const tok of parts.flat()) {
    // A full stop standing alone belongs to the word before it.
    if (tok === '。' && c.length) { const p = c[c.length - 1]!; const l = p.f[p.f.length - 1]!; if (l[1]) p.f.push(['。']); else l[0] += '。'; p.r += '.' }
    else c.push(parseChunk(tok))
  }
  return { en: en!.trim(), c, // Two words are no puzzle.
    ...(fixed || c.length < 3 ? {} : { order: true as const }), ...(asks ? { asks: true as const } : {}), ...(parts.length > 1 ? { groups: parts.map((p) => p.length) } : {}) }
}

const parsePart = (t: string): GrammarPart => (t === '/' ? 'or' : t.startsWith('+') ? parseText(t.slice(1)) : { slot: t.replace(/_/g, ' ') })

interface Book { level: Level; title: string; text: string }

export function buildGrammar(books: Book[]): GrammarContent {
  const units: Unit[] = [], skills: Skill[] = [], lessons: Lesson[] = [], patterns: GrammarPattern[] = []
  for (const { level, title, text } of books) {
    const unit: Unit = { id: `unit:grammar:${level}`, title, skillIds: [] }
    units.push(unit)
    for (const block of text.split(/^# /m).slice(1)) {
      const [head, ...rest] = block.split(/^## /m)
      const [, no, name] = /^(\d+) (.+)/.exec(head!.trim())!
      const key = no!.padStart(2, '0')
      const skill: Skill = { id: `skill:grammar:${key}`, title: `${no}. ${name}`, kind: 'grammar', unitId: unit.id, lessonIds: [], itemIds: [] }
      unit.skillIds.push(skill.id)
      skills.push(skill)
      const mine = rest.map((p) => parsePattern(p, level))
      patterns.push(...mine)
      skill.itemIds = mine.map((p) => p.id)
      evenChunks(mine, PATTERNS_PER_LESSON).forEach((group, i, all) => {
        const ids = group.map((p) => p.id)
        const lesson: Lesson = { id: `lesson:grammar:${key}-${i + 1}`, kind: 'grammar', title: all.length > 1 ? `${name} (${i + 1} of ${all.length})` : name!, skillId: skill.id, newItemIds: ids, itemIds: ids }
        skill.lessonIds.push(lesson.id)
        lessons.push(lesson)
      })
    }
  }
  const body = { units, skills, lessons, patterns }
  return { id: 'grammar', contentVersion: createHash('sha1').update(JSON.stringify(body)).digest('hex').slice(0, 10), ...body }
}

function parsePattern(src: string, level: Level): GrammarPattern {
  const [head, tip, ...rest] = src.trim().split('\n').map((l) => l.trim())
  const [slug, meaning, parts] = head!.split(' | ')
  const forms = rest.filter((l) => l.startsWith('= ')).map((l) => { const [a, b] = l.slice(2).split(' -> '); return { from: parseText(a!), to: parseText(b!) } })
  return {
    id: `grammar:${level}:${slug}`, level, meaning: meaning!, tip: tip!,
    parts: parts!.split(/ +/).map(parsePart),
    ...(forms.length ? { forms } : {}),
    s: rest.filter((l) => l && !l.startsWith('= ')).map(parseSentence),
  }
}

function checkText(x: { f: Furi[]; r: string }, at: string): string[] {
  const bad = x.f.flatMap(([t, y]) => (new RegExp(`[${KANJI}]`).test(t) && !y ? [`${at}: no furigana on ${t}`] : []))
  return /^[\x20-\x7e]+$/.test(x.r) ? bad : [...bad, `${at}: odd romaji "${x.r}"`]
}

/** English that isn't in the sentence, kanji without furigana, options that make no question. */
export function checkSentence(s: GrammarSentence, at: string): string[] {
  const bad: string[] = []
  const flat = (f: Furi[]) => f.map(([t]) => t).join('')
  const text = (x: { f: Furi[]; r: string }) => bad.push(...checkText(x, at))
  if (grammarSpans(s).en.length !== s.c.filter((c) => c.en).length) {
    const hit = new Set(grammarSpans(s).en.map(([a, b]) => s.en.slice(a, b).toLowerCase()))
    bad.push(`${at}: English not found: ${s.c.filter((c) => c.en && !hit.has(c.en.toLowerCase())).map((c) => c.en).join(', ')}`)
  }
  for (const c of s.c) {
    text(c)
    if (!c.wrong) continue
    if (c.wrong.length < 2) bad.push(`${at}: only ${c.wrong.length} wrong option`)
    for (const w of c.wrong) text(w)
    const all = [c, ...c.wrong].map((x) => flat(x.f))
    if (new Set(all).size !== all.length) bad.push(`${at}: an option appears twice`)
  }
  return bad
}

/** Everything that would make a broken question. Empty = fine. */
export function checkGrammar(g: GrammarContent): string[] {
  const bad: string[] = []
  const seen = new Set<string>()
  const texts = new Map<string, string>()
  const text = (at: string, x: { f: Furi[]; r: string }) => bad.push(...checkText(x, at))
  for (const p of g.patterns) {
    if (seen.has(p.id)) bad.push(`${p.id}: used twice`)
    seen.add(p.id)
    if (p.s.length < 2) bad.push(`${p.id}: fewer than 2 sentences`)
    if (!p.s.some((s) => s.c.some((c) => c.wrong))) bad.push(`${p.id}: no fill-in question`)
    if (p.tip.length > 215) bad.push(`${p.id}: tip is ${p.tip.length} characters`)
    // Romaji goes with Japanese wherever it appears.
    for (const x of [p.tip, p.meaning, ...p.parts.flatMap((q) => (q !== 'or' && 'slot' in q ? [q.slot] : []))]) {
      for (const [ja] of x.matchAll(/[ぁ-んァ-ヶー一-鿿々]+/g)) if (!x.includes(`${ja} (`)) bad.push(`${p.id}: ${ja} without romaji in "${x}"`)
    }
    for (const x of p.parts) if (x !== 'or' && 'f' in x) text(p.id, x)
    for (const x of p.forms ?? []) { text(p.id, x.from); text(p.id, x.to) }
    for (const s of p.s) {
      const at = `${p.id} "${s.en}"`
      const ja = s.c.map(chunkText).join('')
      if (texts.has(ja)) bad.push(`${at}: same sentence as ${texts.get(ja)}`)
      texts.set(ja, p.id)
      if (s.en.endsWith('?') && !s.asks && !/か$/.test(ja)) bad.push(`${at}: a question with neither か nor ？`)
      if (!s.c.some((c) => c.main)) bad.push(`${at}: pattern not marked`)
      if (s.order && s.c.length > 9) bad.push(`${at}: ${s.c.length} words to put in order`)
      bad.push(...checkSentence(s, at))
    }
  }
  return bad
}
