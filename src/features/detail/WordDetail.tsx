import { BackButton } from '../../ui/BackButton';
import { romaji } from '../../domain/romaji';
import { ExampleSentences } from '../../ui/ExampleSentences';
import { SpeakButton } from '../../ui/SpeakButton';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useContent } from '../../content/load';
import { useCardMap, useItemResolver } from '../../data/queries';
import { saveBankItem } from '../../data/repo';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Ruby } from '../../ui/Ruby';
import { FacetProgress } from '../../ui/FacetProgress';
import type { Stage } from '../../domain/model';
import { ItemEditor } from './ItemEditor';
import { useOverride } from './useOverride';

const showAll = () => true;

export default function WordDetail() {
  const { id: raw = '' } = useParams();
  const id = raw.startsWith('word:') ? raw : `word:${raw}`;
  const content = useContent();
  const cardMap = useCardMap();
  const resolve = useItemResolver();
  const override = useOverride(id);
  const [added, setAdded] = useState(false);

  if (!content) return <div className="p-4 text-muted">Loading…</div>;
  const base = content.wordById.get(id);
  if (!base) return <div className="p-4"><BackButton fallback="/learn" /><p className="mt-4">Word not found.</p></div>;
  const resolved = resolve?.(id);
  const w = resolved?.kind === 'word' ? resolved.data : base;
  const facets = w.kanaOnly || w.affix ? (['meaning'] as const) : (['meaning', 'reading'] as const);
  const kanji = w.kanjiIds.map((k) => content.kanjiById.get(k)).filter((k) => !!k);

  const addToBank = async () => {
    await saveBankItem({ type: 'word', written: w.written, reading: w.reading, meanings: w.meanings, note: '', example: '', tags: [], source: 'lookup', datasetRef: id });
    setAdded(true);
  };

  return (
    <div className="mx-auto max-w-xl space-y-4 p-4 md:max-w-3xl lg:py-8">
      <BackButton fallback="/learn" />
      <Card className="text-center">
        <div className="text-5xl leading-relaxed" lang="ja">{w.furigana.length ? <Ruby segments={w.furigana} showRuby={showAll} /> : w.written}</div>
        <div lang="ja" className="text-lg text-muted">{w.reading}</div>
        <div className="text-base font-bold text-muted">{romaji(w.reading)}</div>
        <div className="mt-2 flex justify-center"><SpeakButton text={w.reading} /></div>
        <div className="mt-1 text-xl font-extrabold">{w.meaning}</div>
        <div className="mt-1 text-sm text-muted">{w.level.toUpperCase()}{w.theme ? ` · ${w.theme}` : ''}{w.affix ? ` · ${w.affix}` : ''}{w.kanaOnly ? ' · kana only' : ''}</div>
      </Card>

      <WordSentencesCard wordId={id} />

      <Card>
        <h2 className="mb-2 text-base font-extrabold">Meanings and forms</h2>
        <p className="text-sm"><b>Accepted meanings:</b> {w.meanings.join('; ')}</p>
        {w.forms.length > 1 && <p className="text-sm" lang="ja"><b>Other forms:</b> {w.forms.slice(1).join('、')}</p>}
        {w.readings.length > 1 && <p className="text-sm" lang="ja"><b>Other readings:</b> {w.readings.slice(1).join('、')}</p>}
      </Card>

      <Card>
        <h2 className="mb-2 text-base font-extrabold">Your progress</h2>
        <FacetProgress
          rule="lowest"
          itemId={id}
          facets={facets.map((f) => ({
            label: f === 'meaning' ? 'Meaning' : 'Reading',
            cardId: `${id}#${f}`,
            card: cardMap?.get(`${id}#${f}`),
            tests: f === 'meaning' ? 'see the word, give its English meaning' : 'see the word, type its reading in kana',
            notStarted: 'Not started yet. It starts when you learn this word in a lesson.',
          }))}
          overall={Math.min(...facets.map((f) => cardMap?.get(`${id}#${f}`)?.stage ?? 0)) as Stage}
        />
      </Card>

      {kanji.length > 0 && (
        <Card>
          <h2 className="mb-2 text-base font-extrabold">Kanji in this word</h2>
          <ul className="space-y-2">
            {kanji.map((k) => (
              <li key={k.id}>
                <Link to={`/kanji/${encodeURIComponent(k.char)}`} className="flex items-center gap-3 rounded-xl border-2 border-b-4 border-border bg-surface px-3 py-2 transition hover:bg-surface-2 active:translate-y-[2px] active:border-b-2">
                  <span lang="ja" className="text-3xl font-bold">{k.char}</span><span className="min-w-0 flex-1 truncate text-sm font-bold">{k.primaryMeaning}</span>
                  <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-muted"><path d="m9 6 6 6-6 6" /></svg>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <ItemEditor key={`${override?.updatedAt ?? 0}`} itemId={id} baseMeanings={base.meanings} baseReading={base.reading} override={override} />

      <Button variant="outline" block disabled={added} onClick={addToBank}>{added ? 'Added to My bank' : 'Add to My bank'}</Button>
    </div>
  );
}

function WordSentencesCard({ wordId }: { wordId: string }) {
  return <div className="rounded-2xl border-2 border-border bg-surface p-4 empty:hidden"><ExampleSentences wordId={wordId} title="Example sentences" /></div>;
}
