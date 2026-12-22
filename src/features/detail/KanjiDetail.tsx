import { SpeakButton } from '../../ui/SpeakButton';
import { spokenReading } from '../../ui/speak';
import { Link, useParams } from 'react-router-dom';
import { romaji } from '../../domain/romaji';
import { useContent } from '../../content/load';
import { useCardMap, useItemResolver } from '../../data/queries';
import { saveBankItem } from '../../data/repo';
import { Button } from '../../ui/Button';
import { BackButton } from '../../ui/BackButton';
import { StrokeOrder } from '../../ui/StrokeOrder';
import { FacetProgress } from '../../ui/FacetProgress';
import { kanjiMastery } from '../../domain/mastery';
import { writingPref } from '../../app/writingPref';
import { ItemEditor } from './ItemEditor';
import { KanjiPartsSection } from '../../ui/KanjiParts';
import { useOverride } from './useOverride';
import { useState } from 'react';
import { KanjiStructure } from '../../ui/KanjiStructure';
import { KanjiSentences } from '../../ui/KanjiSentences';
import { RatingButtons } from '../../ui/RatingButtons';
import { StoryText, useKanjiStudy } from '../../ui/KanjiStory';
import { setOwnStory, useOwnStories } from '../../app/kanjiStory';
import { StayHere, StayLink } from '../../ui/StayLink';

const block = 'min-w-0 space-y-2 rounded-2xl border-2 border-border bg-surface p-3';
const h2 = 'text-center text-sm font-extrabold';
const chip = 'flex min-h-11 items-center rounded-xl border-2 border-b-4 border-border px-4 py-2 text-sm font-extrabold text-text hover:bg-surface-2 active:translate-y-[2px] active:border-b-2 focus-visible:outline-3 focus-visible:outline-blue';
const link = 'min-h-11 px-2 text-sm font-extrabold';

/** Our story, or your own (Edit / Reset). */
function StoryCard({ char, story }: { char: string; story?: string }) {
  const own = useOwnStories()[char];
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  return (
    <section className={block} aria-label="Story">
      <h2 className={h2}>Story</h2>
      {editing ? (
        <div className="space-y-2">
          <label className="sr-only" htmlFor="own-story">Your own story</label>
          <textarea id="own-story" value={text} onChange={(e) => setText(e.target.value)} rows={4} maxLength={600} autoFocus
            placeholder="Write a little story that links the parts and the keyword…"
            className="w-full rounded-xl border-2 border-border bg-surface-2 p-3 text-base focus:border-blue focus:outline-none" />
          <div className="flex justify-center gap-2">
            <Button onClick={() => { setOwnStory(char, text); setEditing(false); }}>Save</Button>
            <Button variant="outline" onClick={() => setEditing(false)}>Cancel</Button>
          </div>
        </div>
      ) : (
        <>
          {own ? (
            <div className="rounded-xl border-2 border-primary bg-success-bg p-3 text-center">
              <p className="mb-1 text-xs font-extrabold uppercase tracking-wide text-primary-text">Your story</p>
              <p className="whitespace-pre-wrap text-base font-semibold">{own}</p>
            </div>
          ) : null}
          {story ? (
            <div className={`rounded-xl bg-surface-2 p-3 text-center ${own ? 'mt-2' : ''}`}>
              {own ? <p className="mb-1 text-xs font-extrabold uppercase tracking-wide text-muted">Our story</p> : null}
              <StoryText text={story} className="text-base font-semibold leading-relaxed" />
            </div>
          ) : !own ? <p className="text-center text-sm text-muted">No story yet. Write your own below.</p> : null}
          <div className="flex justify-center gap-2">
            <button type="button" className={`${link} text-blue`} onClick={() => { setText(own ?? ''); setEditing(true); }}>{own ? 'Edit your story' : 'Write your own story'}</button>
            {own ? <button type="button" className={`${link} text-muted`} onClick={() => setOwnStory(char, '')}>Reset</button> : null}
          </div>
        </>
      )}
    </section>
  );
}

const cleanR = (r: string) => r.replace(/^-|-$/g, '').replace(/\./g, '');
const toHira = (s: string) => s.replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

/** Readings, the ones used in the course's words first and in blue (same style as the lesson card). */
function Readings({ list, quiz }: { list: string[]; quiz: string[] }) {
  const used = (r: string) => quiz.includes(toHira(cleanR(r)));
  const sorted = [...new Set(list.map(cleanR))].sort((a, b) => Number(used(b)) - Number(used(a)));
  return (
    <span className="flex flex-wrap justify-center gap-x-3 sm:justify-start">
      {sorted.map((r) => (
        <span key={r} className={used(r) ? 'font-extrabold text-blue-dark' : 'text-muted'}>
          {r} <span lang="en" className="text-sm">{romaji(r)}</span>
        </span>
      ))}
    </span>
  );
}

/** The kanji page. With `char` + `onClose` it is shown as a panel over a lesson: Back closes it, and links that would
 *  leave the lesson (quiz, writing, other pages) are left out or shown as plain text. */
export default function KanjiDetail(props: { char?: string; onClose?: () => void } = {}) {
  const params = useParams();
  const char = props.char ?? params.char ?? '';
  const inLesson = !!props.onClose;
  const content = useContent();
  const cardMap = useCardMap();
  const writing = writingPref.use();
  const resolve = useItemResolver();
  const id = `kanji:${char}`;
  const override = useOverride(id);
  const [added, setAdded] = useState(false);
  const study = useKanjiStudy(char);
  const [allWords, setAllWords] = useState(false);
  const [wordsChar, setWordsChar] = useState(char);
  if (wordsChar !== char) {
    setWordsChar(char);
    setAllWords(false);
  }

  const back = <BackButton fallback="/learn" onClick={props.onClose} />;
  if (!content) return <div className="mx-auto max-w-xl space-y-4 p-4">{back}<p className="font-bold text-muted">Loading…</p></div>;
  const base = content.kanjiByChar.get(char);
  if (!base) return <div className="mx-auto max-w-xl space-y-4 p-4">{back}<p className="font-bold text-muted">Kanji not found.</p></div>;
  const resolved = resolve?.(id);
  const k = resolved?.kind === 'kanji' ? resolved.data : base;
  const words = base.wordIds.map((w) => content.wordById.get(w)).filter((w) => !!w);
  const learned = (w: { id: string }) => (cardMap?.get(`${w.id}#meaning`)?.stage ?? 0) >= 1;
  const sortedWords = [...words].sort((a, b) => Number(learned(b)) - Number(learned(a)));
  const kw = study?.kw ?? k.primaryMeaning;
  const others = k.meanings.filter((m) => m.toLowerCase() !== kw.toLowerCase());

  const addToBank = async () => {
    await saveBankItem({ type: 'kanji', written: k.char, reading: [...k.on, ...k.kun].join('・'), meanings: k.meanings, note: '', example: '', tags: [], source: 'lookup', datasetRef: id });
    setAdded(true);
  };

  return (
    <StayHere.Provider value={inLesson}>
    <div className="mx-auto max-w-xl space-y-4 p-4 md:max-w-3xl lg:py-8">
      {back}
      <div className="space-y-3 text-center">
        <div className="flex items-center justify-center gap-2">
          <h1 className="text-2xl font-extrabold"><span lang="ja">{k.char}</span> ({kw})</h1>
          <SpeakButton text={spokenReading({ kind: 'kanji', id: `kanji:${k.char}`, data: k })} size="sm" />
        </div>
        {study ? (
          <StrokeOrder strokes={study.strokes} label={k.char} sizeClass="w-52" />
        ) : (
          <div lang="ja" className="text-[120px] leading-none text-text">{k.char}</div>
        )}
        <p className="text-sm font-bold text-muted">{k.strokes} strokes</p>
        <p className="text-xs font-bold text-muted">{k.level.toUpperCase()}{k.freq ? ` · frequency rank ${k.freq}` : ''}</p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          {inLesson ? null : <Link to={`/practice?kanji=${encodeURIComponent(k.char)}`} className="flex min-h-11 items-center rounded-xl border-2 border-b-4 border-blue-edge bg-blue-fill px-4 py-2 text-sm font-extrabold text-white active:translate-y-[2px] active:border-b-2 focus-visible:outline-3 focus-visible:outline-blue">Quiz me on this card</Link>}
          {inLesson ? null : <Link to={`/writing?c=${encodeURIComponent(k.char)}`} className={chip}>Practice writing</Link>}
          <button type="button" disabled={added} onClick={addToBank} className={`${chip} disabled:opacity-60`}>{added ? 'Added to My bank' : 'Add to My bank'}</button>
        </div>
      </div>

      <section className={block} aria-label="Readings">
        <h2 className={h2}>Readings</h2>
        <dl className="space-y-2 text-lg" lang="ja">
          <div className="flex flex-col items-center gap-0.5 sm:flex-row sm:items-baseline sm:gap-2"><dt lang="en" className="text-sm font-extrabold sm:w-28 sm:shrink-0">Japanese <span className="text-xs font-semibold text-muted">kun</span></dt><dd>{k.kun.length ? <Readings list={k.kun} quiz={k.quizReadings} /> : '–'}</dd></div>
          <div className="flex flex-col items-center gap-0.5 sm:flex-row sm:items-baseline sm:gap-2"><dt lang="en" className="text-sm font-extrabold sm:w-28 sm:shrink-0">Chinese <span className="text-xs font-semibold text-muted">on</span></dt><dd>{k.on.length ? <Readings list={k.on} quiz={k.quizReadings} /> : '–'}</dd></div>
        </dl>
        <p className="text-center text-xs text-muted"><span className="font-extrabold text-blue-dark">Blue</span> = used in your words. Japanese readings are for the kanji alone or with hiragana; Chinese readings are for words of 2+ kanji.</p>
      </section>

      <section className={block} aria-label="Your progress">
        <h2 className={h2}>Your progress</h2>
        <FacetProgress
          itemId={id}
          facets={[
            { label: 'Meaning', cardId: `${id}#meaning`, card: cardMap?.get(`${id}#meaning`), tests: 'see the kanji, give its English keyword', notStarted: 'Not started yet. It starts when you learn this kanji in a lesson.' },
            { label: 'Reading', cardId: `${id}#reading`, card: cardMap?.get(`${id}#reading`), tests: 'see the kanji, type its reading in kana', notStarted: 'Not started yet. It starts when you learn this kanji in a lesson.' },
            { label: 'Writing', cardId: `${id}#write`, card: cardMap?.get(`${id}#write`), tests: 'draw it from memory, stroke by stroke', off: !writing, notStarted: 'Not started yet. Writing joins your reviews a few kanji a day, after you learn the kanji.' },
          ]}
          overall={kanjiMastery((cid) => cardMap?.get(cid), id, writing && !!study?.strokes?.length)}
        />
        <h3 className="pt-1 text-center text-xs font-extrabold text-muted">How well do you know it?</h3>
        <RatingButtons itemId={id} />
        <p className="text-center text-[11px] text-muted">Your own check, for Meaning and Reading. It sets when they come back: Forgot = today (−50 skill points), Hard = tomorrow, Okay = as planned, Good = later, Mastered = in a month (and marks them Mastered).</p>
      </section>

      <StoryCard char={k.char} story={study?.story} />

      {study?.def || others.length ? (
        <section className={`${block} text-center`} aria-label="Meaning">
          <h2 className={h2}>Meaning</h2>
          {study?.def ? <p className="text-base">{study.def}</p> : null}
          {others.length ? <p className="text-sm font-semibold text-muted">Also: {others.join(', ')}</p> : null}
        </section>
      ) : null}

      <section className={block} aria-label="Words with this kanji">
        <h2 className={h2}>Words with <span lang="ja">{k.char}</span></h2>
        {words.length === 0 ? <p className="text-center text-sm text-muted">No words in this level use it yet.</p> : (
          <ul className="space-y-2">
            {(allWords ? sortedWords : sortedWords.slice(0, 5)).map((w) => (
              <li key={w.id}>
                <StayLink to={`/word/${encodeURIComponent(w.id)}`} plainClassName="flex items-center gap-3 rounded-xl border-2 border-border px-3 py-2" className="flex items-center gap-3 rounded-xl border-2 border-b-4 border-border px-3 py-2 transition hover:bg-surface-2 active:translate-y-[2px] active:border-b-2 focus-visible:outline-3 focus-visible:outline-blue">
                  <span lang="ja" className="shrink-0 whitespace-nowrap text-2xl font-bold">{w.written}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-muted"><span lang="ja">{w.reading}</span> · {romaji(w.reading)}</span>
                    <span className="block truncate text-sm font-bold">{w.meaning}</span>
                  </span>
                  {inLesson ? null : <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-muted"><path d="m9 6 6 6-6 6" /></svg>}
                </StayLink>
              </li>
            ))}
          </ul>
        )}
        {words.length > 5 ? (
          <button type="button" aria-expanded={allWords} className={`${link} w-full text-center text-blue-dark`} onClick={() => setAllWords(!allWords)}>{allWords ? 'Show fewer' : `Show all ${words.length} words`}</button>
        ) : null}
      </section>

      <KanjiPartsSection char={k.char} />

      {study ? (
        <section className={block} aria-label="Structure">
          <h2 className={h2}>Structure</h2>
          <KanjiStructure char={k.char} study={study} />
        </section>
      ) : null}

      <section className={block} aria-label="In sentences">
        <h2 className={h2}>In sentences</h2>
        <KanjiSentences char={k.char} wordIds={base.wordIds} max={4} />
      </section>

      <ItemEditor key={`${override?.updatedAt ?? 0}`} itemId={id} baseMeanings={base.meanings} override={override} />

      <p className="text-center text-[11px] text-muted">Strokes and parts: KanjiVG (CC BY-SA 3.0). Keyword: James W. Heisig, Remembering the Kanji. Stories written for Nihongo Dojo.</p>
    </div>
    </StayHere.Provider>
  );
}
