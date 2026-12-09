import { SpeakButton } from '../../ui/SpeakButton';
import { spokenReading } from '../../ui/speak';
import { Link, useParams } from 'react-router-dom';
import { romaji } from '../../domain/romaji';
import { useContent } from '../../content/load';
import { useCardMap, useItemResolver } from '../../data/queries';
import { saveBankItem } from '../../data/repo';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { StageChip } from '../../ui/StageChip';
import { ItemEditor } from './ItemEditor';
import { KanjiPartsSection } from '../../ui/KanjiParts';
import { useOverride } from './useOverride';
import { useState } from 'react';

function KanjiPartsCard({ char }: { char: string }) {
  return <div className="rounded-2xl empty:hidden border-2 border-border bg-surface p-4"><KanjiPartsSection char={char} /></div>;
}

function Readings({ list }: { list: string[] }) {
  return (
    <>
      {list.map((r, i) => (
        <span key={r}>
          {i > 0 ? '、' : null}
          {r.replace(/\./g, '')} <span lang="en" className="text-sm text-muted">({romaji(r)})</span>
        </span>
      ))}
    </>
  );
}

export default function KanjiDetail() {
  const { char = '' } = useParams();
  const content = useContent();
  const cardMap = useCardMap();
  const resolve = useItemResolver();
  const id = `kanji:${char}`;
  const override = useOverride(id);
  const [added, setAdded] = useState(false);

  if (!content) return <div className="p-4 text-muted">Loading…</div>;
  const base = content.kanjiByChar.get(char);
  if (!base) return <div className="p-4"><p>Kanji not found.</p><Link to="/learn" className="font-bold text-blue">Back to the path</Link></div>;
  const resolved = resolve?.(id);
  const k = resolved?.kind === 'kanji' ? resolved.data : base;
  const words = base.wordIds.map((w) => content.wordById.get(w)).filter((w) => !!w);

  const addToBank = async () => {
    await saveBankItem({ type: 'kanji', written: k.char, reading: [...k.on, ...k.kun].join('・'), meanings: k.meanings, note: '', example: '', tags: [], source: 'lookup', datasetRef: id });
    setAdded(true);
  };

  return (
    <div className="mx-auto max-w-xl space-y-4 p-4 md:max-w-3xl lg:py-8">
      <Card className="text-center">
        <div lang="ja" className="text-[96px] leading-none">{k.char}</div>
        <div className="mt-2 flex justify-center"><SpeakButton text={spokenReading({ kind: 'kanji', id: `kanji:${k.char}`, data: k })} size="sm" /></div>
        <div className="mt-2 text-xl font-extrabold">{k.meanings.join(', ')}</div>
        <div className="text-sm text-muted">{k.level.toUpperCase()} · {k.strokes} strokes{k.freq ? ` · frequency rank ${k.freq}` : ''}</div>
      </Card>

      <KanjiPartsCard char={k.char} />

      <Card>
        <h2 className="mb-2 text-base font-extrabold">Readings</h2>
        <dl className="space-y-1 text-lg" lang="ja">
          <div className="flex gap-2"><dt className="w-14 text-sm font-bold text-muted">On</dt><dd>{k.on.length ? <Readings list={k.on} /> : '–'}</dd></div>
          <div className="flex gap-2"><dt className="w-14 text-sm font-bold text-muted">Kun</dt><dd>{k.kun.length ? <Readings list={k.kun} /> : '–'}</dd></div>
        </dl>
        <p className="mt-1 text-xs text-muted">Quiz readings: <span lang="ja">{k.quizReadings.join('、')}</span></p>
      </Card>

      <Card>
        <h2 className="mb-2 text-base font-extrabold">Your progress</h2>
        <div className="flex gap-4">
          {(['meaning', 'reading'] as const).map((f) => (
            <div key={f} className="flex items-center gap-2"><span className="text-sm font-bold capitalize">{f}</span><StageChip stage={cardMap?.get(`${id}#${f}`)?.stage} /></div>
          ))}
        </div>
      </Card>

      <Card>
        <h2 className="mb-2 text-base font-extrabold">Words with {k.char}</h2>
        {words.length === 0 ? <p className="text-sm text-muted">No words in this level use it yet.</p> : (
          <ul className="space-y-1">
            {words.map((w) => (
              <li key={w.id}>
                <Link to={`/word/${encodeURIComponent(w.id)}`} className="flex items-baseline gap-2">
                  <span lang="ja" className="text-xl">{w.written}</span>
                  <span className="text-sm text-muted"><span lang="ja">{w.reading}</span> <span className="text-xs">({romaji(w.reading)})</span></span>
                  <span className="truncate text-sm">{w.meaning}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card><h2 className="text-base font-extrabold">Stroke order</h2><p className="text-sm text-muted">Coming in a later update.</p></Card>

      <ItemEditor key={`${override?.updatedAt ?? 0}`} itemId={id} baseMeanings={base.meanings} override={override} />

      <Button variant="outline" block disabled={added} onClick={addToBank}>{added ? 'Added to My bank' : 'Add to My bank'}</Button>
    </div>
  );
}
