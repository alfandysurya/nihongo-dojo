# Nihongo Dojo

A personal JLPT N5 and N4 study app: hiragana and katakana, 365 kanji and 1,386 words, with romaji typing that turns into kana,
spaced repetition, XP and streaks, vocab of the day and your own word bank. Local-first PWA with optional Supabase sync.

## Run it
```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit, content and data tests
npm run build      # static output in dist/
```

## Content
`public/content/` is generated and committed. To rebuild it: `npm run fetch-sources` (downloads the pinned 98 MB kanjiapi file) then `npm run content`.
Hand edits go in `curated/` (kanji primary meanings and quiz readings, themes, the frozen curriculum). See `scripts/content/report.md`.

## Deploy
GitHub Pages: every push to main deploys to https://alfandysurya.github.io/nihongo-dojo/ via `.github/workflows/pages.yml`
(one-time: repo Settings → Pages → Source: GitHub Actions). For sync on Pages, add repository variables
`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (Settings → Secrets and variables → Actions → Variables).
Vercel also works (`vercel.json`); set the same two env vars there.

## Sync (optional)
Without `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` the app runs on this device only. Setup steps: [supabase/README.md](supabase/README.md).

## Docs
- `docs/TSD.md` technical spec, `docs/ARCHITECTURE.md` module contract.

## Credits
Kanji data: KANJIDIC via kanjiapi.dev / jlpt_kanji_json_msgpack (EDRDG, CC BY-SA 4.0). Vocabulary: open-anki-jlpt-decks (MIT). WanaKana (MIT).
