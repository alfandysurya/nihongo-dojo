<p align="center">
  <img src="public/icon-192.png" alt="Nihongo Dojo Japanese learning app logo" width="96" height="96">
</p>
<h1 align="center">Nihongo Dojo: JLPT Japanese study app</h1>
<p align="center">A free JLPT N5 and N4 Japanese study app for learning hiragana, katakana, 365 kanji and 2,201 vocabulary words, with spaced repetition (SRS) flashcards, games and romaji everywhere.<br>
<a href="https://alfandysurya.github.io/nihongo-dojo/">Live app</a> · installable PWA · syncs across devices (optional Supabase)</p>
<p align="center">
  <a href="https://github.com/alfandysurya/nihongo-dojo/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/alfandysurya/nihongo-dojo/actions/workflows/ci.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-blue"></a>
  <img alt="Node 22" src="https://img.shields.io/badge/node-22-339933">
</p>
<p align="center"><a href="#quick-start">Quick start</a> · <a href="#setup">Setup</a> · <a href="#features">Features</a> · <a href="#deploy">Deploy</a></p>

<p align="center">
  <a href="docs/screenshots/demo.mp4"><img src="docs/screenshots/demo.gif" alt="80-second tour of Nihongo Dojo: Home, the Learn path, a kanji page with stroke order, writing by hand, example sentences, grammar, reviews, games, the practice N5 exam, stats, search, dark mode and the computer layout" width="800"></a><br>
  <a href="docs/screenshots/demo.mp4">Watch the 80-second tour in full quality</a> (no sound; the progress shown is made up)
</p>

<p align="center">
  <img src="docs/screenshots/home.png" alt="Nihongo Dojo home screen with daily goal, streak and word of the day" width="200">
  <img src="docs/screenshots/review.png" alt="Spaced repetition review tab with reviews due today and memory strength" width="200">
  <img src="docs/screenshots/learn.png" alt="Guided JLPT learning path from hiragana and katakana to N5 and N4 kanji" width="200">
</p>
<p align="center">
  <img src="docs/screenshots/kanji.png" alt="Kanji study card with meaning, kun and on readings and romaji" width="200">
  <img src="docs/screenshots/flashcards.png" alt="Swipeable Japanese kanji flashcards game" width="200">
  <img src="docs/screenshots/lesson.png" alt="Japanese vocabulary quiz question typed in romaji" width="200">
</p>

## Features

**Learn**
- A guided path: hiragana and katakana first (pattern-based, with a placement check), then N5 and N4 kanji and vocabulary in small lessons that follow the textbook Minna no Nihongo, with a level test at the end of each level. A lesson needs 60% to open the next one.
- Kanji study cards in plain English: meaning, Japanese (kun) and Chinese (on) readings with romaji, which reading each word uses, building blocks (parts) and sound families, stroke order, a short story to remember it by, example words and audio.
- Writing: draw kana and kanji by hand. Each stroke is checked for order, direction and shape.
- Grammar: 195 N5 and N4 patterns in 80 short lessons. Each has a card with how to build it and example sentences, then questions: fill in the blank, word order and meaning.
- Words with readings, romaji, example sentences and audio (device text-to-speech). In sentences, verbs, particles and adjectives have their own colours, a line follows the voice, and tapping a word shows its meaning.
- Type answers in romaji; they turn into kana as you type.

**Remember**
- Spaced repetition that runs by itself: right answers move a card up the ladder (1 day, 3 days, a week, a month), wrong ones bring it back tomorrow. Reviews open at midnight.
- Review tab with what's due today, a "Memory" strength meter for every lesson group, and a cue on the tab when reviews are waiting.
- Weakest items with "Practice these": a recap card, harder questions (which word uses this kanji, its Chinese reading, what its words mean) and an "I got it" button.
- Word of the day: a new word every day, never one you're already reviewing.

**Play**
- Games: kanji flashcards (flip and swipe), typing challenge, writing, look-alike duel (シ or ツ?) and kana speed tap. Games never change your reviews.

**Test yourself**
- N5 final review: two practice exams with the real test's question types and timing. Vocabulary, and grammar and reading, are ready; listening is still to come.

**Track**
- Daily goal, XP, levels, streaks with freezes and achievements.
- GitHub-style activity graph, accuracy, coverage, upcoming reviews and an exam countdown.
- Customizable Home: greeting that follows the clock (おはよう / こんにちは / こんばんは) with your name, and sections you can reorder, remove and add back.

**Your stuff**
- My bank: everything you've learned, searchable by romaji, plus your own words with tags and CSV import/export.
- Light, dark or auto theme; avatar; sounds for answers; works offline; sign-in with email link or Google and sync between phone and computer.

See [CHANGELOG.md](CHANGELOG.md) for every change.

## Quick start
```bash
git clone https://github.com/alfandysurya/nihongo-dojo.git
cd nihongo-dojo
npm ci
npm run dev        # http://localhost:5173
```
That is all you need to study on one device: progress is saved in the browser, and nothing has to be configured.

## Setup

### Prerequisites
- [Node.js](https://nodejs.org/) 22 (what CI uses) and npm.
- Optional: a free [Supabase](https://supabase.com) project, only for sign-in and sync between devices.

### Configure (optional)
Copy [`.env.example`](.env.example) to `.env.local` (git-ignored) to turn on sync in `npm run dev`:

| Variable | What it is | Without it |
|---|---|---|
| `VITE_SUPABASE_URL` | Project URL from Supabase Project Settings > API | app runs on this device only, no sign-in |
| `VITE_SUPABASE_ANON_KEY` | the anon (publishable) key; public by design, row level security and the allowlist protect the data | same |
| `VITE_GOOGLE_AUTH` | `true` shows the Google sign-in button | email sign-in only |

The Supabase tables, allowlist and sign-in settings: [supabase/README.md](supabase/README.md).

`npm run build` reads `.env.production`, which points at the maintainer's Supabase project. In your own fork, put your
project's values there, or empty it to build an app that stays on one device.

### Run and check
| Command | What it does |
|---|---|
| `npm run dev` | dev server at http://localhost:5173 |
| `npm test` | unit, content and data tests (Vitest) |
| `npm run lint` | oxlint |
| `npm run typecheck` | TypeScript, no output |
| `npm run build` | static output in `dist/` (PWA included) |
| `npm run preview` | serve the built `dist/` |

CI runs typecheck, test and build on every pull request.

## Content
`public/content/` is generated and committed. To rebuild it: `npm run fetch-sources` (downloads the pinned 98 MB kanjiapi file) then `npm run content`.
Hand edits go in `curated/` (kanji primary meanings and quiz readings, themes, textbook lesson numbers, added words, the frozen curriculum). See `scripts/content/report.md`.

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
Kanji data: KANJIDIC via kanjiapi.dev / jlpt_kanji_json_msgpack (EDRDG, CC BY-SA 4.0). Stroke order: KanjiVG (© Ulrich Apel, CC BY-SA 3.0). Vocabulary: open-anki-jlpt-decks (MIT). WanaKana (MIT).

## More projects

Other open-source projects by [@alfandysurya](https://github.com/alfandysurya):

- [clam](https://github.com/alfandysurya/clam): run two Claude Code accounts on one computer and move chats between them.
- [finaci-trading-bot](https://github.com/alfandysurya/finaci-trading-bot): paper-first US stock screener and trading assistant in Python.
- [Inside the Digit Machine](https://github.com/alfandysurya/digit-machine-explainer): interactive CNN explainer: draw a digit and watch a neural network read it ([live](https://alfandysurya.github.io/digit-machine-explainer/)).
- [Pockéd](https://github.com/alfandysurya/pocked): payday budgeting PWA for households, built with React and Supabase ([live](https://alfandysurya.github.io/pocked/)).

## License
Code is under the [MIT License](LICENSE). Bundled third-party data keeps its own license (see Credits): the KANJIDIC kanji data stays CC BY-SA 4.0.
