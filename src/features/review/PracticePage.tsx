import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { Exercise } from '../../domain/exercise';
import type { Item } from '../../domain/model';
import { makeRng } from '../../domain/rng';
import { buildTypingChallenge } from '../../domain/session';
import { DAY_MS } from '../../domain/time';
import { useAnswers, useCards } from '../../data/queries';
import { useGotIt } from '../../app/gotIt';
import { goBack } from '../../ui/goBack';
import { Button } from '../../ui/Button';
import { weakestCards } from '../dashboard/stats';
import { SessionPlayer } from '../lesson/SessionPlayer';
import { LoadingScreen } from '../lesson/StudyScreen';
import { useSessionEnv } from '../lesson/useSessionEnv';

type DeckId = 'learned' | 'kanji' | 'words' | 'tricky' | 'n5k' | 'n4k' | 'n5w' | 'n4w';
type Mode = 'mixed' | 'reading' | 'meaning';
const DECKS: { id: DeckId; label: string; note: string }[] = [
  { id: 'learned', label: "Everything I've learned", note: 'Kanji and words, mixed' },
  { id: 'kanji', label: 'My kanji', note: "Kanji you've learned" },
  { id: 'words', label: 'My words', note: "Words you've learned" },
  { id: 'tricky', label: 'Tricky ones', note: "Ones you've missed lately" },
  { id: 'n5k', label: 'All N5 kanji', note: 'Including ones not learned yet' },
  { id: 'n4k', label: 'All N4 kanji', note: 'Including ones not learned yet' },
  { id: 'n5w', label: 'All N5 words', note: 'Including ones not learned yet' },
  { id: 'n4w', label: 'All N4 words', note: 'Including ones not learned yet' },
];
const MODES: { id: Mode; label: string }[] = [
  { id: 'mixed', label: 'Both' },
  { id: 'reading', label: 'Reading' },
  { id: 'meaning', label: 'Meaning' },
];

/** Typing challenge: 15 typing questions from a range you pick (like flashcards). Miss one and you type the right
 *  answer before moving on. Never changes SRS stages and awards no XP. */
export default function PracticePage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const env = useSessionEnv();
  const cards = useCards();
  const [since] = useState(() => Date.now() - 30 * DAY_MS);
  const answers = useAnswers(since);
  const gotIt = useGotIt();
  const deck = (DECKS.some((d) => d.id === params.get('deck')) ? params.get('deck') : null) as DeckId | null;
  const mode: Mode = params.get('type') === 'reading' || params.get('type') === 'meaning' ? (params.get('type') as Mode) : 'mixed';
  const [round, setRound] = useState<Exercise[] | null>(null);
  const [roundNo, setRoundNo] = useState(0);

  const decks = useMemo(() => {
    if (!env || !cards || !answers) return null;
    const items = (ids: Iterable<string>) => [...new Set(ids)].map((id) => env.getItem(id)).filter((i): i is Item => !!i && i.kind !== 'kana');
    const learned = items(cards.filter((c) => !c.orphaned).map((c) => c.itemId));
    const { n5, n4 } = env.content;
    return {
      learned,
      kanji: learned.filter((i) => i.kind === 'kanji'),
      words: learned.filter((i) => i.kind !== 'kanji'),
      tricky: items(weakestCards(answers, Date.now(), 30, 40, gotIt).map((w) => w.itemId)),
      n5k: items(n5.kanji.map((k) => k.id)),
      n4k: items(n4.kanji.map((k) => k.id)),
      n5w: items(n5.words.map((w) => w.id)),
      n4w: items(n4.words.map((w) => w.id)),
    } satisfies Record<DeckId, Item[]>;
  }, [env, cards, answers, gotIt]);

  useEffect(() => {
    if (!env || !decks || !deck || round) return;
    setRound(buildTypingChallenge(decks[deck], env.ctx, makeRng(Date.now()), 15, mode));
  }, [env, decks, deck, mode, round]);

  const pick = (next: { deck?: DeckId | null; type?: Mode }) => {
    const d = next.deck === undefined ? deck : next.deck;
    const t = next.type ?? mode;
    setRound(null);
    setParams({ ...(d ? { deck: d } : {}), type: t }, { replace: true });
  };

  if (!env || !decks) return <LoadingScreen />;

  if (!deck || (round && round.length === 0)) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 bg-surface px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] md:max-w-lg">
        <div className="flex items-center gap-3">
          <button type="button" aria-label="Close" onClick={() => goBack(navigate)} className="grid h-10 w-10 place-items-center rounded-full text-2xl font-bold text-muted hover:bg-surface-2">✕</button>
          <h1 className="text-2xl font-extrabold">Typing challenge</h1>
        </div>
        <p className="font-semibold text-muted">15 questions from the range you pick. Miss one and you type the right answer once to remember it. This doesn't change your reviews.</p>
        {deck && round?.length === 0 ? <p role="alert" className="font-bold text-danger">Nothing to ask there with “{MODES.find((m) => m.id === mode)!.label}”. Try another range or type.</p> : null}
        <div className="text-sm font-bold" id="type-label">Type the</div>
        <div role="radiogroup" aria-labelledby="type-label" className="grid grid-cols-3 gap-2">
          {MODES.map((m) => (
            <button key={m.id} type="button" role="radio" aria-checked={mode === m.id} onClick={() => pick({ type: m.id, deck: null })}
              className={`min-h-11 rounded-xl border-2 border-b-4 font-extrabold ${mode === m.id ? 'border-primary-dark bg-primary text-white' : 'border-border'}`}>
              {m.label}
            </button>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {DECKS.map((d, i) => {
            const n = decks[d.id].length;
            return (
              <button key={d.id} type="button" disabled={!n} onClick={() => pick({ deck: d.id })} style={{ animationDelay: `${i * 40}ms` }}
                className="anim-fade-up flex items-center gap-3 rounded-2xl border-2 border-b-4 border-border p-4 text-left transition hover:bg-surface-2 active:translate-y-[2px] active:border-b-2 disabled:opacity-50">
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-extrabold">{d.label}</span>
                  <span className="block text-sm text-muted">{n ? d.note : d.id === 'tricky' ? 'Nothing tricky right now' : 'Learn some first'}</span>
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
      retypeWrong
      onFinish={() => ({ title: 'Challenge complete!' })}
      onQuit={() => goBack(navigate)}
      headerRight={DECKS.find((d) => d.id === deck)!.label}
      summaryNote="Practice does not change your review schedule."
      continueLabel="Another challenge"
      onContinue={() => {
        setRound(null);
        setRoundNo((n) => n + 1);
      }}
      summaryActions={<Button block variant="secondary" onClick={() => pick({ deck: null })}>Pick another range</Button>}
    />
  );
}
