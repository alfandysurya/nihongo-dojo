# Kanji parts sources

Used by `npm run kanji-parts` (scripts/content/kanji-parts.ts) to build `public/content/kanji-parts.json`.

| File | From | License |
|---|---|---|
| kanjidict.txt, radicals.txt, radicals_variants.txt, phonetics.txt | [Kanjium](https://github.com/mifunetoshiro/kanjium) `data/source_files` (master, fetched 2026-12-09) | CC BY-SA 4.0. Built largely on EDRDG KANJIDIC/KRADFILE |
| kradfile-u | KRADFILE-u (Unicode merge of KRADFILE/KRADFILE2), copy from github.com/itayperl/kantan `backend/kradfile-u` | EDRDG licence (CC BY-SA 4.0); © Michael Raine, James Breen, EDRDG; JIS X 0212/0213 parts © James Rose / KanjiCafe.com |

SHA-256
```
402129aa8a78b630ccc2c50da2e39f5cbf217efc8c7d6dfc3a1d952c8dfdbe6d  kradfile-u
78afcdee20b3291268ef1a85595b2e33c415547beb98b02413097ac759886419  kanjidict.txt
f1b4cb8d63d5eda1ff3cf45a3f9ee2f2f4069c1d8cd9fed29ebd699bc6057250  radicals.txt
6cd63cad7111150768dff9ccccbb2315a091ce79270f681d28f9042928e03740  radicals_variants.txt
a98e4ccec7bc379de9e035f0463ab481f05669850f9c39ff79a0f3b0fb8a18df  phonetics.txt
```

`sentences.txt` (Kanjium `data/source_files/sentences.txt`, from Tatoeba.org, CC BY 2.0 FR) is used by
`npm run sentences` to build `public/content/sentences.json`.
SHA-256 `e2bd6f363ce558382588b60bc013a421482a0a24375ab89a47f2caac7268fc9a`.

## KanjiVG

`sources/kanjivg/*.svg` are [KanjiVG](https://kanjivg.tagaini.net) files (github.com/KanjiVG/kanjivg `kanji/`, master,
fetched 2026-12-16) for every app kanji. © Ulrich Apel, CC BY-SA 3.0. `npm run kanji-study` turns them into stroke
paths and part trees in `public/content/kanji-study.json`. Heisig keywords come from `sources/kanji_jlpt_only.json`
(`heisig_en`); they are James W. Heisig's keywords from *Remembering the Kanji*, kept for personal study. The stories
in `curated/kanji-stories/` are original, written for this app.
