import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCards, useDueCards, useToday } from '../../data/queries';
import { isServed } from '../../domain/srs';
import { DAY_MS, dueCutoff } from '../../domain/time';
import { writingPref } from '../../app/writingPref';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { ChartIcon } from '../../ui/ChartIcon';
import { GamesSection } from '../../ui/GamesSection';
import { WeakItemsCard } from './WeakItems';
import { useNextStep } from '../../app/useNextStep';
import { useStudyNow } from '../../ui/useStudyNow';

const CHARTS = [
  { to: '/kana', title: 'Kana chart', note: 'Hiragana and katakana', tint: 'bg-warning/25 text-warning-dark' },
  { to: '/kanji-chart', title: 'Kanji chart', note: 'By level and by part', tint: 'bg-blue/15 text-blue-dark' },
] as const;

const KINDS: { prefix: string; label: string; emoji: string }[] = [
  { prefix: 'kana:', label: 'Kana', emoji: 'あ' },
  { prefix: 'kanji:', label: 'Kanji', emoji: '日' },
  { prefix: 'word:', label: 'Words', emoji: '📖' },
  { prefix: 'grammar:', label: 'Grammar', emoji: '💬' },
  { prefix: 'bank:', label: 'My bank', emoji: '🏦' },
];

/** The Review tab: stays inside the app with the tab bar. Shows what's due and starts the full-screen session. */
export default function ReviewHub() {
  const navigate = useNavigate();
  const now = useStudyNow();
  const cards = useCards();
  const dueCards = useDueCards(now);
  const waiting = useToday(now)?.waiting ?? 0;
  const writing = writingPref.use();
  const nextStep = useNextStep();

  const info = useMemo(() => {
    if (!cards || !dueCards) return null;
    const cut = dueCutoff(now);
    const live = cards.filter((c) => !c.orphaned && isServed(c, writing));
    const due = dueCards;
    const tomorrow = live.filter((c) => c.dueAt > cut && c.dueAt <= cut + DAY_MS).length;
    const byKind = KINDS.map((k) => ({ ...k, n: due.filter((c) => c.itemId.startsWith(k.prefix)).length })).filter((k) => k.n > 0);
    return { due: due.length, tomorrow, byKind, learned: live.length };
  }, [cards, dueCards, now, writing]);

  const due = info?.due ?? 0;
  return (
    <div className="flex flex-col gap-4 px-4 py-5">
      <h1 className="text-2xl font-extrabold">Review</h1>

      <Card className="anim-fade-up flex flex-col items-center gap-3 text-center">
        <div aria-hidden className="anim-float text-5xl">{due ? '🔁' : '✅'}</div>
        <div>
          <div className="text-3xl font-extrabold">{info ? due : '…'}</div>
          <div className="font-bold text-muted">{due === 1 ? 'review due today' : 'reviews due today'}</div>
        </div>
        {info && info.byKind.length ? (
          <ul className="flex flex-wrap justify-center gap-2" aria-label="Due by type">
            {info.byKind.map((k) => (
              <li key={k.prefix} className="rounded-full border-2 border-border px-3 py-1 text-sm font-extrabold">
                <span aria-hidden lang="ja">{k.emoji}</span> {k.label} {k.n}
              </li>
            ))}
          </ul>
        ) : null}
        {due ? (
          <Button block onClick={() => navigate('/review/session')}>{`Start review (${due})`}</Button>
        ) : info ? (
          <>
            <p className="font-extrabold text-muted">{waiting ? 'Done for today' : 'All caught up'}</p>
            {nextStep ? <Button block variant="blue" onClick={() => navigate(nextStep.to)}>{nextStep.label}</Button> : null}
          </>
        ) : null}
        <p className="text-sm font-semibold text-muted">
          {waiting ? `${waiting} more wait for another day. New lessons are paused until you catch up.` : info?.tomorrow ? `${info.tomorrow} more open at midnight.` : due ? 'New reviews open every day at midnight.' : 'Nothing due. New reviews open at midnight.'}
        </p>
      </Card>

      <WeakItemsCard className="anim-fade-up" />
      <div className="anim-fade-up grid grid-cols-2 gap-3">
        {CHARTS.map((c) => (
          <Link key={c.to} to={c.to} className="flex items-center gap-3 rounded-2xl border-2 border-border bg-surface p-4 font-extrabold focus-visible:outline-3 focus-visible:outline-blue hover:bg-surface-2">
            <span aria-hidden className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${c.tint}`}><ChartIcon className="h-6 w-6" /></span>
            <span className="min-w-0 flex-1 leading-tight">{c.title}<span className="block text-xs font-semibold text-muted">{c.note}</span></span>
          </Link>
        ))}
      </div>
      <GamesSection className="anim-fade-up" />
    </div>
  );
}
