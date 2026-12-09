// Pure logic for the kanji parts build (tested in kanjiPartsLib.test.ts).

export interface Sources { kanjidict: string; radicals: string; radicalVariants: string; phonetics: string; kradfile: string }

export interface PartOut { c: string; m: string; role?: 'meaning' | 'sound' }
export interface FamilyOut { c: string; on: string; m: string; app: boolean }
export interface KanjiPartsOut {
  parts: PartOut[]
  /** Sound part and the reading it usually gives, when the kanji is a phono-semantic compound. */
  sound: { c: string; reading: string } | null
  family: FamilyOut[]
}

/** KRADFILE glyphs for side forms, mapped to the forms used in Japanese textbooks. */
const KRAD_GLYPH: Record<string, string> = { '⺅': '亻', '⺾': '艹', '⻌': '辶', '⻏': '阝', '⻖': '阝', '⺍': '⺌', '⺖': '忄', '⺘': '扌', '⺡': '氵', '⺨': '犭', '⺭': '礻', '⻂': '衤', '⺹': '耂', '⺣': '灬' }
/** Radical variants in Kanjium that are Chinese simplified forms (or less familiar glyphs): use the full form. */
const NOT_JAPANESE = new Set(['釒', '訁', '钅', '纟', '讠', '饣', '贝', '车', '门', '见', '马', '鸟', '鱼', '页', '风', '韦'])
/** Short meanings for strokes and shapes that are not radicals or kanji in the data. */
const SHAPE: Record<string, string> = {
  'ノ': 'slash', '丶': 'dot', '亠': 'lid', '冖': 'cover', '⺌': 'small', 'ヨ': 'hand', 'マ': 'shape マ', 'ユ': 'shape ユ', '|': 'line', '丷': 'horns', '𠆢': 'person (top)', 'ハ': 'eight', '乃': 'from', '个': 'person (top)', '⺊': 'divination', '耂': 'old (top)', '龸': 'small (top)',
}

const firstMeaning = (s: string) => s.split(/[;,]/)[0]?.trim() ?? ''

export function parseSources(s: Sources) {
  const kd = new Map<string, { rad: string; radvar: string; ph: string; type: string; on: string; meaning: string; freq: number }>()
  for (const line of s.kanjidict.split('\n')) {
    const f = line.split('\t')
    if (f.length < 18 || f[0] === 'kanji') continue
    const c = f[0]!.normalize('NFKC') // compatibility variants (e.g. U+FA3D) fold into the common form
    if (kd.has(c)) continue
    kd.set(c, { rad: f[1]!, radvar: f[2]!, ph: f[3]!, type: f[5]!, on: f[6]!, meaning: f[17] || f[16]!, freq: Number(f[15]) || 0 })
  }
  const radMeaning = new Map<string, string>()
  for (const text of [s.radicals, s.radicalVariants]) {
    for (const line of text.split('\n')) {
      const f = line.split('\t')
      if (f.length < 6 || f[0] === 'radical' || f[0] === 'radvar') continue
      if (f[5] && !radMeaning.has(f[0]!)) radMeaning.set(f[0]!, firstMeaning(f[5]))
    }
  }
  const phonetic = new Map<string, string>()
  for (const line of s.phonetics.split('\n')) {
    const f = line.split('\t')
    if (f.length >= 2 && f[0] !== 'phonetic') phonetic.set(f[0]!, f[1]!)
  }
  const krad = new Map<string, string[]>()
  for (const line of s.kradfile.split('\n')) {
    if (!line || line.startsWith('#')) continue
    const [k, rest] = line.split(' : ')
    if (k && rest) krad.set(k.trim(), rest.trim().split(/\s+/).map((p) => KRAD_GLYPH[p] ?? p))
  }
  return { kd, radMeaning, phonetic, krad }
}

export function buildKanjiParts(s: Sources, appKanji: string[]): Record<string, KanjiPartsOut> {
  const { kd, radMeaning, phonetic, krad } = parseSources(s)
  const app = new Set(appKanji)
  const meaningOf = (c: string): string => radMeaning.get(c) || firstMeaning(kd.get(c)?.meaning ?? '') || SHAPE[c] || ''
  const inside = (c: string): Set<string> => new Set([c, ...(krad.get(c) ?? [])])

  // Sound families: kanji grouped by their (real) phonetic part.
  const byPhonetic = new Map<string, string[]>()
  for (const [c, e] of kd) {
    if (!e.ph || e.ph === c || !e.type.includes('Phono-semantic')) continue
    const list = byPhonetic.get(e.ph) ?? []
    list.push(c)
    byPhonetic.set(e.ph, list)
  }

  const out: Record<string, KanjiPartsOut> = {}
  for (const c of appKanji) {
    const e = kd.get(c)
    const parts: PartOut[] = []
    const covered = new Set<string>()
    const add = (p: string, role?: PartOut['role']) => {
      if (!p || p === c || parts.some((x) => x.c === p)) return
      parts.push(role ? { c: p, m: meaningOf(p), role } : { c: p, m: meaningOf(p) })
      for (const x of inside(p)) covered.add(x)
    }
    const isPhono = !!e && !!e.ph && e.ph !== c && e.ph !== e.rad && e.type.includes('Phono-semantic')
    if (e) {
      const meaningPart = e.radvar && !NOT_JAPANESE.has(e.radvar) ? e.radvar : e.rad
      add(meaningPart, 'meaning')
      if (isPhono) add(e.ph, 'sound')
      covered.add(e.rad)
    }
    // Remaining KRADFILE parts, minus those already inside a listed part or inside another remaining part.
    const rest = (krad.get(c) ?? []).filter((p) => !covered.has(p) && p !== c)
    const kept = rest.filter((p) => !rest.some((q) => q !== p && (krad.get(q) ?? []).includes(p)))
    for (const p of kept.slice(0, 4)) add(p)
    if (parts.length < 2) parts.splice(0, parts.length) // a kanji that is its own single part: nothing to break down

    let sound: KanjiPartsOut['sound'] = null
    let family: FamilyOut[] = []
    if (isPhono && e) {
      const ownOn = e.on.split('、')[0]?.replace('*', '') ?? ''
      sound = { c: e.ph, reading: ownOn || ((phonetic.get(e.ph) ?? '').split('、')[0] ?? '') }
      // Family members you will meet: in the app, or common (has a newspaper frequency rank) with an on reading.
      const rank = (x: string) => kd.get(x)!.freq || 99_999
      const members = (byPhonetic.get(e.ph) ?? []).filter((x) => x !== c && (app.has(x) || (kd.get(x)!.freq > 0 && kd.get(x)!.on !== '')))
      const same = (x: string) => Number(kd.get(x)!.on.split('、')[0]?.replace('*', '') === sound!.reading)
      members.sort((a, b) => Number(app.has(b)) - Number(app.has(a)) || same(b) - same(a) || rank(a) - rank(b))
      family = members.slice(0, 6).map((x) => {
        const m = kd.get(x)!
        return { c: x, on: m.on.split('、')[0]?.replace('*', '') ?? '', m: firstMeaning(m.meaning), app: app.has(x) }
      })
    }
    out[c] = { parts, sound, family }
  }
  return out
}
