# Changelog

All notable changes to this project are documented here.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Fixed
- Reviews no longer ask words you never learned. A word of the day you only looked at used to go into the next day's reviews; now it
  only does when you tap "Add to my reviews" or "Got it". Words that got in that way and that you never answered right leave your
  reviews, and come back when you finish their lesson.
- Weakest items in Review shows the word instead of a code for about 150 words, such as 赤い. Tapping one opens its page, and it now
  leaves the list once you get it right.
- iPhone: answer sounds went silent once a word had been read aloud (the voice takes over the phone's audio and leaves the sound
  player mute). The next answer sound now starts a fresh sound player. Settings splits Test sound into "Test answer sound" (shows
  what the sound player is doing) and "Test voice".

### Changed
- Writing in reviews checks each stroke as you draw it, like in lessons, and shows how many tries are left. You get 3
  for a kana and 4 for a kanji; Settings, Study changes each from 1 to 5. "Show me" uses one try. The Writing game still offers "Check at the end".
- Lessons need 60% right on the first try to unlock the next one. Below that the lesson turns red and asks you to try again;
  your best score counts. Lessons you finished before this change stay finished.
- Learn path colours: a finished group has a green edge and one in progress a dashed green edge; a lesson with 100% is green, 60 to 99% yellow and below 60% red.
- Learn shows only lessons: the chart and game buttons at the top are gone. The charts and games are in Review.
- Colours in example sentences now mean something: verbs are purple, particles orange and adjectives green, in the Japanese,
  the romaji and the English. Other words stay plain, and what you are studying keeps its blue box. A small key under the
  sentences says which is which.
- The Learn path shows the Japanese each lesson teaches, the same way for kana, kanji and words. Tap it (the small info sign)
  for romaji and English. Every group, also the one you are working on, opens and folds with the same arrow.
- The N5 and N4 paths now follow Minna no Nihongo: N5 is lessons 1 to 25 (book I) and N4 is lessons 26 to 50 (book II), each
  ending with the JLPT words and kanji the book leaves out. Reviews, levels, XP and streaks are unchanged, and lessons whose
  words you already know show as done.

### Added
- A daily review limit, 60 to start with. Change it in Settings under "Reviews per day". When more are due, the most overdue come first
  and the rest wait for another day. New lessons pause until you catch up; you can still open one with "Continue anyway".
- Example sentences do more for you:
  - 267 short sentences of our own for the 241 words of Minna lessons 1 to 5, made of words and grammar from that lesson or
    earlier. They replace the harder Tatoeba ones for those words, and give a sentence to words that had none.
  - Tap a word to see its dictionary form, reading, romaji and meaning, and open its card. Tap a particle to see what it does.
    Endings and particles link to the grammar that explains them, on a page you can read without starting the lesson.
  - The English waits until you tap "Show English". Settings, Study turns that off.
  - Reviews of newer words sometimes show a sentence with the word missing: pick the right one. It counts for the same card.
- Grammar: a new tab on Learn with 195 N5 and N4 patterns in 80 short lessons, in the order of the textbook Minna no Nihongo
  (book I = N5, book II = N4). Each pattern has a card with how to build it and two example sentences, then questions: fill in the
  blank, put the words in order, pick the meaning. Patterns come back in Review like words and kanji. The explanations and
  sentences are our own. Home progress and the exam pace count grammar too.
- N5 final review, in Learn under N5: two practice exams in the format of the real JLPT. Vocabulary (21 questions, 20 minutes) and
  grammar and reading (22 questions, 40 minutes) are ready, with listening to follow. Pick "Real exam" (no romaji) or "With
  romaji". Right and wrong only show at the end, with your score by question type and a round on what you missed.
- 815 words and everyday phrases that Minna no Nihongo teaches and the JLPT lists lack, so all 50 lessons are covered.
- One line joins the whole Learn path, from group to group and from one lesson to the next: it draws itself through finished
  lessons, and dots move on from the current one.
  Lesson names sit beside the circles.
- Word cards ("New word" and "Remember this one") show stroke order for the word's N5/N4 kanji, like kanji cards do.
- Example sentences follow the voice while they play, like karaoke: a line runs under the word being said, in the Japanese and
  the romaji, and the words to come are faded.

### Fixed
- Smoother on older iPhones: saving to your account no longer makes the app wait after each answer, the long list in Bank draws
  only the rows near the screen, and the Review icon no longer keeps the phone drawing between its wiggles.
- Learn: the current lesson pulses and its dots move for a few seconds when you open the page, then rest.
- iPhone: a sentence or word you tap is now said also when another one was still playing.
- Practice these: an item now stays on Weakest items if you miss any of its questions, not only the first.
- Lessons and reviews: each question starts at its top, also when the one before it was scrolled down.
- Example sentences no longer match a katakana word inside a longer one (カーペット for ペット).
- Example sentences now always read the word the way it is taught (金 as きん, not お金 as おかね). A few words lose sentences that
  showed another reading.
- The particle は is written "wa" in the romaji of set words such as 実は and それでは, and typing わ counts as right.
- Writing stroke by stroke: tracing the blue guide now counts as right, also when your earlier strokes were small or off to one
  side.

## [0.4.1] - 2026-12-22

### Changed
- Buttons are back to the brighter green, blue and purple they had before 0.4.0.

## [0.4.0] - 2026-12-22

Key changes: a slimmer answer screen that keeps the right answer in view, shorter Kanji, Learn and Home pages, and Back buttons
on phones. Also new since 0.3.0: skill points with a level shield, gentler progress on mistakes, Writing with its own progress,
kana pages, and iPhone sound fixes.

### Changed
- Answer screen: the result is one or two lines instead of a tall box, and the right answer scrolls into view.
- Reviews show how many questions are left ("9 left"), counting missed ones that come back, instead of "N due". Quitting a review
  now says that your answers so far are saved.
- Kanji page: Readings and Your progress come first. Words you have learned lead the word list, which shows 5 until you tap
  "Show all".
- Learn: every group except the one you are on folds into one row. Tap a row to open it.
- Home: Activity, XP, Accuracy and Upcoming reviews are one Stats card with the main numbers. "Show details" opens the charts.
  Customized layouts are kept.
- Buttons with white text use a darker green, blue and purple, so the text is easier to read.
- Settings: the avatar picker opens from one row, and Import backup is a button.

### Added
- A Back button on the word, Vocab history, How progress works and My bank add/import pages, and on phones also on Settings,
  Achievements, Search and the Kana and Kanji charts.

### Fixed
- Look-alike duel no longer lowers a kana's level or changes its review date on a miss. It is extra practice, like the other games.

### Changed
- iPhone: app sounds now mix with music from other apps instead of pausing it, and follow the ring/silent switch. Settings has an
  "On iPhone silent mode" choice: Stay quiet (default, music keeps playing) or Play anyway (sounds on silent, other music pauses).

### Fixed
- Sounds on iPhone stopped again after the app was in the background (lock screen, switching apps), most of all from the Home
  Screen. The first tap after coming back now starts a fresh sound player and unlocks spoken words again, and a Japanese
  voice that stopped working is swapped for the default one.

### Added
- Mute button (speaker icon) at the top of lessons, reviews and practice: one tap mutes answer sounds and words read aloud,
  another turns them back on. It is the same switch as Settings > Sounds and pronunciation; speaker buttons still play when tapped.
- Settings: a "Test sound" button plays an answer sound and says こんにちは.
- Review has a Kana chart card next to the Kanji chart. Both charts now use a grid icon, so they no longer look like Kanji flashcards.
- Games cards are filled with their game's colour (card, border and icon), in light and dark mode.

### Changed
- Writing is more forgiving: strokes may land further from the model (start, end and middle), be a bit shorter or longer, and wobble
  more in shape. Direction and stroke order stay as strict as before.
- Skill points: each skill of an item (Meaning, Reading, Writing) has a 0-400 points bar, 100 per level. A right review answer adds 100
  (one level, same pace as before), a miss takes 30 (Forgot: 50). The level shield stops a miss at the bottom of the level, so only a
  second miss in a row drops it. Right answers in lessons, practice and games add 10, up to 30 a day per skill, without moving the level.
- The answer dots on kanji, kana and word pages are now a points bar with the latest change (+100, -30 or Shielded). Hover or tap it
  for the last answers with date, where (review, lesson, practice) and the points each one moved.
- "How progress works" guide (Settings > Open the guide) for skill points, XP and streak, and the coming belt rank.

### Changed
- Progress is gentler on mistakes: a miss in a review moves a skill one step down (Mastered becomes Strong, not Familiar) and brings it
  back tomorrow. Rating Forgot right after a miss no longer drops it again. Rating Good or Mastered right after a miss counts it as a slip:
  the level comes back, and it is still checked tomorrow.
- The rating: Forgot moves one step down (was: back to Learning), Hard keeps the level and brings it back tomorrow (was: one step down).
  Changing your mind (Good, then Hard) replaces the rating instead of adding to it. After a question, the rating only changes the skill
  you were just asked (Meaning or Reading), and it starts empty instead of showing last time's choice.

### Added
- Settings > Credits and licenses starts with a "Made by alfandysurya" link with the GitHub logo, opening the GitHub profile.
- "Your progress" on kanji, kana and word pages explains itself: why the overall is what it is (and which skill holds it back), plus a
  "Why these levels?" fold with what each skill tests, how many times you got it right or missed it, when it was last tested, when the next
  review is and what that review moves it to, and how levels move. The kanji page also says what each rating does.
- History dots under each skill on kanji, kana and word pages: your last 6 answers to it, oldest on the left (green right, red
  missed), from the answers the app already keeps for 90 days. Hover or tap a dot for a small popup below it with the date and, for a miss, what you answered.

### Fixed
- Typed reading answers for kanji and words saved to My bank: every saved reading counts (一 accepts いち, いつ, ひと or ひとつ). Before, only all readings joined together counted.
- Wrong-answer feedback shows the main reading with its romaji, then the other right readings, each with its own romaji, instead of running them together.
- Sounds on iPhone: answer sounds and spoken words now play with the ring/silent switch on silent (iOS 17+), start from the
  first real tap (iOS ignores the touch-down we listened for), and come back after the app was in the background.
  Spoken words no longer get dropped when Safari was left paused.
- Writing: the small ° circle (ぱ, ぺ, パ…) is accepted wherever you start it and whichever way round you draw it, as long as it is a small circle in about the right place.
- Writing: short strokes (like the last tick of か) are judged by direction, rough size and roughly where they sit, so a shorter or slightly higher tick is fine. Stroke order and direction stay strict.

### Added
- Writing has its own progress: every kana and kanji now has a Writing card with its own stage and review schedule. Writing questions in
  reviews come from those cards (always "check at the end"); the random swap for Reading and Meaning questions is gone. Lessons create the
  Writing card for each new kana or kanji. Kana and kanji you already learned get a Writing card too (New, 10 a day starting today, in the
  order you learned them) once Writing questions are on. Turning them off hides Writing cards from reviews and due counts, and keeps them.
- "Your progress" on the kanji page shows Meaning, Reading and Writing plus an Overall level; kana pages get the same card (Reading and Writing).
- After a Writing question the rating bar (Forgot to Mastered) rates the Writing card only; the rating on the kanji page and after other questions leaves it alone.
- New kanji in lessons have a "See details" button that opens the full kanji page over the lesson; Back returns to the same card.
- Kana details now open on their own page (`/kana/<kana>`) with a Back button, instead of a popup that ran off the bottom of an iPhone
  screen. Going Back returns to the chart where you left it; the hiragana/katakana twin is a link too.
- The kana chart popup now shows the stroke order (animated, with numbers) and an "Easy to mix up" section: tap a look-alike to jump
  to it, with a one-line tip on how to tell the two apart.

### Changed
- The kanji and kana charts, and the Bank Learned list, colour each item by the average of its Meaning, Reading and Writing stages (kana: Reading
  and Writing), rounded to the nearest level with halves going down, so Mastered needs all of them high. A missing Writing card counts as New. With Writing
  questions off, only Meaning and Reading count. "Learned" counts, the dashboard coverage and the path are unchanged.
- The lesson study cards (kanji, kana, word) now use the same look as the detail pages: centered "日 (day)" title with speaker, stroke-order box with the play button, and content in cards (Story, Readings, Words, In a sentence; kana: look-alikes and tips). The kanji title row stays pinned and carries the rating meter.
- The kanji page has the same look as the kana page: a Back button, the kanji drawn as the big animated stroke-order box, chips for Quiz / Practice writing / Add to My bank, and each section (story, meaning, readings, built from, sound family, structure, sentences, words, progress) as its own centered card. The layer view is a smaller coloured box that only shows the layers; the emoji are gone.
- Popups scroll inside the screen height and keep their buttons visible, even on a small phone.
- Writing is more forgiving about size and position: a character drawn smaller, bigger or off-centre is accepted, and the
  check learns where you are drawing from your first strokes. Stroke order and direction are still strict, and drawing a
  later stroke early now says which stroke it was. Allowed mistakes: 2 for kana, 3 for kanji.

### Added
- Writing in reviews is now "check at the end": draw the whole character with no feedback, press Check, then see your strokes
  in green or red over the right character, with a short list of what was wrong (order, backwards, missing, extra) and a
  "Watch the order" replay. Order is never forgiven. Lessons and practice still check stroke by stroke.
- The Writing game lets you choose "Stroke by stroke" or "Check at the end" (remembered).
- "Practice writing" button on every kanji page and in the kana chart, and "All hiragana" and "All katakana" in the Writing
  game.

## [0.3.0] - 2026-12-20

Key changes: draw kana and kanji in stroke order (#70), every session ends with a clear next step (#71, #72), and
words and kana now leave Weakest items once you know them (#67-#69).

### Added
- Writing questions. Draw a kana or kanji stroke by stroke with your finger or mouse, and each stroke is checked for
  order, direction and shape against KanjiVG (#70). A good stroke snaps into the neat version, a bad one fades out, and after
  two misses the stroke is shown as a hint to trace. "Show me" reveals the next stroke. They appear once per new kana
  or kanji in lessons, now and then in reviews (kana and kanji meaning cards from stage 2), and in weak-item practice.
- Writing game under Games: ten kana or kanji from your learned items, or all N5 or N4 kanji. It never changes your
  reviews.
- Settings: "Writing questions" switches the writing questions in lessons and reviews off (the game still works).
- Stroke data for every hiragana and katakana from KanjiVG (CC BY-SA 3.0, credited in Settings and the README).
- Animated demo GIF at the top of the README.

### Changed
- The 1-4 keycap badges on answer tiles only show on devices with a mouse.
- Every session ends with the real next step: finishing a lesson offers "Review N due" if reviews are due, otherwise
  the next lesson (never the one you just finished). "Back to Learn" is now a quiet link instead of a second button.
  Finished reviews offer the next lesson too, and the Review tab and Home no longer show a disabled "All caught up" or
  "Nothing due" button; they show a short note and the next lesson instead (#71). Choice questions keep the
  pick-then-Check flow (#72).

### Fixed
- Words and kana in "Weakest items" can be rated again, so they leave the list. Since 0.2.2 only kanji showed the
  rating in weak-item practice, so practising a word or kana never cleared it. Its study card now has the rating under
  it, and every answered question in that practice shows the rating bar.
- The rating bar after each answer in "Practice these" now really shows (the practice screen never passed it on).
- Finishing "Practice these" takes every item you answered right on the first try off "Weakest items", without
  having to rate it. A miss keeps it on the list.
- The rating bar after an answer sits in the footer above the result instead of floating over the question, where it
  covered the answer box (a doubled box on phones).

## [0.2.2] - 2026-12-16

### Changed
- Sentence colours are consistent: the whole study word gets one blue box in all three lines (自動車 / jidousha /
  car), not only the kanji, and every coloured word is coloured in the Japanese, romaji and English. Pairs now come
  from hand-checked lists in `curated/sentence-align/` (made with a language model, each word checked against the
  sentence), which also catch verb forms and phrases (止まった / tomatta / came to a standstill, 楽しみに待っている /
  looking forward). About 5,700 pairs, up from 2,900.

## [0.2.1] - 2026-12-16

### Added
- (#60) Example sentences colour-match words across the Japanese, romaji and English lines (駅 / eki / station share
  a colour); the kanji you're studying keeps its blue box. Built by `npm run sentence-align` (kuromoji + dictionary
  glosses); about 2,900 word pairs in 1,700 sentences, words without a clear English match stay uncoloured.

### Changed
- Settings shows the real app version (from package.json); it was stuck at 0.1.0 because it was never bumped.

## [0.2.0] - 2026-12-16

### Added
- (#58) Study card rating moved into the kanji header: a small meter icon next to the speaker shows your level and
  opens the Forgot to Mastered picker right under the kanji. The kanji header shrinks as you scroll so more content
  fits (kanji 72px to 40px).
- (#58) Rate kanji in reviews: after each kanji review answer, the Forgot · Hard · Okay · Good · Mastered bar floats
  above Continue and changes when the kanji comes back. Forgot = back in today's reviews (stage 1), Hard = tomorrow
  (one stage down), Okay = as the app decided, Good = 1.5× the usual wait, Mastered = top stage, 30 days. Rating in
  Practice these or on a kanji page now reschedules it the same way.
- (#58) Kanji example sentences highlight the word in the romaji line and in the English translation too
  (明日 -> Ashita -> tomorrow), not only the kanji.

### Changed
- (#58) Mastery colours read as one scale from cold to ripe: grey New, orange Learning, yellow Familiar, light green
  Strong, deep green ★ Mastered (was gold, too close to Familiar's yellow). Same on the kana chart, kanji chart and
  progress chips; text on each colour stays readable in light and dark mode.

### Added
- (#57) Scroll-to-top button: a small frosted round arrow appears above the tab bar once you scroll down a long
  page (Learn path, kanji page, charts, lists); tap it to jump back to the top.

### Fixed
- (#57) Check for update on iPhone Safari: it no longer waits forever on the update check, and if the new version
  hasn't taken over after 10 seconds it clears the app's cached files and reloads fresh. New "Force reload" link in
  App version does that straight away. Progress is not touched.

### Changed
- (#56) Self rating redesigned: one slim Forgot · Hard · Okay · Good · Mastered meter (no emojis), floating with a
  frosted blur just above Continue on study cards. The sticky kanji header sits flush at the top (no gap above it).
- (#56) Learn opens at your next lesson (scrolled to the ★ Start node) instead of the top of the path.

### Fixed
- (#56) After a question about a word with the kanji (大きい), the voice reads that word (おおきい), not the kanji (たい).

### Fixed
- (#55) Check for update no longer gets stuck on "Updating…" on iPhone: the app reloads itself once the new
  version takes over, and after 20 seconds at most.

### Added
- (#54) Heisig-style kanji cards for all 365 N5/N4 kanji: Heisig keyword as the title, an original memory story
  built from the kanji's parts (with your own story on top if you write one), a plain-English explanation of how
  it is used, a layer-by-layer structure view and stroke-order animation (KanjiVG), and up to 4 example sentences
  with the kanji highlighted and a speaker button. New-kanji lesson cards show the keyword, story and a sentence.
- (#54) "How well do you know it?" with 5 buttons (Forgot, Hard, Okay, Good, Mastered) replaces "I got it" in weak
  item practice and sits on every kanji page. Okay or better takes the item off Weakest items; SRS is unchanged.
- (#54) Kanji chart (/kanji-chart): every kanji as a tile coloured by mastery like the kana chart, grouped by
  JLPT level or by element (the shared part, e.g. 口 mouth, 氵 water). Linked from Learn, Review and the desktop menu.
- (#54) Search (/search): find kanji, words and kana by romaji, English, kana or kanji (yasumi finds 休 and 休み).
  Search button in the Home header and the desktop menu.
- (#52) Listening questions. Hear a word (it plays once on its own; tap to replay, or play it slowly) and either
  pick the written word (romaji shown under each choice) or type what you hear in romaji. About 1 in 6 eligible
  questions in lessons, reviews and Practice these become listening questions, for words you have already met and for
  kana choices. They count in your accuracy and use the same "So close" and retype-after-a-miss help as typed
  questions. Skipped automatically on devices without a Japanese voice.
- (#52) Furigana switch in Settings: Always (as before), Hide in quizzes, or Never. "Hide in quizzes" removes the
  small kana over kanji while you are being tested (lesson, review and practice questions) but keeps it on study
  cards, word and kanji pages, the word of the day and example sentences. Romaji is never hidden. Saved per device.
- Settings has an App version card with a "Check for update" button: it asks for the newest deployed version and
  reloads into it right away, or says you're already on the newest one.

### Changed
- (#50) Answer notes show each fact once: nothing the banner already shows, no note for kana (and none at all when
  it would add nothing), and a reading question's note uses that answer's reading (会 · あう), not the usual one.

### Added
- (#49) After a multiple-choice answer, right or wrong, the result shows the word you're learning with its hiragana,
  romaji and meaning (e.g. 教会 · きょうかい (kyōkai) · church). Building-block questions list each part's meaning.

### Added
- (#48) Kanji card quiz: everything on a kanji card becomes questions. The card shows first, then its meaning and
  reading typed, its Japanese (kun) and Chinese (on) readings, its building blocks, its sound part, a word that uses
  it, what one of its words means, and that word's reading typed. Start it from "Quiz me on this card" on any kanji
  page, or pick "Whole card" in the typing challenge for a whole range of kanji.

### Changed
- (#48) "So close!" no longer needs a Try again tap: the hint shows, the answer stays in the box, fix it and press Enter.
- (#48) The button at the end of sessions and games goes back to Learn instead of Home.

### Added
- (#47) Timed typing challenge: pick Off, 20, 10 or 5 seconds per question. A countdown and a shrinking bar show the
  time left; running out counts as a miss (then you type the answer once). The summary shows how long you took.

### Changed
- (#46) Typing challenge and romaji typing:
  - Pick what to practise, like flashcards: everything learned, my kanji, my words, tricky ones, or all N5/N4
    kanji or words, and whether to type the reading, the meaning or both.
  - Miss a typed answer (typing challenge and Practice these) and you type the correct one once before moving on.
    Skip is there if you need it.
  - Every session summary, plus the flashcard, look-alike duel and speed tap end screens, has a Back to Home button.
  - On computers the answer box sits right under the question instead of at the bottom of the screen.
  - Romaji to kana: a final "n" turns into ん straight away ("jin" shows じん), and still joins a vowel you type next
    (じな). "nn" before a vowel works like a phone keyboard (konnichiha, onna). The romaji you typed shows under the box.

### Fixed
- (#46) The voice after an answer now says the reading on screen (what you typed, or the correct answer shown).
  It used to say a kanji's first dictionary reading, which could differ from the one asked, and could keep talking
  into the next question.

### Changed
- (#45) Folding the computer menu to the top, or opening it back out to the side, now animates like the iPad
  sidebar: the card reshapes into the bar while each tab, the logo and the buttons glide to their new places and the
  page slides over. Skipped with Reduce Motion on, or in browsers without View Transitions.

### Changed
- (#44) Desktop menu and layout:
  - Computer: the menu now floats as a frosted card on the left. A button next to the logo folds it into a floating bar along the top, and a button at the end of that bar puts it back on the side. The choice is saved on the device.
  - Learn: the KANA / N5 / N4 tabs float on frosted glass as you scroll, right below the top bar when the menu is folded up.
  - Home is one column at the same width as Review, and on computers it no longer repeats the "Nihongo Dojo" logo (the menu already shows it). The ✏️ customize button sits beside the greeting.
  - Settings on computers: cards flow down two columns, so there is no empty gap under Account and sync.

## [0.1.0] - 2026-12-10

First tagged release. Live at https://alfandysurya.github.io/nihongo-dojo/ (deploys on every merge to `main`).

### Added
- MIT license, contribution guide, Code of Conduct, issue and pull request templates, security policy.
- This changelog and semantic versioning, starting at 0.1.0.

### Earlier changes
Before versioning, changes were logged by the date their pull request merged:

### 2026-12-10

#### Fixed (#42)
- **Typing after "So close!"**: answering wrong after a close answer could leave the iPhone screen shifted and
  untappable. The answer box now lets go of the keyboard before feedback shows, and the page pans back when the
  keyboard closes.

#### Changed (#41)
- **Memory label** on Learn path groups: the five pills now read "Memory 2/5"; tap them for what they mean.
- **Weakest items and Practice these moved to the Review tab** (off Home).
- **README** rewritten with the logo, a feature list and screenshots (`docs/screenshots/`).

#### Added (#40)
- **Home header**: the Nihongo Dojo logo and name, plus a greeting that follows the clock: おはよう (Ohayō) in the
  morning, こんにちは (Konnichiwa) in the day and こんばんは (Konbanwa) in the evening, with your name.
- **Your name** in Settings (saved on this device).
- **Customize Home** (✏️): move sections up or down, remove them, and add them back from the same menu. Reset
  restores the default. Saved on this device.

#### Fixed (#40)
- ✕, Back and Done in Look-alike duel and Speed tap go back to where you opened the game (e.g. Home).

#### Changed (#39)
- **Games section** on Home and the Review tab: Kanji flashcards (字), Typing challenge (打), Look-alike duel (シツ)
  and Speed tap (あ⚡) grouped as icon tiles, replacing the loose buttons.
- **✕ on games goes back** to where you opened them (e.g. Home) instead of looping in the flashcard deck picker.
- **Tab bar shadow** is softer and shorter, so no grey band shows under the bar.

#### Fixed (#38)
- **Study screens opened from a scrolled Home** (e.g. Practice these) no longer sit shifted down with a gap under
  Continue on iPhone: every new screen starts at the top, and the page behind a study screen can't scroll.

#### Fixed (#37)
- **"I got it" is always visible**: it moved next to the card's title, so tall kanji cards no longer push it off
  the screen.

#### Added (#36)
- **Kanji flashcards** (Review tab and Home): pick a deck (my kanji, tricky kanji, all N5, all N4) and whether the
  front shows the kanji or its meaning. Tap to flip; the back has the meaning, Japanese/Chinese readings with romaji,
  words that use it, its building blocks and audio. Swipe right or tap "Know it" to put a card away, swipe left or
  "Again" to see it later in the deck. At the end you can redo just the ones you missed. Never changes your reviews.

#### Changed (#35)
- **Practice these, upgraded**:
  - Starts with each item's study card again (meaning, readings, words) so you can refresh it first.
  - "I got it" on that card takes the item off your weak list; it only comes back if you miss it again (saved on
    this device).
  - The Weakest items card now only appears while something is giving you trouble.
  - Harder kanji questions: which word uses the kanji, its Chinese reading (on), and what one of its words means.
- **Summary screen**: the accuracy box is centred when it's the only one.

#### Fixed (#34)
- **Word of the day only shows new words**: it never picks a word that's already in your reviews (the "most-missed
  word" day is gone) or one shown in the last 14 days. If today's word was already chosen and has since gone into
  review, a fresh word replaces it; the word you add or mark as known is the one saved for the day.

#### Changed (#33)
- **Liquid glass removed**: the phone tab bar always uses the frosted look; the Settings switch is gone.
- **Tab highlight fits the bar**: taller, with corners that follow the bar's rounded shape (a pill when the bar
  shrinks on scroll).
- **Review cue instead of a number**: on phones the Review icon wiggles with a small red dot while reviews are
  waiting. Opening Review clears it until new reviews arrive or the next day starts. The desktop sidebar keeps
  the number.

#### Changed (#32)
- **Liquid glass bar is off by default**: the tab bar uses the plain frosted look unless you turn liquid glass on
  in Settings > Appearance.

#### Changed (#31)
- **Review tab keeps the tab bar**: Review is now a page inside the app showing what's due today (by kana, kanji,
  words and bank), how many open at midnight, and a Start button; the session itself still runs full screen.
- **Reviews open at midnight**: everything scheduled for today counts as due from 00:00. Cards saved before the
  switch from 4 AM no longer wait until 4 AM.
- **Tab bar highlight**: the blue tab now always matches the glass highlight (also when Me is open or while sliding),
  and the highlight follows the bar exactly when it shrinks on scroll.
- **Word of the day never repeats within 14 days**: the "most missed word" rule could bring back a word shown the
  day before.

#### Changed (#30)
- **GitHub-style activity graph**: each day's square is shaded by how many items you answered that day, from light
  green (a few) to dark green (your busiest days), with month labels, a Less/More legend, a yearly total and
  tap-a-day details. Matches GitHub's greens in light and dark mode.

#### Changed (#29)
- **Day resets at midnight** (was 4 AM): daily goal, streak days and "today" now roll over at 00:00. The home
  screen also refreshes "today" when the day changes while the app stays open.
- **Liquid glass tab bar** (phone): clear Apple-style glass with a bright rim and a glass lens under the current
  tab. Turn it off in Settings > Appearance (falls back to the frosted bar).
- **Slide between tabs**: press the bar and slide your finger; the lens follows and lifting opens that tab.

#### Changed (#28)
- **Avatar in the tab bar** (phone): the floating 🔥 button is gone. The last tab is your avatar with your streak;
  tap it for streak, XP, sync, theme, awards and settings.
- **Choose an avatar**: 18 emoji or your own photo (cropped to a circle). Tap the avatar in that panel, or use
  Settings > Appearance. Saved on this device.
- **Tab bar shrinks while you scroll down** (like Safari): labels hide and the bar narrows; it grows back when you
  scroll up or reach the top.

### 2026-12-09

#### Changed (#27)
- **Floating menus on phones**: the bottom tab bar floats as a rounded frosted-glass bar (Gaussian blur of the page
  behind it). The top bar is gone: streak, level/XP, sync, theme, awards and settings now open from a floating
  🔥 button at the bottom right, just above the tab bar. Desktop sidebar unchanged.

#### Removed (#26)
- **Tap sound** on every click (added in #23): too distracting. Right/wrong, match, combo and finish sounds stay.

#### Changed (#25)
- **Tappable word lists**: "Words with X" on kanji pages and "Kanji in this word" on word pages are now cards
  with a border, press effect and › arrow, so they look clickable.
- **Kanji page readings** use the same plain labels as lessons (Japanese kun / Chinese on, blue = used in your words).

#### Changed (#24)
- **Harder "Practice these"**: each weak item is now asked 3 ways in rounds: pick the word from its meaning,
  type its reading, type its meaning, with a matching round in between. Misses come back at the end.

#### Changed (#23)
- **Compact new-kanji card**: the kanji, meaning and speaker sit in a header that stays pinned with a blur while
  you scroll. Only the readings your words use show by default ("+N more" for the rest), the explanation hides
  behind "Why 2 kinds?", and the word list is tighter. Words like 一日 (いちにち) now show 日 = にち instead of
  "special reading".
- **Tap sound** on every button, link and choice (follows the sound switch in Settings).

#### Fixed
- **"Practice these" on Weakest items** (#22) opened the normal review, which said "All caught up" when nothing was
  due. It now practises exactly those items, due or not, without changing their review schedule.

#### Changed
- **Animations** (#22): questions slide in, the right-answer banner pops, the wrong-answer banner slides up, the
  end-of-session screen bounces in with confetti and counts up XP and accuracy, dashboard cards fade in one by one.
  All motion turns off with the phone's Reduce Motion setting.
- **Romaji on word pages and example sentences** (#21): the word page shows romaji under the reading, and every
  example sentence has a romaji line ("Watashi wa suupaa de yoku kanojo to au."). Sentence romaji is built with the
  kuromoji tokenizer so words are spaced and particles read as spoken (は = wa, を = o), using the sentence's furigana.
- **My bank shows what you've learned** (#20): a new "Learned" tab lists every kanji, word and kana you've
  studied in lessons, with its stage, searchable by kanji, kana, romaji or meaning. Searching also shows matching
  course items you haven't learned yet. Your own items are under "Added by me".
- **Clearer new-kanji card** (#19): readings are labelled in plain English ("Japanese reading (kun): on its own
  or with hiragana", "Chinese reading (on): in words of 2+ kanji"), the `-` and `.` dictionary marks are gone,
  readings used in your words are blue, and each word says which reading the kanji takes there
  ("日 reads にち here") or flags a special reading (明後日 あさって).

#### Added
- **Example sentences** for N5/N4 words (#18): one sentence on the word of the day and up to two on each
  word page, with furigana, English and a speaker button. 935 of 1,386 words have one. From Tatoeba via Kanjium.
- **Kanji building blocks and sound families** (#17): each kanji page shows its parts with meanings (meaning
  part in green, sound part in blue) and other kanji that share the sound part (晴 清 精 静 → セイ).
  New-kanji cards in lessons show the parts too. Data: Kanjium + KRADFILE.
- **Hear every word** (#16): Japanese pronunciation with the device's voice. New items are read aloud, the
  reading is spoken after each answer, and speaker buttons sit on the word of the day and on word and kanji pages.
- **Sound effects** (#14): ding for right, soft bonk for wrong, pop for matched pairs, sparkle for 5 in a row,
  fanfare at the end of a lesson. Switch: Settings > Appearance and sound.
- **Dark mode** (#10): Auto / Light / Dark in Settings, plus a moon/sun button in the header.
- **Romaji** under the word of the day (#10) and on kanji readings (#9). Meanings on the kanji path, and a
  typing challenge (#9).
- **Build id** at the bottom of Settings, to check which version a device runs (#11).

#### Changed
- **Review covers everything from the day before** (#15): "Got it" on the word of the day now brings the word
  back in tomorrow's review (it used to wait 3 days), and a word of the day you saw without tapping anything
  goes into the next day's review.
- The Settings icon is a real gear, so it no longer looks like a theme switch (#10).
- Buttons show a pointer and hover feedback (#8).

#### Fixed
- iPhone: the question stays visible above the keyboard while typing (#12).
- iPhone: Settings no longer runs off the right edge (date input #10, file picker #11).
- Phones load new versions right after a deploy instead of a cached old copy (#11).

#### Setup and private access
- Sign-in wall with an email allowlist (#5), connected to Supabase for sync between devices (#6).
  Google sign-in is behind `VITE_GOOGLE_AUTH` (#7).

#### On hold
- **Study reminders** (#13, open, not merged): push notifications for the word of the day and due reviews.
  Needs a Supabase migration, three GitHub secrets and Add to Home Screen on iPhone (see `supabase/README.md`).

### 2026-12-08

- **Phase 1** (#1): hiragana, katakana, N5/N4 kanji and vocabulary lessons, spaced-repetition reviews
  (1, 3, 7, 30 days), dashboard, XP, streaks, achievements, word of the day, My bank with CSV import/export.
- Speed Tap no longer offers two right answers (#2).
- Desktop and tablet layout (#3).
- Hosted on GitHub Pages (#4, 2026-12-09).

[Unreleased]: https://github.com/alfandysurya/nihongo-dojo/compare/v0.3.0...HEAD
[0.3.0]: https://github.com/alfandysurya/nihongo-dojo/compare/v0.2.2...v0.3.0
[0.2.2]: https://github.com/alfandysurya/nihongo-dojo/compare/v0.2.1...v0.2.2
[0.2.1]: https://github.com/alfandysurya/nihongo-dojo/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/alfandysurya/nihongo-dojo/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/alfandysurya/nihongo-dojo/releases/tag/v0.1.0
