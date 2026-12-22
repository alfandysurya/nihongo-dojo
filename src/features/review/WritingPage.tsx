import { useEffect, useMemo, useState } from 'react';
import { logPracticeAnswer } from '../../data/repo';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { Exercise, WriteMode } from '../../domain/exercise';
import type { Item } from '../../domain/model';
import { makeRng } from '../../domain/rng';
import { buildWritingChallenge } from '../../domain/session';
import { useCards } from '../../data/queries';
import { goBack } from '../../ui/goBack';
import { SessionPlayer } from '../lesson/SessionPlayer';
import { LoadingScreen } from '../lesson/StudyScreen';
import { useSessionEnv } from '../lesson/useSessionEnv';

type DeckId = 'kana' | 'kanji' | 'n5k' | 'n4k' | 'hira' | 'kata';
const DECKS: { id: DeckId; label: string; note: string }[] = [
  { id: 'kana', label: 'My kana', note: "Kana you've learned" },
  { id: 'kanji', label: 'My kanji', note: "Kanji you've learned" },
  { id: 'n5k', label: 'All N5 kanji', note: 'Including ones not learned yet' },
  { id: 'n4k', label: 'All N4 kanji', note: 'Including ones not learned yet' },
  { id: 'hira', label: 'All hiragana', note: 'Every single hiragana character' },
  { id: 'kata', label: 'All katakana', note: 'Every single katakana character' },
];
/** One character from a link (?c=右): written three times. */
const SINGLE_REPEAT = 3;
const COUNT = 10;
const MODE_KEY = 'nd-writing-mode';
const MODES: { id: WriteMode; label: string; note: string }[] = [
  { id: 'stroke', label: 'Stroke by stroke', note: 'Each stroke is checked as you draw it' },
  { id: 'end', label: 'Check at the end', note: 'Draw it all, then press Check' },
];
const savedMode = (): WriteMode => {
  try { return localStorage.getItem(MODE_KEY) === 'end' ? 'end' : 'stroke'; } catch { return 'stroke'; }
};

/** Writing game: 10 kana or kanji from a range you pick, drawn stroke by stroke. Never changes SRS stages and awards no XP. */
export default function WritingPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const env = useSessionEnv();
  const cards = useCards();
  const single = params.get('c') ? [...params.get('c')!][0] ?? null : null;
  const deck = (DECKS.some((d) => d.id === params.get('deck')) ? params.get('deck') : null) as DeckId | null;
  const [round, setRound] = useState<Exercise[] | null>(null);
  const [roundNo, setRoundNo] = useState(0);
  const [mode, setMode] = useState<WriteMode>(savedMode);
  const chooseMode = (m: WriteMode) => {
    setMode(m);
    try { localStorage.setItem(MODE_KEY, m); } catch { /* private mode: the choice just isn't remembered */ }
  };

  const decks = useMemo(() => {
    if (!env || !cards) return null;
    const items = (ids: Iterable<string>) => [...new Set(ids)].map((id) => env.getItem(id)).filter((i): i is Item => !!i && (i.kind === 'kana' || i.kind === 'kanji'));
    const learned = cards.filter((c) => !c.orphaned).map((c) => c.itemId);
    const { n5, n4 } = env.content;
    return {
      kana: items(learned.filter((id) => id.startsWith('kana:'))),
      kanji: items(learned.filter((id) => id.startsWith('kanji:'))),
      n5k: items(n5.kanji.map((k) => k.id)),
      n4k: items(n4.kanji.map((k) => k.id)),
      hira: items(env.content.kana.kana.filter((k) => k.script === 'h' && [...k.char].length === 1).map((k) => k.id)),
      kata: items(env.content.kana.kana.filter((k) => k.script === 'k' && [...k.char].length === 1).map((k) => k.id)),
    } satisfies Record<DeckId, Item[]>;
  }, [env, cards]);

  useEffect(() => {
    if (!env || !decks || round) return;
    if (single) {
      const item = env.content.kana.kana.find((k) => k.char === single)?.id ?? `kanji:${single}`;
      const it = env.getItem(item);
      setRound(it && it.kind !== 'word' ? buildWritingChallenge([it], env.ctx, makeRng(Date.now()), SINGLE_REPEAT, SINGLE_REPEAT, 'stroke') : []);
    } else if (deck) setRound(buildWritingChallenge(decks[deck], env.ctx, makeRng(Date.now()), COUNT, 1, mode));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [env, decks, deck, single, round]);

  const pick = (d: DeckId | null) => {
    setRound(null);
    setParams(d ? { deck: d } : {}, { replace: true }); // also drops ?c
  };

  if (!env || !decks) return <LoadingScreen />;

  if ((!deck && !single) || (round && round.length === 0)) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 bg-surface px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] md:max-w-lg">
        <div className="flex items-center gap-3">
          <button type="button" aria-label="Close" onClick={() => goBack(navigate)} className="grid h-10 w-10 place-items-center rounded-full text-2xl font-bold text-muted hover:bg-surface-2">✕</button>
          <h1 className="text-2xl font-extrabold">Writing</h1>
        </div>
        <p className="font-semibold text-muted">Write {COUNT} characters. We check the order, direction and shape of each stroke. Doesn't change your reviews.</p>
        <div role="radiogroup" aria-label="How to check" className="grid grid-cols-2 gap-2">
          {MODES.map((m) => (
            <button key={m.id} type="button" role="radio" aria-checked={mode === m.id} onClick={() => chooseMode(m.id)}
              className={`rounded-2xl border-2 p-3 text-left ${mode === m.id ? 'border-blue bg-blue/10' : 'border-border hover:bg-surface-2'}`}>
              <span className="block font-extrabold">{m.label}</span>
              <span className="block text-sm text-muted">{m.note}</span>
            </button>
          ))}
        </div>
        {(deck || single) && round?.length === 0 ? <p role="alert" className="font-bold text-danger">Nothing to write there yet. Try another range.</p> : null}
        <div className="grid gap-3 sm:grid-cols-2">
          {DECKS.map((d, i) => {
            const n = decks[d.id].length;
            return (
              <button key={d.id} type="button" disabled={!n} onClick={() => pick(d.id)} style={{ animationDelay: `${i * 40}ms` }}
                className="anim-fade-up flex items-center gap-3 rounded-2xl border-2 border-b-4 border-border p-4 text-left transition hover:bg-surface-2 active:translate-y-[2px] active:border-b-2 disabled:opacity-50">
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-extrabold">{d.label}</span>
                  <span className="block text-sm text-muted">{n ? d.note : 'Learn some first'}</span>
                </span>
                <span className="rounded-full bg-blue/10 px-3 py-1 text-sm font-extrabold text-blue-dark">{n}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }
  if (!round) return <LoadingScreen />;

  return (
    <SessionPlayer
      key={roundNo}
      exercises={round}
      env={env}
      onAnswer={logPracticeAnswer}
      onFinish={() => ({ title: 'Writing done!' })}
      onQuit={() => goBack(navigate)}
      headerRight={<span className="max-md:hidden">{single ? single : DECKS.find((d) => d.id === deck)!.label}</span>}
      summaryNote="Right answers add a few skill points. Writing practice does not change your review schedule."
      continueLabel="Write more"
      onContinue={() => {
        setRound(null);
        setRoundNo((x) => x + 1);
      }}
    />
  );
}
