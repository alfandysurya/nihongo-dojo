import { BackButton } from '../../ui/BackButton';
import { Link } from 'react-router-dom';
import { useItemResolver, useVocabOfDayHistory } from '../../data/queries';
import { Card } from '../../ui/Card';

export default function VocabHistory() {
  const history = useVocabOfDayHistory();
  const resolve = useItemResolver();
  if (!history || !resolve) return <div className="p-4 text-muted">Loading…</div>;
  const rows = [...history].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <div className="mx-auto max-w-xl space-y-3 p-4 md:max-w-3xl lg:py-8">
      <BackButton fallback="/" />
      <h1 className="text-2xl font-extrabold">Vocab of the day</h1>
      {rows.length === 0 && <p className="text-muted">No words yet. Your first one is on the home screen.</p>}
      {rows.map((r) => {
        const item = resolve(r.wordId);
        let written = r.wordId, reading = '', meaning = '';
        if (item?.kind === 'word') { written = item.data.written; reading = item.data.reading; meaning = item.data.meaning; }
        else if (item?.kind === 'kanji') { written = item.data.char; reading = [...item.data.on, ...item.data.kun].join('、'); meaning = item.data.meanings.join(', '); }
        const to = r.wordId.startsWith('bank:') ? `/bank/${encodeURIComponent(r.wordId)}` : `/word/${encodeURIComponent(r.wordId)}`;
        return (
          <Link key={r.date} to={to} className="block">
            <Card className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-xs text-muted">{r.date}</div>
                <div className="text-2xl" lang="ja">{written} <span className="text-base text-muted">{reading}</span></div>
                <div className="truncate text-sm">{meaning}</div>
              </div>
              <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs font-bold text-muted">
                {r.action === 'added' ? 'Added' : r.action === 'known' ? 'Known' : 'Skipped'}
              </span>
            </Card>
          </Link>
        );
      })}
    </div>
  );
}
