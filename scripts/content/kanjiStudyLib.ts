// Parses KanjiVG SVGs into a part tree + stroke paths, for the kanji card's "layer by layer" view and stroke order.

export interface PartNode {
  /** The part's character (KanjiVG element), when it has one. */
  e?: string
  /** Short meaning of the part, when known. */
  m?: string
  /** Where it sits: left, right, top, bottom, enclose, ... */
  pos?: string
  /** Stroke indices (0-based) this part covers. */
  s: number[]
  c?: PartNode[]
}

export interface KanjiStudy {
  /** Heisig keyword (Remembering the Kanji), when known. */
  kw: string | null
  /** Stroke paths in stroke order, 109x109 viewBox. */
  strokes: string[]
  tree: PartNode
  /** Original keyword story (curated/kanji-stories.json). */
  story?: string
  /** A plain-English explanation of the kanji and how it is used. */
  def?: string
}

/** Parse one KanjiVG file. meaningOf gives a short meaning for a part character. */
export function parseKanjiVG(svg: string, meaningOf: (c: string) => string | undefined): { strokes: string[]; tree: PartNode } {
  // Only the stroke-path group; the numbers group comes after it.
  const start = svg.indexOf('<g id="kvg:StrokePaths')
  const end = svg.indexOf('<g id="kvg:StrokeNumbers')
  const body = svg.slice(start, end > start ? end : undefined)
  const strokes: string[] = []
  const root: PartNode = { s: [], c: [] }
  const stack: PartNode[] = [root]
  const tag = /<(\/?)(g|path)\b([^>]*?)(\/?)>/g
  let first = true
  for (let m = tag.exec(body); m; m = tag.exec(body)) {
    const [, close, name, attrs, selfClose] = m
    const attr = (k: string) => new RegExp(`(?<![\\w:-])${k}="([^"]*)"`).exec(attrs!)?.[1]
    if (name === 'path') {
      const d = attr('d')
      if (!d) continue
      const i = strokes.push(d) - 1
      for (const n of stack) n.s.push(i)
      continue
    }
    if (close) { if (stack.length > 1) stack.pop(); continue }
    if (first) { first = false; stack.push({ s: [], c: [] }); root.c!.push(stack[stack.length - 1]!); if (selfClose) stack.pop(); continue }
    const e = attr('kvg:element')
    const orig = attr('kvg:original')
    const node: PartNode = { s: [], c: [] }
    if (e) node.e = e
    const mean = (e && meaningOf(e)) || (orig && meaningOf(orig))
    if (mean) node.m = mean
    const pos = attr('kvg:position')
    if (pos) node.pos = pos
    stack[stack.length - 1]!.c!.push(node)
    if (!selfClose) stack.push(node)
  }
  // root wraps the StrokePaths group; its only child is the kanji itself.
  const kanji = root.c![0]!.c![0] ?? root.c![0]!
  return { strokes, tree: tidy(kanji) }
}

/** Drop empty groups and merge KanjiVG's split parts (kvg:part 1/2 of the same element) by element+meaning. */
function tidy(n: PartNode): PartNode {
  let kids = (n.c ?? []).filter((k) => k.s.length).map(tidy)
  // A group with no element and one child is just a wrapper.
  kids = kids.flatMap((k) => (!k.e && k.c?.length === 1 ? k.c : [k]))
  // Split parts of one element (e.g. 口 around something) share the element: merge them.
  const merged: PartNode[] = []
  for (const k of kids) {
    const prev = merged.find((x) => x.e && x.e === k.e && !x.c?.length && !k.c?.length)
    if (prev) { prev.s = [...prev.s, ...k.s].sort((a, b) => a - b); continue }
    merged.push(k)
  }
  const out: PartNode = { ...n, s: n.s }
  if (merged.length > 1 || (merged.length === 1 && merged[0]!.c?.length)) out.c = merged.length === 1 ? merged[0]!.c : merged
  else delete out.c
  return out
}
