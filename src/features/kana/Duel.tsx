import { play } from '../../ui/sound';
import { useEffect, useMemo, useRef, useState } from 'react';
import { goBack } from '../../ui/goBack';
import { useNavigate } from 'react-router-dom';
import type { Kana } from '../../content/types';
import { useContent } from '../../content/load';
import { makeRng, shuffle } from '../../domain/rng';
import { logAnswer, recordMiniGame, recordReview } from '../../data/repo';
import { useCardMap } from '../../data/queries';
import { Banner } from '../../ui/Banner';
import { Button } from '../../ui/Button';
import { ProgressBar } from '../../ui/Progress';
import { LoadingScreen, StudyScreen } from '../lesson/StudyScreen';

const ROUNDS = 10;
interface Round { target: Kana; options: Kana[] }

export default function Duel() {
  const navigate = useNavigate();
  const content = useContent();
  const cards = useCardMap();
  const [seed, setSeed] = useState(() => Date.now());
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<Kana | null>(null);
  const [score, setScore] = useState(0);
  const [xp, setXp] = useState<number | null>(null);
  const [started, setStarted] = useState(false);

  const rounds = useMemo<Round[]>(() => {
    if (!content) return [];
    const rng = makeRng(seed);
    const cands = content.kana.kana.filter((k) => k.lookAlikes.some((id) => content.kanaById.has(id)));
    return shuffle(cands, rng).slice(0, ROUNDS).map((target) => {
      const lookIds = target.lookAlikes.filter((id) => content.kanaById.has(id));
      const other = content.kanaById.get(lookIds[Math.floor(rng() * lookIds.length)]!)!;
      return { target, options: shuffle([target, other], rng) };
    });
  }, [content, seed]);

  const finished = rounds.length > 0 && i >= rounds.length;
  const saved = useRef(false);
  useEffect(() => {
    if (!finished) { saved.current = false; return; }
    if (saved.current) return;
    saved.current = true;
    void recordMiniGame('duel', score, Date.now()).then(setXp).catch(() => setXp(0));
  }, [finished, score]);

  if (!content || !cards) return <LoadingScreen />;
  if (!started || rounds.length === 0) {
    return (
      <StudyScreen emoji="⚔️" title="Look-alike duel" actions={
        <>
          {rounds.length ? <Button block onClick={() => setStarted(true)}>Start</Button> : null}
          <Button block variant="outline" onClick={() => goBack(navigate, '/kana')}>Back</Button>
        </>
      }>
        {rounds.length ? `${rounds.length} rounds: pick the kana that matches the sound. Misses count as review misses.` : 'No look-alike pairs available.'}
      </StudyScreen>
    );
  }

  const done = i >= rounds.length;
  if (done) {
    return (
      <StudyScreen emoji="🏁" title={`${score} / ${rounds.length}`} actions={
        <>
          <Button block onClick={() => { setSeed(Date.now()); setI(0); setScore(0); setXp(null); setPicked(null); }}>Play again</Button>
          <Button block variant="outline" onClick={() => goBack(navigate, '/kana')}>Done</Button>
          <Button block variant="outline" onClick={() => navigate('/learn')}>Back to Learn</Button>
        </>
      }>
        {xp === null ? 'Saving…' : `+${xp} XP`}
      </StudyScreen>
    );
  }

  const r = rounds[i]!;
  const answer = (k: Kana) => {
    if (picked) return;
    setPicked(k);
    const correct = k.id === r.target.id;
    play(correct ? 'correct' : 'wrong');
    if (correct) setScore((s) => s + 1);
    const a = { cardId: `${r.target.id}#recognize`, correct, given: k.char, expected: r.target.char, ms: 0 };
    const card = cards.get(a.cardId);
    if (!correct && card) void recordReview(card, a, Date.now());
    else void logAnswer(a, Date.now()).catch(() => {});
  };
  const next = () => { setPicked(null); setI(i + 1); };
  const right = picked?.id === r.target.id;

  return (
    <div className="mx-auto flex h-dvh max-w-md flex-col bg-surface md:max-w-none">
      <header className="flex items-center gap-3 px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))] md:mx-auto md:w-full md:max-w-[45rem] md:px-6 md:pt-8">
        <button type="button" aria-label="Quit" onClick={() => goBack(navigate, '/kana')} className="grid h-10 w-10 place-items-center rounded-xl text-2xl font-extrabold text-muted focus-visible:outline-3 focus-visible:outline-blue">✕</button>
        <div className="flex-1"><ProgressBar value={i / rounds.length} label="Duel progress" /></div>
      </header>
      <main className="flex w-full flex-1 flex-col px-4 md:mx-auto md:max-w-2xl md:px-6">
        <p className="pt-2 text-lg font-extrabold md:text-2xl">Which one is “{r.target.romaji}”?</p>
        <div className="mt-auto grid grid-cols-2 gap-3 pb-4 md:my-auto md:gap-6">
          {r.options.map((k) => {
            const state = !picked ? 'border-border bg-surface' : k.id === r.target.id ? 'border-primary bg-success-bg' : k.id === picked.id ? 'border-danger bg-danger-bg' : 'border-border bg-surface';
            return (
              <button key={k.id} type="button" disabled={!!picked} onClick={() => answer(k)} aria-label={picked ? `${k.char} ${k.id === r.target.id ? 'correct' : 'wrong'}` : k.char} lang="ja" className={`aspect-square rounded-2xl border-2 border-b-4 text-7xl font-bold focus-visible:outline-3 focus-visible:outline-blue ${state}`}>
                {k.char}
              </button>
            );
          })}
        </div>
      </main>
      <footer className="border-t-2 border-border px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] md:px-6 md:pt-5 md:pb-6"><div className="mx-auto max-w-2xl space-y-3">
        {picked ? (right ? <Banner kind="success" title="Correct!" /> : <Banner kind="error" title="Correct answer:"><span lang="ja" className="text-lg font-extrabold">{r.target.char}</span></Banner>) : null}
        <Button block className="md:ml-auto md:block md:w-auto md:min-w-56" disabled={!picked} onClick={next} autoFocus={!!picked}>Continue</Button>
      </div></footer>
    </div>
  );
}
