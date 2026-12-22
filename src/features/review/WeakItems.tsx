import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useGotIt } from '../../app/gotIt';
import { useAnswers, useItemResolver } from '../../data/queries';
import { DAY_MS } from '../../domain/time';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { weakestCards } from '../dashboard/stats';

function Title({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-2 text-base font-extrabold">{children}</h2>;
}

/** Items you've missed lately, with "Practice these". Only shown while something is giving you trouble; "I got it"
 *  in practice takes an item off until you miss it again. */
export function WeakItemsCard({ className = '' }: { className?: string }) {
  const navigate = useNavigate();
  const resolve = useItemResolver();
  const [since] = useState(() => Date.now() - 30 * DAY_MS);
  const answers = useAnswers(since);
  const gotIt = useGotIt();
  const weak = useMemo(() => weakestCards(answers ?? [], Date.now(), 30, 10, gotIt), [answers, gotIt]);
  if (!weak.length) return null;
  return (
    <Card className={className}>
        <Title>Weakest items</Title>
        <p className="-mt-1 mb-2 text-xs font-semibold text-muted">What you've missed lately. Get one right every time in a practice round, or rate it Okay or better, and it leaves the list.</p>
          <>
            <ol className="space-y-1">
              {weak.map((w) => {
                const it = resolve?.(w.itemId);
                const label = it?.kind === 'kana' ? it.data.char : it?.kind === 'kanji' ? it.data.char : it?.kind === 'word' ? it.data.written : it?.kind === 'grammar' ? '' : w.itemId;
                const mean = it?.kind === 'kanji' ? it.data.primaryMeaning : it?.kind === 'word' ? it.data.meaning : it?.kind === 'kana' ? it.data.romaji : it?.kind === 'grammar' ? it.data.meaning : '';
                const to = w.itemId.startsWith('kanji:') ? `/kanji/${encodeURIComponent(w.itemId.slice(6))}` : w.itemId.startsWith('word:') ? `/word/${encodeURIComponent(w.itemId)}` : null;
                const inner = (<>{label ? <span lang="ja" className="w-20 truncate text-lg">{label}</span> : null}<span className="flex-1 truncate text-sm text-muted">{mean} ({it?.kind === 'grammar' ? 'grammar' : w.facet})</span><span className="text-sm font-bold text-danger">{w.wrong}×</span></>);
                return <li key={w.cardId}>{to ? <Link to={to} className="flex items-center gap-2">{inner}</Link> : <div className="flex items-center gap-2">{inner}</div>}</li>;
              })}
            </ol>
            <Button block className="mt-3" variant="secondary" onClick={() => navigate(`/review/session?cards=${encodeURIComponent(weak.map((w) => w.cardId).join(','))}`)}>Practice these</Button>
          </>
      </Card>
  );
}
