// What each word of a sentence is, so tapping it can explain it: the dictionary word (with its endings) or the particle,
// and the grammar patterns that explain them. Built from the same tokens as the word colours (wordTypes.ts).
import { toHiragana } from 'wanakana'
import type { TapWord } from '../../src/content/types.ts'
import { PARTICLES } from '../../src/domain/particles.ts'
import type { FullTok } from './alignLib.ts'
import { tokenReadings, tokenTypes } from './wordTypes.ts'

/** A word that can be found: `id` is a course word, or a key of glossary.json. */
export interface Entry { id: string; reading: string; suffix?: boolean }
export type Find = (form: string) => Entry[]

/** Patterns seen in a verb or adjective with its endings; `next` = the token after it. The first two that fit are kept,
 *  so the special ones come before the plain ones. */
const ENDINGS: [RegExp, string, RegExp?][] = [
  [/ていただけません$|でいただけません$/, 'n4:te-itadakemasen-ka'], [/[てで](下さいません|くださいません)$/, 'n4:te-kudasaimasen-ka'],
  [/ないで(ください|下さい)$/, 'n5:nai-de-kudasai'], [/[てで](ください|下さい)$/, 'n5:te-kudasai'],
  [/な(ければ|くては)(なりません|ならない|いけません|いけない)$/, 'n5:nakereba'],
  [/[てで]し(まい|まう|まっ)/, 'n4:te-shimau-done'], [/[てで]お(き|く|い)/, 'n4:te-oku'], [/[てで]あ(り|る|っ)/, 'n4:te-aru'], [/[てで]み(ます|る|た|て|ました|たい)/, 'n4:te-miru'],
  [/[てで]もら/, 'n5:te-moraimasu'], [/[てで]くれ/, 'n5:te-kuremasu'], [/[てで]あげ/, 'n5:te-agemasu'], [/[てで]いただ/, 'n4:te-itadaku'],
  [/[てで]い(る|ます|た(?!だ)|ました|ない|ません|て|なかった)/, 'n5:te-imasu'],
  [/ません$/, 'n5:masen-ka', /^か$/], [/ましょう$/, 'n5:mashou-ka', /^か$/], [/ましょう$/, 'n5:mashou'],
  [/た(い|く|かった)/, 'n5:tai'], [/すぎ/, 'n4:sugiru'], [/(やす|にく)(い|く)/, 'n4:yasui-nikui'], [/(たり|だり)/, 'n5:tari'], [/(たら|だら)$/, 'n5:tara'], [/ば$/, 'n4:ba'],
]
const VERB: [RegExp, string][] = [
  [/(ました|ませんでした)$/, 'n5:mashita'], [/(ます|ません)$/, 'n5:masu'], [/(て|で)$/, 'n5:te-te'], [/([ただ]|ない|なかった|[うくぐすつぬぶむる])$/, 'n5:plain-verb'],
]
const ADJECTIVE: [RegExp, string][] = [[/くない$/, 'n5:adj-negative'], [/かった$/, 'n5:past-adj'], [/くて$/, 'n5:kute-de'], [/そう(な|に)?$/, 'n4:sou-adj']]

/** The pattern that explains a particle here, when the course has one. */
function particlePattern(p: string, t: FullTok, prev: FullTok | undefined, next: FullTok | undefined): string | undefined {
  const after = next?.basic_form ?? ''
  switch (p) {
    case 'は': return 'n5:wa-desu'
    case 'が':
      if (t.pos_detail_1 === '接続助詞') return 'n5:ga-but'
      if (/^(ある|いる)$/.test(after)) return 'n5:ga-arimasu'
      if (/^(好き|上手|下手|嫌い)$/.test(after)) return 'n5:ga-suki'
      return after === '分かる' ? 'n5:ga-wakarimasu' : undefined
    case 'を': return 'n5:o'
    case 'に':
      if (/^(時|分|半|月|日|曜日|年)$/.test(prev?.surface_form ?? '') || /[^半][時分月日年]$/.test(prev?.surface_form ?? '')) return 'n5:time-ni'
      return /^(ある|いる)$/.test(after) ? 'n5:wa-ni-arimasu' : undefined
    case 'へ': return 'n5:e-ikimasu'
    case 'と':
      if (/^(思う|おもう)$/.test(after)) return 'n5:to-omoimasu'
      if (/^(言う|いう)$/.test(after)) return 'n5:to-iimashita'
      if (t.pos_detail_1 === '接続助詞') return 'n5:to-if'
      return t.pos_detail_1 === '並立助詞' ? 'n5:to-and' : undefined
    case 'も': return 'n5:mo'
    case 'の': return t.pos_detail_1 === '連体化' ? 'n5:no-owner' : undefined
    case 'か': return 'n5:ka'
    case 'から': return t.pos_detail_1 === '接続助詞' ? 'n5:kara-reason' : 'n5:kara-made'
    case 'まで': return 'n5:kara-made'
    case 'までに': return 'n5:made-ni'
    case 'や': return 'n5:ya'
    case 'より': return 'n5:yori'
    case 'だけ': return 'n5:dake'
    case 'しか': return 'n4:shika'
    case 'くらい': case 'ぐらい': return 'n5:gurai'
    case 'ながら': return 'n4:nagara'
    case 'し': return 'n4:shi'
    case 'ので': return 'n4:node'
    case 'のに': return 'n4:noni-although'
    case 'かも': return 'n4:kamoshiremasen'
    case 'という': return 'n4:to-iu-imi'
    case 'な': return 'n4:prohibitive'
  }
  return undefined
}

/** です and its forms: [what it is, pattern]. */
const COPULA: Record<string, [string, string]> = {
  です: ['p:です', 'n5:wa-desu'], でした: ['p:でした', 'n5:past-neg'], だ: ['p:だ', 'n5:plain-adj'], だった: ['p:だった', 'n5:plain-adj'],
  で: ['p:で-', 'n5:kute-de'], でしょう: ['p:でしょう', 'n4:deshou-guess'], なら: ['p:なら', 'n4:nara'],
}

const HAS_KANJI_OR_KATAKANA = /[一-鿿々ァ-ヶ]/
const common = (a: string, b: string) => { let n = 0; while (n < a.length && a[n] === b[n]) n++; return n }
/** The entry that is read like the sentence reads it (人 = ひと or じん). An inflected word only shares its start. */
function best(list: Entry[], reading: string, suffix = false): Entry | undefined {
  return [...list].map((e) => ({ e, r: toHiragana(e.reading) })).sort((x, y) => Number(!!y.e.suffix === suffix) - Number(!!x.e.suffix === suffix) || Number(y.r === reading) - Number(x.r === reading) || common(y.r, reading) - common(x.r, reading)).map(({ e }) => e)[0]
}

/** Tappable words of a sentence, in order. A word that can't be found (a name) is left out. */
export function tapWords(toks: FullTok[], f: [string, string?][], find: Find): TapWord[] {
  const types = tokenTypes(toks), kana = tokenReadings(toks, f)
  const starts: number[] = []
  let pos = 0
  for (const t of toks) { starts.push(pos); pos += t.surface_form.length }
  const end = (i: number) => starts[i]! + toks[i]!.surface_form.length
  const text = (i: number, j: number) => toks.slice(i, j).map((t) => t.surface_form).join('')
  const reading = (i: number, j: number) => toHiragana(kana.slice(i, j).join(''))
  const out: TapWord[] = []
  for (let i = 0; i < toks.length; ) {
    const t = toks[i]!
    if (t.pos === '記号') { i++; continue }
    if (types[i] === 'p') {
      // までに, のに and the like are one word.
      const n = PARTICLES[text(i, i + 2)] && types[i + 1] === 'p' ? 2 : 1
      let p = text(i, i + n)
      const after = toks[i + n]
      if (p === 'か' && after && after.pos !== '記号') p = 'か-' // どこかへ
      if (PARTICLES[p]) {
        const pattern = particlePattern(p, t, toks[i - 1], toks[i + n])
        out.push([starts[i]!, end(i + n - 1), `p:${p}`, ...(pattern ? [pattern] : [])])
      }
      i += n
      continue
    }
    if (t.pos === '助動詞' && !types[i]) {
      // です, でした, だった: with its か left outside.
      let j = i + 1
      while (j < toks.length && toks[j]!.pos === '助動詞' && !types[j]) j++
      const s = text(i, j)
      const known = COPULA[s]
      if (known) out.push([starts[i]!, end(j - 1), ...known])
      i = j
      continue
    }
    if (/^じゃあ?$/.test(t.surface_form) && /^(ない|ある)$/.test(toks[i + 1]?.basic_form ?? '')) {
      let j = i + 2
      while (j < toks.length && toks[j]!.pos === '助動詞') j++
      out.push([starts[i]!, end(j - 1), 'p:じゃありません', 'n5:ja-arimasen'])
      i = j
      continue
    }
    if (t.surface_form === 'の' && t.pos === '名詞') { out.push([starts[i]!, end(i), 'p:の-', 'n4:no-wa']); i++; continue }
    // 森さん is a name, not a forest; 有名だそうです says "I heard", not "yes".
    if ((toks[i + 1]?.surface_form === 'さん' && (t.pos_detail_1 === '固有名詞' || t.surface_form === '森')) || (t.surface_form === 'そう' && toks[i - 1]?.pos === '助動詞')) { i++; continue }
    // The longest run of tokens that is one word (飲み物, 晩ご飯).
    let j = i + 1, entry: Entry | undefined
    for (let n = Math.min(6, toks.length - i); n > 1; n--) {
      const s = text(i, i + n)
      if (!HAS_KANJI_OR_KATAKANA.test(s) && s.length < 4 && toks[i + n]?.surface_form !== '、') continue
      const hits = find(s).filter((e) => toHiragana(e.reading) === reading(i, i + n))
      if (hits.length) { entry = hits[0]; j = i + n; break }
    }
    const type = types[i]
    if (!entry) {
      // 勉強します: the word is 勉強.
      const base = t.basic_form && t.basic_form !== '*' ? t.basic_form : t.surface_form
      const suffix = t.pos_detail_1 === '接尾' || toks[i - 1]?.pos_detail_1 === '数'
      entry = (t.surface_form === 'ください' ? find('ください')[0] : undefined) ?? best(find(base), reading(i, i + 1), suffix) ?? best(find(t.surface_form), reading(i, i + 1), suffix)
    }
    if (type === 'v' || type === 'a') while (j < toks.length && types[j] === type && (toks[j]!.pos === '助動詞' || toks[j]!.pos === '助詞' || /^(非自立|接尾)$/.test(toks[j]!.pos_detail_1) || (toks[j - 1]!.pos === '名詞' && toks[j]!.pos === '動詞') || /^(くださる|下さる)$/.test(toks[j]!.basic_form ?? ''))) j++
    if (entry) {
      const s = text(i, j), next = toks[j]?.surface_form ?? ''
      const notes = type === 'v' || type === 'a' ? ENDINGS.filter(([re, , n]) => re.test(s) && (!n || n.test(next))).map(([, id]) => id) : []
      if (!notes.length && type === 'v') notes.push(...VERB.filter(([re]) => re.test(s)).slice(0, 1).map(([, id]) => id))
      if (!notes.length && type === 'a') notes.push(...ADJECTIVE.filter(([re]) => re.test(s)).slice(0, 1).map(([, id]) => id))
      if (notes.length < 2 && toks.slice(i, j).some((x) => x.basic_form === 'れる')) notes.unshift('n4:passive-person')
      if (notes.length < 2 && toks.slice(i, j).some((x) => /^(せる|させる)$/.test(x.basic_form ?? ''))) notes.unshift('n4:causative-make')
      out.push([starts[i]!, end(j - 1), entry.id, ...notes.slice(0, /kudasai|itadakemasen/.test(notes[0] ?? '') ? 1 : 2)])
    }
    i = j
  }
  return out
}
