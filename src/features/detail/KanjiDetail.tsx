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

const cleanR = (r: string) => r.replace(/^-|-$/g, '').replace(/\./g, '');
const toHira = (s: string) => s.replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

/** Readings, the ones used in the course's words first and in blue (same style as the lesson card). */
function Readings({ list, quiz }: { list: string[]; quiz: string[] }) {
  const used = (r: string) => quiz.includes(toHira(cleanR(r)));
  const sorted = [...new Set(list.map(cleanR))].sort((a, b) => Number(used(b)) - Number(used(a)));
  return (
    <span className="flex flex-wrap gap-x-3">
      {sorted.map((r) => (
        <span key={r} className={used(r) ? 'font-extrabold text-blue-dark' : 'text-muted'}>
          {r} <span lang="en" className="text-sm">{romaji(r)}</span>
        </span>
      ))}
    </span>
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
        <Link to={`/practice?kanji=${encodeURIComponent(k.char)}`} className="mx-auto mt-3 flex w-fit items-center gap-2 rounded-xl border-2 border-b-4 border-blue-dark bg-blue px-4 py-2 text-sm font-extrabold uppercase tracking-wide text-white active:translate-y-[2px] active:border-b-2">✏️ Quiz me on this card</Link>
      </Card>

      <KanjiPartsCard char={k.char} />

      <Card>
        <h2 className="mb-2 text-base font-extrabold">Readings</h2>
        <dl className="space-y-1 text-lg" lang="ja">
          <div className="flex items-baseline gap-2"><dt lang="en" className="w-28 shrink-0 text-sm font-extrabold">Japanese <span className="text-xs font-semibold text-muted">kun</span></dt><dd>{k.kun.length ? <Readings list={k.kun} quiz={k.quizReadings} /> : '–'}</dd></div>
          <div className="flex items-baseline gap-2"><dt lang="en" className="w-28 shrink-0 text-sm font-extrabold">Chinese <span className="text-xs font-semibold text-muted">on</span></dt><dd>{k.on.length ? <Readings list={k.on} quiz={k.quizReadings} /> : '–'}</dd></div>
        </dl>
        <p className="mt-1 text-xs text-muted"><span className="font-extrabold text-blue-dark">Blue</span> = used in your words. Japanese readings are for the kanji alone or with hiragana; Chinese readings are for words of 2+ kanji.</p>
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
          <ul className="space-y-2">
            {words.map((w) => (
              <li key={w.id}>
                <Link to={`/word/${encodeURIComponent(w.id)}`} className="flex items-center gap-3 rounded-xl border-2 border-b-4 border-border bg-surface px-3 py-2 transition hover:bg-surface-2 active:translate-y-[2px] active:border-b-2">
                  <span lang="ja" className="shrink-0 whitespace-nowrap text-2xl font-bold">{w.written}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-muted"><span lang="ja">{w.reading}</span> · {romaji(w.reading)}</span>
                    <span className="block truncate text-sm font-bold">{w.meaning}</span>
                  </span>
                  <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-muted"><path d="m9 6 6 6-6 6" /></svg>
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
