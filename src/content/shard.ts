// Works in the app (Vite sets BASE_URL) and in node scripts (no import.meta.env).
const BASE: string = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';

// Shared by the content pipeline (writes shards) and data/bankio.ts (fetches them).
// Lookup shards: /content/lookup/k-<bucket>.json (kanji) and /content/lookup/w-<bucket>.json (words).

/** Bucket key for a character: kana get one bucket per character, everything else 128 code points per bucket. */
export function shardBucket(ch: string): string {
  const cp = ch.codePointAt(0) ?? 0
  if (cp >= 0x3040 && cp <= 0x30ff) return 'k' + cp.toString(16)
  return (cp >>> 7).toString(16)
}

export function kanjiShardUrl(ch: string): string {
  return `${BASE}content/lookup/k-${shardBucket(ch)}.json`
}

export function wordShardUrl(ch: string): string {
  return `${BASE}content/lookup/w-${shardBucket(ch)}.json`
}
