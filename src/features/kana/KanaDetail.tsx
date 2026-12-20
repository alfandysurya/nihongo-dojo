import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { Kana } from '../../content/types';
import { loadKanaStrokes, useContent } from '../../content/load';
import { useCardMap } from '../../data/queries';
import { kanaMastery } from '../../domain/mastery';
import { writingPref } from '../../app/writingPref';
import { FacetProgress } from '../../ui/FacetProgress';
import { goBack } from '../../ui/goBack';
import { StrokeOrder } from '../../ui/StrokeOrder';

const chipLink = 'flex min-h-11 items-center rounded-xl border-2 border-b-4 border-border px-4 py-2 text-sm font-extrabold text-text hover:bg-surface-2 focus-visible:outline-3 focus-visible:outline-blue';

/** Details for one kana: stroke order, look-alikes and tips. Its own page (not a popup) so it always fits a phone. */
export default function KanaDetail() {
  const { char = '' } = useParams();
  const navigate = useNavigate();
  const content = useContent();
  const cards = useCardMap();
  const writing = writingPref.use();
  const [strokes, setStrokes] = useState<Record<string, string[]> | null>(null);
  useEffect(() => { let on = true; loadKanaStrokes().then((d) => { if (on) setStrokes(d); }).catch(() => {}); return () => { on = false; }; }, []);

  const back = (
    <button type="button" onClick={() => goBack(navigate, '/kana')} className="flex min-h-11 w-fit items-center gap-1 rounded-xl border-2 border-b-4 border-border px-3 py-1 text-sm font-extrabold text-text hover:bg-surface-2 focus-visible:outline-3 focus-visible:outline-blue">
      <span aria-hidden>‹</span> Back
    </button>
  );
  if (!content || !cards) return <div className="mx-auto max-w-xl space-y-4 p-4">{back}<p className="font-bold text-muted">Loading…</p></div>;
  const sel = content.kana.kana.find((k) => k.char === char);
  if (!sel) return <div className="mx-auto max-w-xl space-y-4 p-4">{back}<p className="font-bold text-muted">Kana not found.</p></div>;

  const twin = content.kanaById.get(sel.twinId);
  const looks = sel.lookAlikes.map((id) => content.kanaById.get(id)).filter((k): k is Kana => !!k);
  const chars = [...sel.char];
  const total = strokes && chars.every((c) => strokes[c]) ? chars.reduce((n, c) => n + strokes[c]!.length, 0) : null;
  const canWrite = chars.length === 1 && !!strokes?.[sel.char]?.length;
  const to = (k: Kana) => `/kana/${encodeURIComponent(k.char)}`;

  return (
    <div className="mx-auto max-w-xl space-y-4 p-4 md:max-w-3xl lg:py-8">
      {back}
      <div className="space-y-3 text-center">
        <h1 className="text-2xl font-extrabold">{sel.char} ({sel.romaji})</h1>
        <div className="flex flex-wrap items-start justify-center gap-3">
          {chars.map((c, i) => {
            const paths = strokes?.[c];
            const small = 'ゃゅょャュョ'.includes(c);
            return paths ? (
              <StrokeOrder key={`${sel.id}-${i}`} strokes={paths} label={c} sizeClass={chars.length > 1 ? 'w-36' : 'w-52'} className={small ? 'self-end scale-75 origin-bottom' : ''} />
            ) : (
              <div key={i} lang="ja" className="text-7xl font-bold text-text">{c}</div>
            );
          })}
        </div>
        {total ? <p className="text-sm font-bold text-muted">{total} strokes</p> : null}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {twin ? (
            <Link to={to(twin)} replace className={chipLink} aria-label={`${sel.script === 'h' ? 'Katakana' : 'Hiragana'} ${twin.char}`}>
              {sel.script === 'h' ? 'Katakana' : 'Hiragana'}: <span lang="ja" className="ml-1.5 text-xl text-text">{twin.char}</span>
            </Link>
          ) : null}
          {chars.length === 1 ? <Link to={`/writing?c=${encodeURIComponent(sel.char)}`} className={chipLink}>Practice writing</Link> : null}
        </div>
      </div>
      <section className="min-w-0 space-y-2 rounded-2xl border-2 border-border bg-surface p-3" aria-label="Your progress">
        <h2 className="text-center text-sm font-extrabold">Your progress</h2>
        <FacetProgress
          itemId={sel.id}
          facets={[
            { label: 'Reading', cardId: `${sel.id}#recognize`, card: cards.get(`${sel.id}#recognize`), tests: 'see the kana, give its sound', notStarted: 'Not started yet. It starts when you learn this kana in a lesson.' },
            ...(chars.length === 1 ? [{ label: 'Writing', cardId: `${sel.id}#write`, card: cards.get(`${sel.id}#write`), tests: 'draw it from memory, stroke by stroke', off: !writing, notStarted: 'Not started yet. Writing joins your reviews a few at a time, after you learn the kana.' }] : []),
          ]}
          overall={kanaMastery((cid) => cards.get(cid), sel.id, writing && canWrite)}
        />
      </section>
      {looks.length ? (
        <section className="space-y-2 rounded-2xl border-2 border-border bg-surface p-3" aria-label="Easy to mix up">
          <h2 className="text-center text-sm font-extrabold">Easy to mix up</h2>
          <ul className="flex flex-wrap justify-center gap-2">
            {looks.map((o) => (
              <li key={o.id}>
                <Link to={to(o)} replace aria-label={`Show ${o.char} (${o.romaji})`} className="flex min-h-11 min-w-16 flex-col items-center rounded-xl border-2 border-b-4 border-border px-3 py-1 hover:bg-surface-2 focus-visible:outline-3 focus-visible:outline-blue">
                  <span lang="ja" className="text-3xl font-bold leading-tight text-text">{o.char}</span>
                  <span className="text-xs font-bold text-muted">{o.romaji}</span>
                </Link>
              </li>
            ))}
          </ul>
          <ul className="space-y-1 text-sm text-text">
            {looks.map((o) => {
              const tip = content.kana.tips[[sel.char, o.char].sort().join('')];
              return tip ? <li key={o.id} className="rounded-lg bg-surface-2 px-2 py-1">{tip}</li> : null;
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
