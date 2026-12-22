import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { actOnVocabOfDay, getOrPickVocabOfDay } from '../../data/repo';
import { useItemResolver, useVocabOfDayHistory } from '../../data/queries';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Ruby } from '../../ui/Ruby';
import { SpeakButton } from '../../ui/SpeakButton';
import { ExampleSentences } from '../../ui/ExampleSentences';
import { spokenReading } from '../../ui/speak';
import { toRomaji } from 'wanakana';
import { asSaid } from '../../domain/romaji';

const showAll = () => true;
/** Romaji for a kana reading. Kanji readings can hold several (、) and okurigana dots, which are kept readable. */
const romajiOf = (reading: string) => reading.split('、').map((r) => toRomaji(asSaid(r.replace(/\./g, '')))).join(', ');

export function VocabOfDayCard() {
  const navigate = useNavigate();
  const resolve = useItemResolver();
  const history = useVocabOfDayHistory();
  const now = useMemo(() => Date.now(), []);
  const [pick, setPick] = useState<{ date: string; itemId: string | null; action: '' | 'added' | 'known' } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let off = false;
    getOrPickVocabOfDay(now).then((p) => !off && setPick(p)).catch(() => undefined);
    return () => { off = true; };
  }, [now]);

  if (!pick) return <Card><p className="text-muted">Picking today's word…</p></Card>;
  if (!pick.itemId) return <Card><h2 className="font-extrabold">Vocab of the day</h2><p className="text-muted">No new word today. Nice work!</p></Card>;

  const action = history?.find((h) => h.date === pick.date)?.action ?? pick.action;
  const item = resolve?.(pick.itemId);
  if (!item) return <Card><p className="text-muted">Loading…</p></Card>;

  let written = '', reading = '', meaning = '', kanjiIds: string[] = [];
  let furi: [string, string?][] | null = null;
  let href = `/bank/${encodeURIComponent(pick.itemId)}`;
  if (item.kind === 'word') {
    const w = item.data;
    written = w.written; reading = w.reading; meaning = w.meaning; kanjiIds = w.kanjiIds;
    furi = w.furigana?.length ? w.furigana : null;
    if (pick.itemId.startsWith('word:')) href = `/word/${encodeURIComponent(pick.itemId)}`;
  } else if (item.kind === 'kanji') {
    const k = item.data;
    written = k.char; reading = [...k.on, ...k.kun].join('、'); meaning = k.meanings.join(', ');
    if (pick.itemId.startsWith('kanji:')) href = `/kanji/${encodeURIComponent(k.char)}`;
  }

  const act = async (a: 'added' | 'known') => {
    setBusy(true);
    try {
      await actOnVocabOfDay(a, Date.now(), pick.itemId!);
      setPick({ ...pick, action: a });
      if (a === 'added') navigate(`/mini/${encodeURIComponent(pick.itemId!)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-base font-extrabold">Vocab of the day</h2>
        <Link to="/vocab-of-day" className="text-sm font-bold text-blue">History</Link>
      </div>
      <Link to={href} className="block text-center">
        <div className="text-5xl leading-relaxed" lang="ja">
          {furi ? <Ruby segments={furi} showRuby={showAll} /> : written}
        </div>
        <div className="text-lg text-muted" lang="ja">{reading}</div>
        {reading ? <div className="text-base font-bold text-muted">{romajiOf(reading)}</div> : null}
        <div className="mt-1 text-xl font-extrabold">{meaning}</div>
      </Link>
      <div className="mt-2 flex justify-center"><SpeakButton text={spokenReading(item)} /></div>
      {item.kind === 'word' && pick.itemId.startsWith('word:') ? <div className="mt-3"><ExampleSentences wordId={pick.itemId} max={1} /></div> : null}
      {kanjiIds.length > 0 && (
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {kanjiIds.map((id) => {
            const ch = id.replace(/^kanji:/, '');
            return <Link key={id} to={`/kanji/${encodeURIComponent(ch)}`} lang="ja" className="grid h-10 w-10 place-items-center rounded-xl border-2 border-border text-xl">{ch}</Link>;
          })}
        </div>
      )}
      {action === '' ? (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button disabled={busy} onClick={() => act('added')}>Add to my reviews</Button>
          <Button variant="outline" disabled={busy} onClick={() => act('known')}>Got it</Button>
        </div>
      ) : (
        <p className="mt-4 rounded-xl bg-success-bg p-2 text-center text-sm font-extrabold text-primary-text">
          {action === 'added' ? '✓ Added to your reviews. +5 XP' : '✓ Got it. It comes back in tomorrow\u2019s review.'}
        </p>
      )}
    </Card>
  );
}
