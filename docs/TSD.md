
# JLPT Study App: Technical Specification (Phase 1)
 · 
## Overview
Phase 1 ships as a static, phone-first web app that keeps working with no connection: all content is bundled JSON built by a pipeline, progress lives in the browser's IndexedDB, and a small Supabase backend syncs it across all your devices (with a JSON backup as well). This spec turns the [https://claude.ai/artifact/65hYZqzPjyMevCPwgyfqmp] PRD: JLPT N5–N4 Study App into a buildable design for one user (Alfandy).
Phase 1 scope
Hiragana and katakana course (katakana taught as the twin of each hiragana), with fill-the-grid progress, look-alike duels, speed tap and a romaji typing drill.
Kanji: 149 N5 and 216 N4 (a kanji moves up one level when it appears in 2 or more of that level's words; see Content pipeline).
Vocabulary: 718 N5 and 668 N4 words (every row of the source lists) plus 815 words and phrases from Minna no Nihongo, in themed sets of up to 10.
Spelling answers: romaji typed into the box turns into hiragana as you type; answers are checked in kana.
Review queue (spaced repetition), XP, levels, streaks, achievements, dashboard and vocab of the day.
My bank: your own kanji and words, auto-filled from the datasets, with tags and CSV import and export.
Next phase (designed for, not built): grammar, reminders (reuses the sync backend), audio, mock tests, stroke order, mistake notebook, furigana toggle, dark mode, offline My bank lookups.
Design principles
Content is data, never code: adding grammar or N3 later means new JSON files and new exercise types, not a rewrite.
Every learner write goes through one repository layer, so the sync engine sees every change.
Grading, SRS and XP are pure functions with unit tests, because bugs there hurt learning most.
Small and fast on a phone: under 300 KB of JavaScript (gzipped) on first load, and content loaded per level.
## Architecture and stack
The app is a single-page React app built with Vite, served as static files, with Dexie (IndexedDB) for progress. The only server is Supabase, for sign-in and sync, so Next.js server features are not needed and a Vite build deploys to any static host for free.
Only data/ touches storage and talks to Supabase, so screens never wait on the network and sync can fail without breaking study.
Layer
Choice
Why
Language
TypeScript (strict)
Shared types between pipeline, content and app catch schema drift
Build and dev
Vite
Fast builds, simple static output, code splitting per route
UI
React, React Router
Familiar, large ecosystem; routes split per screen
Styling
Tailwind CSS with Lingo tokens as theme variables
Tokens in one place; dark mode later is a second set of CSS variables
State
Zustand for session state; Dexie liveQuery for stored data
Lesson player state stays in memory; dashboard re-renders when data changes
Storage
IndexedDB through Dexie 4
Structured tables, indexes for the due query, versioned migrations
Kana input
WanaKana
Live romaji-to-hiragana on input, plus kana helpers for grading
Spaced repetition
Own fixed-ladder scheduler behind a Scheduler interface
Matches the PRD ladder; ts-fsrs can replace it later without touching callers
CSV
Papa Parse
Robust CSV import and export for My bank
Charts
Hand-rolled SVG components
Four small charts do not justify a chart library
PWA
Web app manifest + vite-plugin-pwa (precache the app shell plus kana.json, n5.json and n4.json, about 160 KB gzipped; lookup shards stay online-only)
Installable, and lessons and reviews open with no connection; offline My bank lookups are next phase
Tests
Vitest, React Testing Library, Playwright
Unit, component and end-to-end
Hosting
Cloudflare Pages or Vercel (static), plus a Supabase free-tier project for sign-in and sync
Free, HTTPS, preview deploys per branch
Module layout
The rule between folders: features may call domain, content and data; domain imports nothing from the others, so it runs in tests without a browser.
## Data model and storage schema
Data splits in two: read-only content shipped as JSON (identical for every install) and learner data in IndexedDB, synced to Supabase. Learner rows never copy content; they point at it by an id that never changes, so rebuilding content never breaks progress.
Stable ids
Thing
Id format
Where it comes from
Kana
kana:<script>:<romaji>
kana:h:shi, kana:k:kya
Kanji
kanji:<char>
kanji:曜
Word
word:<guid>
The source CSV's guid column (unique in both files), so fixing a word's reading or meaning never changes its id
Unit, skill, lesson
lesson:n5:0042
Assigned once in the committed curated/curriculum.json; never renumbered
Bank item
bank:<uuid>
Created on the device
Grammar (next phase)
grammar:<level>:<slug>
grammar:n5:tai
Review card
<itemId>#<facet>
kanji:曜#reading
Content types (TypeScript)
kind: 'grammar' and an empty grammar file exist from day one, so the next phase adds rows, not types.
Learner tables (Dexie)
Table
Fields
Notes
cards
id, itemId, facet, stage (0 to 4), dueAt, lapses, correct, wrong, lastSeenAt, orphaned, schedulerState, updatedAt
One per item facet; schedulerState holds FSRS stability and difficulty later
lessons
lessonId, completedAt, accuracy, perfect, updatedAt
Unlocks the next lesson on the path
activity
id (date:deviceId), date, tz, deviceId, lessonXp, reviewsCorrect, reviews, answered, correct, updatedAt
Raw counts only; daily XP, goal and caps are computed from the summed day (XP section)
answers
id (UUID), cardId, at, correct, given, expected, ms
Weakest items and accuracy; the mistake notebook next phase
freezes
week (e.g. 2026-W50), date covered, updatedAt
At most one row per week on every device
vocabOfDay
date, wordId, action (added or known), actedAt
One row per date, so its +5 XP can only count once
bank
id, type, written, reading, meanings, note, example, tags, source, datasetRef, createdAt, updatedAt, deletedAt
Custom items; they get cards like built-in ones
overrides
itemId, meanings?, reading?, note?, example?, updatedAt, deletedAt
Merged over content at read time
achievements
id, earnedAt
settings
goal, newPerDay, examDate, profile
Synced, last write wins. Total XP and level are never stored: they are derived
local
deviceId, cursor, lastServerMs, generation, lastBackupAt
This device only; never synced, never in backups
Due query: cards.where('dueAt').belowOrEqual(now), sorted by how overdue each card is. Orphaned cards get dueAt set to the far future, so they never show up as due.
Content updates: content JSON carries contentVersion. When it changes, cards whose item no longer exists are marked orphaned (kept, hidden). New items get no cards until their lesson is completed, so nothing comes due untaught.
Migrations: Dexie db.version(n).upgrade() for each local schema change; the server table is generic, so it rarely needs one.
Backup file: Settings has Export and Import. Export writes jlpt-backup-YYYY-MM-DD.json with every synced table (not local or outbox):
Import validates with a zod schema, shows what it will replace, then follows the reset-and-restore flow in Device sync, so the restored data wins on every device. The app asks for persistent storage (navigator.storage.persist()) on first run and nudges a backup every 30 days.
## Device sync
Progress syncs across all your devices through a small Supabase backend (Postgres, auth and an API, free tier), decided by Alfandy on 8 Dec 2026. The app stays local-first: every screen reads and writes IndexedDB, and a background sync engine copies changes to and from the server, so study never waits on the network.
Sign-in
Main sign-in: a 6-digit code sent by email (Supabase email OTP) and typed into the app. A Home Screen app on iPhone keeps its storage apart from Safari, so an emailed link would sign in Safari, not the app; a typed code signs in wherever you type it.
Google sign-in stays as an option in desktop and Android browsers.
Sign-ups are turned off once your account exists, so nobody else can create one.
Before sign-in the app works on its own; signing in on a device that already has progress merges it into the account (merge rules below).
Server schema
The server only does plain last-write-wins by updated_at, plus first-write-wins for vocabOfDay, achievements and freezes. It is one Postgres function, push_rows(rows jsonb), declared security invoker so row level security applies, which sets user_id = auth.uid() itself, rejects rows from an older generation, and returns the rows it rejected plus the server time in ms.
Merging happens in the app. A pure TypeScript merge(tbl, local, remote) applies the table rules below when pulled rows meet local ones. It is unit-tested in Vitest, which keeps the hard logic out of SQL.
Table
Rule
Why
cards
Keep the copy with the later lastSeenAt
The most recent review is the true SRS state
answers
Append only (UUID ids)
Two devices never edit the same answer
activity
Each device writes only its own row (date:deviceId)
No conflicts; days are summed when read
lessons
Earliest completedAt, best accuracy
A lesson done on either device counts
achievements
First write wins
Earned anywhere is earned, once
vocabOfDay, freezes
First write wins per date or week
One word a day and one freeze a week across devices
bank, overrides, settings
Last write wins by updatedAt; deletes are soft (deletedAt)
Simple and right for one person
Sync loop (src/data/sync.ts)
Every local write sets updatedAt and adds the row's key to outbox, in the same Dexie transaction.
Push: send outbox rows in batches of 500 through push_rows; clear them when accepted; take the server copy of rejected rows.
Pull: fetch rows where seq > cursor - 500 (an overlap, because two pushes can commit out of seq order), skip any already held with the same updated_at, merge, save the new cursor.
Runs on app open, after each lesson or review round, when the tab is hidden, when the connection returns, and every 5 minutes while open. One run at a time, guarded by a lock.
Status in the header: Synced, Syncing, Offline (changes saved on this device), or Sign in again.
Reset and restore
Reset progress and Import backup both start a new generation: the device calls start_generation(), which raises account.generation and deletes the account's server rows, then pushes a full snapshot (empty for a reset, the backup's tables for a restore) stamped with the new generation and fresh updatedAt.
The server rejects any push from an older generation, so a device that was offline cannot bring old data back.
Every pull returns the current generation. A device that sees a higher one than its own clears its synced tables and outbox and pulls everything again. Unsynced changes on that device are dropped, which the reset and import dialogs warn about.
Answers log size: about 200 answers a day is 70,000 rows a year, so answers older than 90 days are pruned on the server (a prune_answers() call once a day) and locally. A new device pulls 90 days at most.
Clocks and time zones: updatedAt = max(device clock, local.lastServerMs + 1), where lastServerMs is the server time returned by each push and pull. A study day is the device's local date (from 4:00), stored with its zone; travelling across zones can skip or repeat one day, which is accepted.
Limits and cost: one user's data is a few MB, well inside the free tier's 500 MB database ([https://supabase.com/pricing] Supabase pricing). Free projects pause after 7 days without requests ([https://supabase.com/docs/guides/platform/free-project-pausing] project pausing); daily study keeps it awake, and a paused project only stops sync, not studying.
Security: the anon key ships in the app (normal for Supabase); row level security limits every row to your user id, and a test proves a second user can neither read nor write your rows. No content is stored on the server, only learner rows.
## Content pipeline
One command, npm run content, turns pinned source files plus our curated edits into small per-level JSON files. The generated output is committed, so the app builds without running the pipeline. Counts are read from the files, never hard-coded.
Inputs
Source
Used for
License
In git?
[https://github.com/christianytan/jlpt_kanji_json_msgpack] jlpt_kanji_json_msgpack kanji_jlpt_only.json (1 MB)
Meanings, on and kun readings, strokes, frequency, source JLPT level
CC BY-SA 4.0 (EDRDG), credit in app
Yes, pinned
Same repo, kanjiapi_full.json (98 MB)
Promoted kanji with no level tag (分, 丈, 誰, 無, 坊), My bank lookups, extra glosses
CC BY-SA 4.0 (EDRDG)
No: npm run fetch-sources downloads it at a pinned commit and checks its SHA-256
[https://github.com/jamsinclair/open-anki-jlpt-decks] open-anki-jlpt-decks src/n5.csv, src/n4.csv
Words: expression, reading, meaning, tags, guid (718 N5 and 668 N4 rows on 8 Dec 2026)
MIT
Yes, pinned
curated/kana.ts
All kana with romaji, row, column, twin, look-alikes
Ours
Yes
curated/kanji.csv, words.csv, themes.csv, curriculum.json
Primary meanings, quiz readings, themes, fixes, and the frozen lesson plan
Ours
Yes
Steps
Load. Parse JSON and CSV; trim, NFC-normalise, convert full-width ASCII.
Normalise source rows. Every rewritten row is listed in the pipeline report.
Several forms in one row (足; 脚, いく; ゆく, やはり; やっぱり): the first form is the main word and drives kanji extraction; the others become accepted answers in alternatives.
Affixes (71 rows such as ～円, ～回, お～): strip ～, set isAffix, and ask them as meaning questions only, with a "suffix" or "prefix" hint.
Words with no kanji (155 N5, 126 N4, e.g. これ, テレビ): set kanaOnly; they get a meaning card only.
Meanings: keep the full gloss for display; for answer matching, remove text in brackets first, then split on ;, then on , (so "busy (people, days)" gives "busy").
Build words. One Word per source row, id word:<guid>. The row count becomes the level's word count.
Assign kanji levels (threshold 2, one constant). A kanji moves up at most one level, counted on main forms only:
N5 = source N5, plus source-N4 or unlevelled kanji used in 2 or more N5 words.
N4 = the rest of source N4, plus source-N3 or unlevelled kanji used in 2 or more N5 + N4 words.
Result on 8 Dec 2026: 149 N5 and 216 N4 (365 in total). 始 moves from N5 to N4, because once 初め; 始め keeps only its first form, 始 is in one N5 word (始まる). Threshold 3 gives 99 and 185.
Seed quiz fields. primaryMeaning = first meaning; quizReadings = readings that occur in the level's vocab readings (on-readings compared in hiragana; kun-readings on the part before the dot), top 3. The seed is written to curated/kanji.csv once, then hand-edited; later runs only seed new kanji.
Link and add furigana. Kanji.wordIds and Word.kanjiIds; furigana segments by aligning each reading to its kanji and kana runs (unaligned words get one ruby over the whole word and are listed for review).
Freeze the curriculum. The first run groups items into units, skills and lessons (one unit per Minna no Nihongo lesson, 1 to 25 for N5 and 26 to 50 for N4, then an extras unit for JLPT items the book lacks; lesson numbers come from curated/book-lessons.csv and added words from curated/extra-words.csv; the level's kanji are shared out evenly near the lessons that use them; themes from curated/themes.csv) and writes curated/curriculum.json. Later runs read that file and only append: new items go into new lessons at the end of their level; existing lesson ids and order never change. Hand edits are allowed, and the pipeline warns when one changes the items of an existing lesson.
Build lookup shards for My bank: every kanjiapi kanji (13,000+) and common EDICT words (priority tags ichi1, news1, spec1, gai1), split by the first character's code point, so one lookup loads about 20 to 60 KB.
Validate and write public/content/.
Outputs
File
Contents
Expected size
kana.json
208 kana (104 hiragana, 104 katakana) and kana lessons
under 30 KB
n5.json
149 kanji, 718 words, units, skills, lessons
under 80 KB gzipped
n4.json
216 kanji, 668 words, units, skills, lessons
under 80 KB gzipped
grammar-n5.json, grammar-n4.json
Empty arrays in phase 1
tiny
lookup/k-*.json, lookup/w-*.json
My bank lookup shards
2 to 5 MB in total, never loaded whole
manifest.json
contentVersion, file hashes, counts
tiny
Sizes are estimates to confirm in M1.
Validation rules (the pipeline fails if any break)
Every source row produces exactly one word; word counts equal the row counts of the pinned files.
Kanji counts are printed and compared with the last committed run; a change fails until it is accepted with --accept-counts.
No id contains ; or ～; every word's main reading is hiragana or katakana only.
Every kanji has a primary meaning and at least one quiz reading; kana-only words and affixes have no reading facet.
Every id is unique and every kanjiIds and wordIds reference resolves.
curriculum.json only grew: no existing lesson id was removed or reordered.
Every kanji in a lesson's words is taught earlier, or the word is marked to show furigana.
The report lists rewritten rows, ambiguous furigana and kanji with more than 3 candidate readings, for hand review.
## Spaced repetition (SRS)
Phase 1 uses the PRD's fixed five-stage ladder, behind a Scheduler interface so FSRS (via ts-fsrs) can replace it later without changing any screen or stored card.
Cards and facets. Each item has one card per facet, scheduled on its own, because you can know a kanji's meaning without its reading.
Item
Facets
Prompt for each
Kana
recognize
Kana to romaji (choice, then typing), and romaji to kana
Kanji
meaning, reading
Kanji to English; kanji to reading typed as romaji
Word
meaning, reading
Word to English (or English to word); word to reading. Kana-only words and affixes get the meaning facet only
Bank item
same as its type
Same as built-in kanji or word
A card is created when the lesson that introduces its item is completed, at stage 1, due the next day. Completing a lesson creates a card only if none exists and never lowers a stage, so items already started through kana placement, vocab of the day or My bank keep their progress.
The ladder
Stage
Name
Next review after a right answer
Grid colour
0
New
Inside the lesson
Grey
1
Learning
1 day
Purple
2
Familiar
3 days
Yellow
3
Strong
7 days
Light green
4
Mastered
30 days, and every 30 days after
Gold
Rules
Right: stage + 1 (max 4); dueAt = start of the study day + interval.
Wrong: drop 1 stage from Learning or Familiar, 2 stages from Strong or Mastered, never below 1; the card returns later in the same session and is due again tomorrow.
Only the first answer to a card in a session changes its stage; retries inside the session are for practice.
A study day starts at 4:00 local time, so a late-night session still counts for that day and reviews appear in the morning.
Intervals of 7 days or more get ±10% jitter so reviews from one big lesson day spread out.
Constants (intervals, drops, day start) live in one srs.config.ts.
Sessions
Lesson: introduces 5 to 8 new items, then about 12 exercises that start with choice questions and end with typing. Items missed are re-asked before the lesson ends.
Review: up to 20 due cards per round, most overdue first (overdue time divided by interval), with the two facets of one item never back to back. Continue offers another round.
New-item limit: default 15 new items per day (setting). Reviews are limited to 60 a day (setting), most overdue first; while more are due than that, new lessons are paused ("Continue anyway" opens one).
Skill strength (0 to 5 bars) = average stage of the skill's cards, minus one bar when more than a third are overdue.
## Romaji-to-kana input and answer checking
Reading answers are typed in romaji and shown as kana as you type, using WanaKana's IME mode; every check happens in kana, never in romaji. Typing kana directly from a Japanese phone keyboard works too.
The KanaInput component
An uncontrolled <input> bound with wanakana.bind(el, { IMEMode: 'toHiragana' }) in an effect and unbound on unmount. WanaKana rewrites the field's value, which fights React controlled inputs, so React reads the value from a ref on submit.
Switches to IMEMode: 'toKatakana' when the expected answer is katakana (loanwords and the katakana course), so - becomes ー. The switch hints that the answer is a loanword, which is accepted in phase 1.
Attributes for phones: autocapitalize="off", autocorrect="off", spellcheck=false, autocomplete="off", enterkeyhint="done", large 24 px text.
On submit, the value goes through wanakana.toKana() once more, so a trailing n becomes ん and any leftover Latin letters are caught. If letters remain, the box shakes and nothing is graded.
The same component powers the kana typing drill, kanji and word reading questions, and the My bank form.
Normalising and checking a reading wanakana.toHiragana(s.normalize('NFKC').trim(), { convertLongVowelMark: false });
const isRight = acceptedReadings(card).some(r => norm(r) === norm(given));]]>
Prompt
Accepted readings
Kanji alone
Any quizReadings; on-readings in hiragana or katakana; kun-readings as the stem (ひと) or with okurigana (ひとつ)
Word
The word's reading only, in either script
Kana
The kana itself; for romaji answers the standard spellings plus common variants (shi/si, chi/ti, tsu/tu, fu/hu, ji/zi)
Soft answers (no penalty, one retry)
A real reading of the kanji that is not the one asked for: "That is a reading of 日, but we want the one used here."
Only a long vowel, small っ or ん differs (せんせえ for せんせい, きて for きって): "Almost: check the long vowel or double consonant." A second miss counts as wrong.
Meaning answers (typed)
Lower-case, remove text in brackets before splitting glosses (on ; first, then on ,), strip punctuation and leading articles (a, an, the) and a leading "to " on verbs.
Right if it matches any accepted meaning (content, plus your overrides) after the same normalising. When the prompt is a written form shared by several words (一日, 私), the meanings of all of them are accepted.
One typo allowed (Damerau-Levenshtein distance 1) for answers longer than 4 letters; none for shorter ones, so "cat" never passes for "car".
Choice questions draw 3 distractors from the same level and facet: look-alike kanji first (shared component or similar shape list), then same-sound readings, then random, never a second right answer.
## XP, levels, streaks and achievements
All rewards are computed by pure functions in domain/xp.ts, streak.ts and achievements.ts. Each device records only raw counts in its own activity row; every total, cap and bonus is computed from the whole day summed across devices, so studying on two devices never doubles a bonus or splits a goal.
XP rules (from the PRD)
Event
XP
Limit
Finish a lesson
10
none
Perfect lesson (no first-try mistakes)
+5
per lesson
Combo: 5 right in a row inside a lesson
+2
each time
Review answered right (first try)
1
20 a day from reviews
Finish a mini-game (speed tap, look-alike duel)
5
none
Beat your best in speed tap
+5
per game
Pass a level or unit test
50
first pass only
Vocab of the day: Add to my reviews
5
once a day
A day's XP is computed at read time from the merged rows for that date:
Daily goal: 10, 20 (default), 30 or 50 XP, from settings. The goal is met when dayXp(date) reaches it, so 12 XP on a phone and 10 on a laptop meet a 20 XP goal. The celebration screen shows once per device. The level test's +50 counts only on its first completion (its lessons row is new).
Levels: level n needs 100 × n more XP than the level before, so reaching level L takes 50 × L × (L − 1) XP in total: level 2 at 100, level 5 at 1,000, level 10 at 4,500. Math.floor((1 + Math.sqrt(1 + xp / 12.5)) / 2);]]>
Streak
The streak is derived, not stored: count back from today over days where the goal was met or a freeze covers the day. Today does not break the streak until it ends.
Freezes are synced rows keyed by ISO week (freezes), first write wins, so one freeze a week is shared by all devices. When you open the app after missing exactly one day and this week has no freeze yet, one is written for that day and you see "Streak saved".
The study day starts at 4:00 local time on the device (see Device sync for time zones).
Achievements (checked after every session; each stored once with its date)
Id
Earned when
hiragana-basic
All 46 basic hiragana at stage 2 or higher
hiragana-master
All 104 hiragana Mastered
katakana-master
All 104 katakana Mastered
streak-7, streak-30, streak-100
Streak reaches 7, 30, 100 days
kanji-50, kanji-100, kanji-all
That many kanji with both facets at stage 1 or higher
words-100, words-500, words-all
That many words learned
n5-complete, n4-complete
Level test passed
perfect-10
10 perfect lessons
bank-25
25 items in My bank
New achievements are a list in achievements.ts, each a predicate over a summary object, so adding grammar or N3 badges later is one entry each.
Weekly recap: on the first open of each ISO week, a card shows last week's XP, new items and accuracy against the week before, from activity.
## Feature designs
Every feature is a folder under src/features/ that reads content through content/ and writes only through the repositories in data/.
### Path map and lesson player
Path map (/learn): tracks Kana, N5, N4 as tabs; each shows units, skills and lessons in order. A lesson unlocks when the one before it is complete; a skill shows its 0 to 5 strength bars.
Lesson player (/lesson/:id): a state machine (intro → question → feedback → … → summary) held in a Zustand store. Exercises are generated at start by buildLesson(lesson, cards, rng) from the lesson's exerciseMix, so the same code serves kana, kanji, vocab and later grammar.
Exercise types in phase 1: meaning choice, reverse meaning (English to kanji or word), reading choice, reading typing (KanaInput), match pairs (5 pairs), meaning typing (in reviews from stage 3), and for kana: kana to romaji, romaji to kana. Each type is one component implementing { prompt, answer, grade() }, registered in an exerciseRegistry so grammar types plug in later.
Feedback: green banner with a check icon or red banner with a cross icon and the right answer; Continue button; never colour alone.
Furigana: the Ruby component shows readings over any kanji whose meaning card is below stage 1. This rule is one function, shouldShowFurigana(char), which the next-phase toggle will wrap.
Level test: 30 questions sampled across the level's kanji and words; 80% passes, awards 50 XP and the level badge.
### Kana course
Ten hiragana basic skills (one gojuon row each), then dakuten and handakuten (25), then combinations (33), then the same for katakana, each katakana card shown beside its hiragana twin.
Fill the grid: the kana tab's main view is the gojuon chart; each cell is coloured by its card's stage, and Mastered cells turn gold.
Placement check: on first open, 3 random kana per row; a row with all 3 right is marked known and its cards start at stage 2.
Speed tap: 60 seconds, a kana or romaji prompt, 4 tiles; score = right answers; best score stored in settings. Answers here do not change SRS stages.
Look-alike duel: 10 rounds drawn from lookAlikes pairs (さ/ち, ぬ/め, ね/れ/わ, シ/ツ, ソ/ン); wrong answers in a duel do count as a review miss.
Real words: after each row, a short screen shows N5 words now readable using only learned kana (e.g. あお, いえ, かお), computed from the word list.
### Kanji and vocab tracks
A kanji skill = 5 to 8 kanji; lesson 1 introduces them (card: kanji at 96 px, primary meaning, quiz readings, 2 to 3 example words from wordIds), lessons 2 to 4 test them.
A vocab set = 8 to 10 words of one theme, placed after the kanji skill they need where possible; words with untaught kanji show furigana.
Detail pages (/kanji/:char, /word/:id): all meanings and readings, stroke count, your stage per facet, linked words or kanji, your note and edits (stored in overrides).
### Review
/review runs rounds of up to 20 due cards (rules in the SRS section). The header shows how many remain. The question type depends on the facet and stage: choice at stage 1, reading typing from stage 2, and meaning typing from stage 3 up.
### Vocab of the day
Chosen on the first open of each study day and stored in vocabOfDay, so it stays the same all day and across reloads.
Pick: unlearned words (no cards yet) at your current level (the level of the next lesson on your path), using a hash of the date as the random seed, skipping words shown in the last 14 days. Every 7th day, if My bank has unlearned items: a bank item. A stored pick you have not acted on is replaced on screen if it is already in review.
Card: word, reading, meaning, its kanji (linked), and an example sentence if one exists (see open questions). Buttons: Add to my reviews (creates its cards at stage 0 for a 3-question mini lesson, +5 XP) or Got it (creates cards at stage 2).
History: /vocab-of-day lists past words, newest first.
### Dashboard
The home screen (/). Each panel is a component with one query hook over Dexie liveQuery, so it updates as soon as a session ends.
Panel
Data
Query
Today
XP vs goal (ring), streak, reviews due, Start
activity[today], derived streak, count of due cards
Coverage
% learned: hiragana, katakana, N5 kanji, N5 words, N4 kanji, N4 words
cards at stage 1+ per item set, over content counts
Kana and kanji grids
Cell colour per stage
cards by itemId
Activity calendar
365-day XP heatmap
activity
XP trend
XP per day, last 30 days
activity
Accuracy
Right-answer rate for meaning and reading, 7 and 30 days
answers by date and facet
Weakest items
10 cards with the most misses in 30 days, Practice these
answers grouped by cardId
Upcoming reviews
Due count per day, next 7 days
cards by dueAt range
Vocab
N5 and N4 word coverage, words by stage, words learned per week, vocab of the day
cards with itemId starting word:
My bank
Items, learned, due
cards with itemId starting bank:
Exam countdown
Days to exam date, pace check
settings.examDate and coverage rate over 14 days
Bank items never count toward N5 or N4 coverage.
### My bank
Add a kanji: paste one character; the app loads its lookup shard and fills meanings, on and kun readings and stroke count; any of the 13,000+ kanjiapi kanji works.
Add a word: type kanji or kana. Lookup order: the N5/N4 word lists (opens the built-in word instead of duplicating it), then the common-word shards (pick one meaning from the glosses), then manual entry with KanaInput for the reading.
Edit: meaning, reading, note or mnemonic, example sentence, tags. Edits to built-in items go to overrides.
Tags: free text, stored lower-case; a tag can be studied as its own session (/review?tag=anime).
Study: new bank items appear under Learn from my bank, a 3-question mini lesson per item, then join normal reviews.
CSV import: columns type,written,reading,meaning,tags (meanings split by ;, tags by |). A preview lists each row as New, Duplicate (same written form and reading) or Needs reading; nothing is saved until you confirm. Paste mode accepts one word per line and runs each through lookup.
CSV export: the same columns plus stage_meaning,stage_reading,created_at, UTF-8 with BOM so Excel shows Japanese correctly.
Bank screen (/bank): search, filter by type, tag and stage, sort by date added or weakest first.
### Settings
Account and sync (sign in, sign out, last synced, Sync now), daily goal, new items per day, exam date, backup export and import, reset progress (typed confirmation), credits and licenses (EDRDG CC BY-SA 4.0, open-anki-jlpt-decks MIT, WanaKana MIT).
## UI and design system
The UI uses the Lingo design system tokens as CSS variables, mapped into Tailwind's theme, so every component reads colours, type and radius from one file (src/ui/tokens.css).
Token
Value
CSS variable
Primary / success
#58cc02
--color-primary
Secondary
#ce82ff
--color-secondary
Warning
#ffc800
--color-warning
Danger
#ff4b4b
--color-danger
Surface / text
#ffffff / #3c3c3c
--color-surface, --color-text
Fonts
Nunito, JetBrains Mono, plus Noto Sans JP for Japanese
--font-ui, --font-mono, --font-jp
Type scale
12 / 14 / 16 / 20 / 24 / 32 px; kanji prompts 64 to 96 px
--text-*
Spacing
4 / 8 / 12 / 16 / 24 / 32 px
Tailwind spacing
Radius
4 / 8 px, plus 12 and 16 px for cards and buttons
--radius-*
Dark mode next phase = a [data-theme=dark] block that redefines the same variables; no component changes.
Core components (src/ui/): Button (3D bottom border, pressed state), Card, ProgressRing, ProgressBar, Banner (correct or wrong, with icon), KanaInput, ChoiceTile, MatchGrid, KanaGrid, Ruby, StageChip, Heatmap, BarChart, Modal, Toast.
Screens: Dashboard, Path map, Lesson player, Lesson complete, Review, Kana chart, Kanji detail, Word detail, Vocab of the day history, My bank, Bank item form, CSV import preview, Settings, Achievements.
Mobile first: designed at 375 px wide, one column; answer area and Check button sit in the bottom third for thumbs; the bottom nav has Home, Learn, Review, Bank.
Fonts: Noto Sans JP is large, but Google Fonts serves it in small unicode-range slices, so a phone downloads only the slices for characters on screen. Load it with display=swap and fall back to the system Japanese font. Self-hosting a subset (kana plus the 365 kanji) is the alternative if offline study needs it next phase.
Accessibility: WCAG 2.2 AA contrast (check green text on white, which fails at small sizes: use #58cc02 for fills and a darker green for text); icon plus text on every state; full keyboard use (1 to 4 pick a choice, Enter checks); lang="ja" on Japanese text; respects reduced motion.
Performance budgets: first load under 300 KB JavaScript gzipped; lesson start under 300 ms on a mid-range phone; content per level fetched once and cached in memory; Lighthouse performance 90 or more on mobile.
Brand: the app needs its own name, mascot and logo, and never uses Duolingo's name or owl (open question).
## Next-phase readiness
Each next-phase feature has a seam in phase 1, so adding it means new files, not rewrites.
Next-phase feature
Seam built in phase 1
What gets added
Grammar
Lesson.kind: 'grammar', empty grammar JSON, exerciseRegistry, grammar: id prefix, Sentence type reserved
Authored grammar and sentence JSON, new exercise components (particle fill, sentence builder, conjugation)
Reminders
All learner writes go through repositories; activity has daily XP
A push subscription table and scheduled function on the phase 1 Supabase project, service worker push handler, Settings section
Device sync
Repositories, updatedAt on every row, stable string ids, backup format
Built in phase 1 (see Device sync)
Audio
Exercise components take an optional audio prop
Web Speech API wrapper, then recorded audio files
Mistake notebook
answers table already logs given and expected answers
A screen and a Practice mistakes session
Furigana toggle
Single shouldShowFurigana() function
A setting that wraps it
Dark mode
All colours are CSS variables
A dark variable set and a toggle
Offline study
vite-plugin-pwa installed; content is static JSON
Precache content files and fonts; offline banner
Stroke order
Kanji detail page has a slot for it
KanjiVG SVGs (CC BY-SA 3.0) added by the pipeline
Mock tests
Level test runner already samples and scores
Timed sections in the JLPT format
FSRS
Scheduler interface, schedulerState on cards
ts-fsrs implementation, a one-time migration from ladder stages
For sync, every learner row gets updatedAt from day one, and deletions are soft (a deletedAt field) in bank and overrides.
## Testing
Testing weight goes where a bug would teach you something wrong: grading, scheduling and content. Every pull request runs the unit, content and end-to-end suites in GitHub Actions, plus a separate SQL job (`supabase test db` with pgTAP, which needs Docker) for push_rows, generations and row level security, including a test that a second user can neither read nor write your rows.
Layer
Tool
What it covers
Examples
Domain unit
Vitest
Grading, SRS, XP, levels, streak, achievements, session builder, vocab-of-the-day pick
じゅう vs じゅー is a soft answer; kitte → きって; trailing n; "to eat" vs "eat"; wrong at Mastered drops to Familiar; streak with a freeze; level at 99, 100, 4,500 XP
Content
Vitest over public/content/
Pipeline validation rules re-run on the committed output
Word counts equal the pinned files' rows (718 / 668), kanji counts equal the accepted run (149 / 216), no id holds ; or ～, all references resolve, every kanji has a quiz reading
Pipeline snapshots
Vitest
Known kanji and words keep expected fields
曜 is N5 with よう; 分 is N5; 会う links to 会
Data
Vitest + fake-indexeddb
Repositories, migrations, backup export then import gives identical tables; merge() rules, generations and per-day sums with two simulated devices
Import of a bad file changes nothing
Components
React Testing Library
KanaInput, exercise components, Banner states
Typing shi shows し; Enter submits
End to end
Playwright, mobile viewport
Main journeys on a real browser
First run → placement → lesson → XP; review tomorrow (clock mocked); bank add + CSV round trip; backup restore
Time in tests: all domain functions take now as an argument, and e2e tests set the clock with Playwright's clock API, so "come back tomorrow" flows are testable.
Manual check before each milestone: one real study session on Alfandy's phone (iPhone Safari and Android Chrome if both are used), install to home screen, sign in with the email code inside the installed iPhone app, check that phone and laptop show the same progress, and restore a backup with a second device open.
## Build plan, risks and open questions
Phase 1 is eight milestones, about 11 weeks at about 15 hours a week, ordered so you can study kana after M2, on every device after M3, and N5 after M4. Durations are estimates. To finish sooner, time-box rather than cut scope: ship M1 with auto-seeded readings and meanings (hand review continues in the background) and move speed tap and the look-alike duel to M7.
Each milestone ends with its gate met and a real study session on your phone; N4 content only needs M1's pipeline and M4's lesson types, so it can move earlier if you finish N5 fast.
Risks
Risk
Effect
Mitigation
Browser data cleared (Safari evicts storage of sites not opened for 7 days unless installed)
Only changes not yet synced are lost
Install to home screen, request persistent storage, backup nudge every 7 days
Curating 365 kanji quiz readings and about 1,386 word meanings takes longer than planned
M1 slips
Auto-seeded readings are usable as is; hand review can continue during M2 and M3
Furigana alignment fails for some words
Wrong ruby over kanji
Pipeline report lists them; fall back to ruby over the whole word
WanaKana and React input conflicts on some phone keyboards
Typing feels broken
Uncontrolled input, test on iPhone and Android in M2 before building more on it
Theme keyword rules group words badly
Odd vocab sets
themes.csv is hand-editable; General sets are still in a sensible order
Lookup shards bigger than estimated
Slow My bank lookups
Measure in M1; limit words to ichi1 and news1 if needed
Open questions
Example sentences for vocab of the day: the sources have none. Pull Tatoeba sentences (CC BY 2.0) for N5/N4 words now, or show the card without a sentence until grammar arrives?
Which browsers exactly (Safari, Chrome, Firefox)? You study on all devices through the web, so sync is in phase 1; the browser list sets the manual test matrix.
App name and mascot, so the app does not use Duolingo's brand.
Interface language: English only, or Indonesian too? (Strings would go through a small i18n file either way.)
Hosting: Cloudflare Pages or Vercel, and whether the repo lives on your GitHub account.