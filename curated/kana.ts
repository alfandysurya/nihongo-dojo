// All 208 kana. Hand-curated: romaji, accepted variants, chart position, look-alikes.
import type { Kana, KanaGroup, Script } from '../src/content/types.ts'

interface Spec {
  h: string // hiragana
  key: string // id key: kana:<script>:<key>
  romaji: string
  alt?: string[]
  group: KanaGroup
  row: string
  col: number
}

const basic: [row: string, chars: string, romaji: string[], cols?: number[], alt?: Record<string, string[]>][] = [
  ['a', 'あいうえお', ['a', 'i', 'u', 'e', 'o']],
  ['k', 'かきくけこ', ['ka', 'ki', 'ku', 'ke', 'ko']],
  ['s', 'さしすせそ', ['sa', 'shi', 'su', 'se', 'so'], undefined, { shi: ['si'] }],
  ['t', 'たちつてと', ['ta', 'chi', 'tsu', 'te', 'to'], undefined, { chi: ['ti', 'chi'], tsu: ['tu'] }],
  ['n', 'なにぬねの', ['na', 'ni', 'nu', 'ne', 'no']],
  ['h', 'はひふへほ', ['ha', 'hi', 'fu', 'he', 'ho'], undefined, { fu: ['hu'] }],
  ['m', 'まみむめも', ['ma', 'mi', 'mu', 'me', 'mo']],
  ['y', 'やゆよ', ['ya', 'yu', 'yo'], [0, 2, 4]],
  ['r', 'らりるれろ', ['ra', 'ri', 'ru', 're', 'ro']],
  ['w', 'わを', ['wa', 'wo'], [0, 4], { wo: ['o'] }],
  ['N', 'ん', ['n'], [0], { n: ['nn', "n'", 'm'] }],
]

const dakuten: [row: string, chars: string, romaji: string[], keys?: string[], alt?: Record<string, string[]>][] = [
  ['g', 'がぎぐげご', ['ga', 'gi', 'gu', 'ge', 'go']],
  ['z', 'ざじずぜぞ', ['za', 'ji', 'zu', 'ze', 'zo'], undefined, { ji: ['zi'] }],
  ['d', 'だぢづでど', ['da', 'ji', 'zu', 'de', 'do'], ['da', 'di', 'du', 'de', 'do'], { ji: ['di', 'zi'], zu: ['du', 'zu'] }],
  ['b', 'ばびぶべぼ', ['ba', 'bi', 'bu', 'be', 'bo']],
  ['p', 'ぱぴぷぺぽ', ['pa', 'pi', 'pu', 'pe', 'po']],
]

const combos: [row: string, base: string, romaji: string[], alt?: string[][]][] = [
  ['ky', 'き', ['kya', 'kyu', 'kyo']],
  ['sh', 'し', ['sha', 'shu', 'sho'], [['sya'], ['syu'], ['syo']]],
  ['ch', 'ち', ['cha', 'chu', 'cho'], [['tya', 'cya'], ['tyu', 'cyu'], ['tyo', 'cyo']]],
  ['ny', 'に', ['nya', 'nyu', 'nyo']],
  ['hy', 'ひ', ['hya', 'hyu', 'hyo']],
  ['my', 'み', ['mya', 'myu', 'myo']],
  ['ry', 'り', ['rya', 'ryu', 'ryo']],
  ['gy', 'ぎ', ['gya', 'gyu', 'gyo']],
  ['j', 'じ', ['ja', 'ju', 'jo'], [['zya', 'jya'], ['zyu', 'jyu'], ['zyo', 'jyo']]],
  ['by', 'び', ['bya', 'byu', 'byo']],
  ['py', 'ぴ', ['pya', 'pyu', 'pyo']],
]

function specs(): Spec[] {
  const out: Spec[] = []
  for (const [row, chars, rom, cols, alt] of basic) {
    ;[...chars].forEach((h, i) => {
      out.push({ h, key: rom[i], romaji: rom[i], alt: alt?.[rom[i]]?.filter(a => a !== rom[i]), group: 'basic', row, col: cols ? cols[i] : i })
    })
  }
  for (const [row, chars, rom, keys, alt] of dakuten) {
    ;[...chars].forEach((h, i) => {
      const key = keys ? keys[i] : rom[i]
      const a = (alt?.[key] ?? alt?.[rom[i]] ?? []).filter(x => x !== rom[i])
      out.push({ h, key, romaji: rom[i], alt: a, group: 'dakuten', row, col: i })
    })
  }
  const small = ['ゃ', 'ゅ', 'ょ']
  for (const [row, base, rom, alt] of combos) {
    small.forEach((s, i) => {
      out.push({ h: base + s, key: rom[i], romaji: rom[i], alt: alt?.[i] ?? [], group: 'combo', row, col: i })
    })
  }
  return out
}

const toKata = (s: string) => [...s].map(c => String.fromCharCode(c.charCodeAt(0) + 0x60)).join('')

// Groups of easily confused kana (by character); each member lists the others.
const hiraGroups = ['さち', 'ぬめの', 'ねれわ', 'るろ', 'はほ', 'きさ', 'いり', 'こに', 'あお', 'すむ', 'まも', 'たな', 'うら', 'ひび', 'はば', 'ふぶ', 'ぬね', 'めね']
const kataGroups = ['シツ', 'ソンン', 'クケタ', 'ユコ', 'ノメ', 'ウワ', 'スヌ', 'チテ', 'マム', 'ナメ', 'フワ', 'ミシ', 'アマ', 'ラフ', 'ヲラ', 'セヤ', 'ヌメ']

function lookAlikeMap(groups: string[]): Map<string, Set<string>> {
  const m = new Map<string, Set<string>>()
  for (const g of groups) {
    const chars = [...new Set(g)]
    for (const c of chars) {
      if (!m.has(c)) m.set(c, new Set())
      for (const o of chars) if (o !== c) m.get(c)!.add(o)
    }
  }
  return m
}

export function buildKana(): Kana[] {
  const sp = specs()
  const idOf = (script: Script, key: string) => `kana:${script}:${key}`
  const hMap = lookAlikeMap(hiraGroups)
  const kMap = lookAlikeMap(kataGroups)
  const byChar = new Map<string, Spec>()
  for (const s of sp) byChar.set(s.h, s)
  const out: Kana[] = []
  for (const script of ['h', 'k'] as Script[]) {
    for (const s of sp) {
      const char = script === 'h' ? s.h : toKata(s.h)
      const map = script === 'h' ? hMap : kMap
      const la = [...(map.get(char) ?? [])].map(c => {
        const hc = script === 'h' ? c : [...c].map(x => String.fromCharCode(x.charCodeAt(0) - 0x60)).join('')
        const t = byChar.get(hc)
        return t ? idOf(script, t.key) : ''
      }).filter(Boolean)
      out.push({
        id: idOf(script, s.key),
        char,
        script,
        romaji: s.romaji,
        alt: s.alt ?? [],
        group: s.group,
        row: s.row,
        col: s.col,
        twinId: idOf(script === 'h' ? 'k' : 'h', s.key),
        lookAlikes: la,
      })
    }
  }
  return out
}

export const kana: Kana[] = buildKana()
