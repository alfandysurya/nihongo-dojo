# Nihongo Dojo: how to work here

Personal JLPT N5/N4 study app for one person, used mostly on an iPhone. Commands and setup: see `CONTRIBUTING.md`.

## Working style
- Do what was asked. If you notice other work worth doing, list it at the end and leave it alone.
- Small fixes can be merged once checks pass. Ask first for anything that changes how the app looks or behaves. Every merge to
  `main` deploys the live app.
- Run the tests for what you changed while working, and the full suite once at the end. Check more for anything that touches saved
  progress (`src/data`, `src/domain`, `supabase/`).
- For a new screen, show a phone screenshot before building the rest. Small tweaks don't need one.
- Work alone on small jobs. Use smaller-model helpers only for big jobs that split cleanly.
- Releasing: bump `package.json` and `package-lock.json`, and cut a `CHANGELOG.md` section that starts with the key changes.

## Design decisions to keep
These were tried and turned down. Don't bring them back unless asked.
- Auto-advance, tap-to-check, or a rating tap that continues. Answers are pick, Check, Continue.
- Click sounds on taps. Only answer sounds.
- Liquid glass, a phone top bar, emoji rating cards, animated game icons.
- Darker button colours. Keep the bright green, blue and purple.

Also:
- Keep phone screens compact, and show each fact once.
- Romaji goes with Japanese text wherever it appears, except on the Learn path: there it is behind the info button.
- Games and "Practice these" never move the review schedule, except for a rating the learner gives.
