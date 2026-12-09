import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCards } from '../../data/queries';
import { DAY_MS, dueCutoff } from '../../domain/time';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { useStudyNow } from '../../ui/useStudyNow';

const KINDS: { prefix: string; label: string; emoji: string }[] = [
  { prefix: 'kana:', label: 'Kana', emoji: 'あ' },
  { prefix: 'kanji:', label: 'Kanji', emoji: '日' },
  { prefix: 'word:', label: 'Words', emoji: '📖' },
  { prefix: 'bank:', label: 'My bank', emoji: '🏦' },
];

/** The Review tab: stays inside the app with the tab bar. Shows what's due and starts the full-screen session. */
export default function ReviewHub() {
  const navigate = useNavigate();
  const now = useStudyNow();
  const cards = useCards();

  const info = useMemo(() => {
    if (!cards) return null;
    const cut = dueCutoff(now);
    const live = cards.filter((c) => !c.orphaned);
    const due = live.filter((c) => c.dueAt <= cut);
    const tomorrow = live.filter((c) => c.dueAt > cut && c.dueAt <= cut + DAY_MS).length;
    const byKind = KINDS.map((k) => ({ ...k, n: due.filter((c) => c.itemId.startsWith(k.prefix)).length })).filter((k) => k.n > 0);
    return { due: due.length, tomorrow, byKind, learned: live.length };
  }, [cards, now]);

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
        <Button block disabled={!due} onClick={() => navigate('/review/session')}>{due ? `Start review (${due})` : 'All caught up'}</Button>
        <p className="text-sm font-semibold text-muted">
          {info?.tomorrow ? `${info.tomorrow} more open at midnight.` : due ? 'New reviews open every day at midnight.' : 'Nothing due. New reviews open at midnight.'}
        </p>
      </Card>

      <Card className="anim-fade-up flex flex-col gap-2" style={{ animationDelay: '60ms' }}>
        <div className="text-lg font-extrabold">Extra practice</div>
        <p className="text-sm text-muted">Doesn't change your review schedule.</p>
        <Button block variant="blue" onClick={() => navigate('/flashcards')}>🎴 Kanji flashcards</Button>
        <Button block variant="secondary" onClick={() => navigate('/practice')}>Typing challenge</Button>
      </Card>
    </div>
  );
}
