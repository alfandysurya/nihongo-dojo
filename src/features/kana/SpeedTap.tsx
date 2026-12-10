import { play } from '../../ui/sound';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { goBack } from '../../ui/goBack';
import { useNavigate } from 'react-router-dom';
import type { Kana } from '../../content/types';
import { useContent } from '../../content/load';
import { makeRng, shuffle } from '../../domain/rng';
import { logAnswer, recordMiniGame } from '../../data/repo';
import { useSettings } from '../../data/queries';
import { Button } from '../../ui/Button';
import { ProgressBar } from '../../ui/Progress';
import { LoadingScreen, StudyScreen } from '../lesson/StudyScreen';

const DURATION = 60;
interface Q { kana: Kana; toRomaji: boolean; options: string[]; answer: string }

function makeQuestion(pool: Kana[], rng: () => number): Q {
  const kana = pool[Math.floor(rng() * pool.length)]!;
  const toRomaji = rng() < 0.5;
  const text = (k: Kana) => (toRomaji ? k.romaji : k.char);
  const others = shuffle(pool.filter((k) => k.romaji !== kana.romaji && k.script === kana.script), rng);
  const seen = new Set([text(kana)]);
  const picks: string[] = [];
  for (const k of others) {
    if (!seen.has(text(k))) {
      seen.add(text(k));
      picks.push(text(k));
    }
    if (picks.length === 3) break;
  }
  return { kana, toRomaji, options: shuffle([text(kana), ...picks], rng), answer: text(kana) };
}

export default function SpeedTap() {
  const navigate = useNavigate();
  const content = useContent();
  const settings = useSettings();
  const rng = useMemo(() => makeRng(Date.now()), []);
  const [phase, setPhase] = useState<'ready' | 'play' | 'done'>('ready');
  const [left, setLeft] = useState(DURATION);
  const [q, setQ] = useState<Q | null>(null);
  const [score, setScore] = useState(0);
  const [xp, setXp] = useState<number | null>(null);
  const [bad, setBad] = useState<string | null>(null);
  const endAt = useRef(0);
  const scoreRef = useRef(0);
  const best = useRef(settings.speedTapBest);

  const pool = useMemo(() => (content ? content.kana.kana.filter((k) => k.group !== 'combo') : []), [content]);

  const start = () => {
    scoreRef.current = 0;
    setScore(0);
    setLeft(DURATION);
    best.current = settings.speedTapBest;
    endAt.current = Date.now() + DURATION * 1000;
    setQ(makeQuestion(pool, rng));
    setPhase('play');
  };

  useEffect(() => {
    if (phase !== 'play') return;
    const t = setInterval(() => {
      const remain = Math.max(0, Math.ceil((endAt.current - Date.now()) / 1000));
      setLeft(remain);
      if (remain <= 0) {
        clearInterval(t);
        setPhase('done');
        void recordMiniGame('speed-tap', scoreRef.current, Date.now()).then(setXp).catch(() => setXp(0));
      }
    }, 250);
    return () => clearInterval(t);
  }, [phase]);

  const pick = useCallback(
    (o: string) => {
      if (!q) return;
      const correct = o === q.answer;
      void logAnswer({ cardId: `${q.kana.id}#recognize`, correct, given: o, expected: q.answer, ms: 0 }, Date.now()).catch(() => {});
      play(correct ? 'pop' : 'wrong');
      if (correct) {
        scoreRef.current += 1;
        setScore(scoreRef.current);
        setBad(null);
        setQ(makeQuestion(pool, rng));
      } else {
        setBad(o);
        setTimeout(() => setBad(null), 400);
      }
    },
    [q, pool, rng],
  );

  useEffect(() => {
    if (phase !== 'play') return;
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (q && n >= 1 && n <= 4) pick(q.options[n - 1]!);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, q, pick]);

  if (!content) return <LoadingScreen />;
  if (phase === 'ready') {
    return (
      <StudyScreen emoji="⚡" title="Speed tap" actions={
        <>
          <Button block onClick={start}>Start</Button>
          <Button block variant="outline" onClick={() => goBack(navigate, '/kana')}>Back</Button>
        </>
      }>
        60 seconds. Tap the matching answer as many times as you can. Your best: {settings.speedTapBest}.
      </StudyScreen>
    );
  }
  if (phase === 'done') {
    const isBest = score > best.current;
    return (
      <StudyScreen emoji={isBest ? '🏆' : '⚡'} title={`Score: ${score}`} actions={
        <>
          <Button block onClick={start}>Play again</Button>
          <Button block variant="outline" onClick={() => goBack(navigate, '/kana')}>Done</Button>
          <Button block variant="outline" onClick={() => navigate('/learn')}>Back to Learn</Button>
        </>
      }>
        {isBest ? 'New best!' : `Best: ${best.current}`}{xp === null ? '' : ` · +${xp} XP`}
      </StudyScreen>
    );
  }
  return (
    <div className="mx-auto flex h-dvh max-w-md flex-col md:max-w-2xl md:pt-8 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))]">
      <header className="flex items-center gap-3">
        <button type="button" aria-label="Quit" onClick={() => goBack(navigate, '/kana')} className="grid h-10 w-10 place-items-center rounded-xl text-2xl font-extrabold text-muted focus-visible:outline-3 focus-visible:outline-blue">✕</button>
        <div className="flex-1"><ProgressBar value={left / DURATION} color="var(--color-blue)" label="Time left" /></div>
        <span className="w-10 text-right text-lg font-extrabold" aria-live="off">{left}s</span>
      </header>
      <p className="mt-2 text-right font-extrabold text-primary-text">Score {score}</p>
      {q ? (
        <>
          <div className="my-auto text-center">
            <div lang={q.toRomaji ? 'ja' : undefined} className="text-8xl font-bold md:text-9xl" aria-live="polite">{q.toRomaji ? q.kana.char : q.kana.romaji}</div>
          </div>
          <div className="grid grid-cols-2 gap-3 md:gap-4" role="group" aria-label="Answers">
            {q.options.map((o, i) => (
              <button key={o} type="button" lang={q.toRomaji ? undefined : 'ja'} onClick={() => pick(o)} className={`min-h-20 md:min-h-28 rounded-xl border-2 border-b-4 text-3xl font-bold focus-visible:outline-3 focus-visible:outline-blue active:translate-y-[2px] ${bad === o ? 'shake border-danger bg-danger-bg text-danger-dark' : 'border-border bg-surface'}`}>
                <span aria-hidden className="mr-2 text-xs font-extrabold text-muted">{i + 1}</span>{o}
              </button>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
