// npm run kanji-study: builds public/content/kanji-study.json for every kanji in n5.json + n4.json:
// Heisig keyword, KanjiVG stroke paths + part tree (layer-by-layer view, stroke order), and the curated
// original story + explanation from curated/kanji-stories/.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseKanjiVG, type KanjiStudy } from './kanjiStudyLib.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const P = (p: string) => resolve(root, p)

// Meanings for parts: Heisig keyword or first meaning for kanji, radical names for the rest.
const big = JSON.parse(readFileSync(P('sources/kanji_jlpt_only.json'), 'utf8')) as Record<string, { heisig_en: string | null; meanings: string[] }>
const radMeaning = new Map<string, string>()
for (const f of ['radicals.txt', 'radicals_variants.txt']) {
  for (const line of readFileSync(P(`sources/kanji-parts/${f}`), 'utf8').split('\n')) {
    const cols = line.split('\t')
    if (cols[0] && cols[5]) radMeaning.set(cols[0], cols[5].split(',')[0]!.trim())
  }
}
const meaningOf = (c: string): string | undefined => {
  const k = big[c]
  if (k) return k.heisig_en ?? k.meanings.find((m) => !/radical/.test(m)) ?? k.meanings[0]
  return radMeaning.get(c)
}

type Story = { story: string; def: string }
// Every JSON file in curated/kanji-stories/ ({ "休": { story, def } }), merged.
const storyDir = P('curated/kanji-stories')
const stories: Record<string, Story> = {}
if (existsSync(storyDir)) for (const f of readdirSync(storyDir).filter((f) => f.endsWith('.json')).sort()) Object.assign(stories, JSON.parse(readFileSync(`${storyDir}/${f}`, 'utf8')))

const out: Record<string, KanjiStudy> = {}
let missingSvg = 0
for (const lv of ['n5', 'n4']) {
  const level = JSON.parse(readFileSync(P(`public/content/${lv}.json`), 'utf8')) as { kanji: { char: string }[] }
  for (const { char } of level.kanji) {
    const file = P(`sources/kanjivg/${char.codePointAt(0)!.toString(16).padStart(5, '0')}.svg`)
    if (!existsSync(file)) { missingSvg++; continue }
    const { strokes, tree } = parseKanjiVG(readFileSync(file, 'utf8'), meaningOf)
    const s = stories[char]
    out[char] = { kw: big[char]?.heisig_en ?? null, strokes, tree, ...(s ? { story: s.story, def: s.def } : {}) }
  }
}
writeFileSync(P('public/content/kanji-study.json'), JSON.stringify(out))
const n = Object.keys(out).length
console.log(`kanji-study.json: ${n} kanji, ${Object.values(out).filter((k) => k.story).length} with a story, ${missingSvg} missing KanjiVG files`)
