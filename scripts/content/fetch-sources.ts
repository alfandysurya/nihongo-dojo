// npm run fetch-sources: downloads the 98 MB kanjiapi_full.json at a pinned commit and verifies its SHA-256.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const COMMIT = '13e83cc0ae9461cde3dc148ff4137717d51d0c6a'
const URL_ = `https://raw.githubusercontent.com/christianytan/jlpt_kanji_json_msgpack/${COMMIT}/kanjiapi_full.json`
const SHA256 = 'b6bcd0cddab4a232582f807575c1c586431c90d5b0476b5046441897d0c4feda'
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const target = resolve(root, 'sources/kanjiapi_full.json')

const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex')

if (existsSync(target) && sha(readFileSync(target)) === SHA256) {
  console.log('sources/kanjiapi_full.json already present and verified')
  process.exit(0)
}
console.log(`Downloading ${URL_}`)
const res = await fetch(URL_)
if (!res.ok) {
  console.error(`Download failed: HTTP ${res.status}`)
  process.exit(1)
}
const buf = Buffer.from(await res.arrayBuffer())
const got = sha(buf)
if (got !== SHA256) {
  console.error(`SHA-256 mismatch: expected ${SHA256}, got ${got}. File not saved.`)
  process.exit(1)
}
mkdirSync(dirname(target), { recursive: true })
writeFileSync(target + '.tmp', buf)
renameSync(target + '.tmp', target)
console.log(`Saved sources/kanjiapi_full.json (${(buf.length / 1024 / 1024).toFixed(1)} MB), SHA-256 verified`)
