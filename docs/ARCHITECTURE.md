# Nihongo Dojo: architecture contract

Full spec: docs/TSD.md (exported from the TSD Claude Doc). This file is the module contract.

## Folders and the import rule
- `src/content/` content types (`types.ts`) and loaders (`load.ts`). Content is static JSON in `public/content/`, built by `npm run content`.
- `src/domain/` pure functions: time, rng, srs, grading, xp, streak, achievements, merge, session builder, vocab-of-day pick.
  **Imports nothing** from data/, features/, ui/ (types from content/types.ts are fine). Every function takes `now` (ms) as an argument.
- `src/data/` Dexie DB (`db.ts`), repositories (`repo.ts`, the only writer), live-query hooks (`queries.ts`), Supabase `auth.ts`, `sync.ts`, `backup.ts`, `bankio.ts`.
- `src/ui/` shared presentational components and `tokens.css` (Lingo tokens). Never hard-code colours: use Tailwind classes from the theme (`bg-primary`, `text-danger`, …) or `var(--…)`.
- `src/features/<feature>/` screens. Features may import content, domain, data, ui. Features never write to Dexie directly.

## Ids
kana:h:shi, kanji:曜, word:<guid>, bank:<uuid>, lesson:n5:0042, card = `${itemId}#${facet}` (facet: recognize | meaning | reading).

## Shared contracts
Stub files with exact signatures exist for every module (bodies `throw new Error('TODO')`). Implement them without changing
exported names or signatures; if a signature must change, keep it backward compatible and note it in your report.
