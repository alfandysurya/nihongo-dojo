import { useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { Kanji, Word } from '../../content/types';
import { useContent } from '../../content/load';
import { useAnswers, useCards } from '../../data/queries';
import { romaji } from '../../domain/romaji';
import { makeRng, shuffle } from '../../domain/rng';
import { DAY_MS } from '../../domain/time';
import { useGotIt } from '../../app/gotIt';
import { goBack } from '../../ui/goBack';
import { Button } from '../../ui/Button';
import { KanjiPartsHint } from '../../ui/KanjiParts';
import { SpeakButton } from '../../ui/SpeakButton';
import { weakestCards } from '../dashboard/stats';
import { LoadingScreen } from '../lesson/StudyScreen';

type DeckId = 'mine' | 'weak' | 'n5' | 'n4';
type Face = 'kanji' | 'meaning';
const DECKS: { id: DeckId; label: string; note: string }[] = [
  { id: 'mine', label: 'My kanji', note: "Every kanji you've learned" },
  { id: 'weak', label: 'Tricky kanji', note: "Ones you've missed lately" },
  { id: 'n5', label: 'All N5 kanji', note: 'Including ones not learned yet' },
  { id: 'n4', label: 'All N4 kanji', note: 'Including ones not learned yet' },
];

/** Kanji flashcards: tap to flip, swipe right (or "Know it") to put a card away, left (or "Again") to see it again
 *  at the end. Pure memorising: never changes your review schedule. */
export default function FlashcardsPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const content = useContent();
  const cards = useCards();
  const [since] = useState(() => Date.now() - 30 * DAY_MS);
  const answers = useAnswers(since);
  const gotIt = useGotIt();
  const deck = (params.get('deck') as DeckId | null) ?? null;
  const face: Face = params.get('front') === 'meaning' ? 'meaning' : 'kanji';

  const decks = useMemo(() => {
    if (!content || !cards || !answers) return null;
    const learned = new Set(cards.filter((c) => !c.orphaned && c.itemId.startsWith('kanji:')).map((c) => c.itemId));
    const all = [...content.n5.kanji, ...content.n4.kanji];
    const weakIds = new Set(weakestCards(answers, Date.now(), 30, 40, gotIt).map((w) => w.itemId));
    return {
      mine: all.filter((k) => learned.has(k.id)),
      weak: all.filter((k) => weakIds.has(k.id)),
      n5: content.n5.kanji,
      n4: content.n4.kanji,
    } satisfies Record<DeckId, Kanji[]>;
  }, [content, cards, answers, gotIt]);

  if (!content || !decks) return <LoadingScreen />;
  if (!deck || !decks[deck]?.length) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 bg-surface px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] md:max-w-lg">
        <div className="flex items-center gap-3">
          <button type="button" aria-label="Close" onClick={() => goBack(navigate)} className="grid h-10 w-10 place-items-center rounded-full text-2xl font-bold text-muted hover:bg-surface-2">✕</button>
          <h1 className="text-2xl font-extrabold">Flashcards</h1>
        </div>
        <p className="font-semibold text-muted">Flip through kanji to memorise them. This doesn't change your reviews.</p>
        <div className="grid gap-3">
          {DECKS.map((d, i) => {
            const n = decks[d.id].length;
            return (
              <button key={d.id} type="button" disabled={!n} onClick={() => setParams({ deck: d.id, front: face }, { replace: true })} style={{ animationDelay: `${i * 50}ms` }}
                className="anim-fade-up flex items-center gap-3 rounded-2xl border-2 border-b-4 border-border p-4 text-left transition hover:bg-surface-2 active:translate-y-[2px] active:border-b-2 disabled:opacity-50">
                <span className="flex-1">
                  <span className="block text-lg font-extrabold">{d.label}</span>
                  <span className="block text-sm text-muted">{n ? d.note : d.id === 'weak' ? 'Nothing tricky right now' : 'Learn some kanji first'}</span>
                </span>
                <span className="rounded-full bg-blue/10 px-3 py-1 text-sm font-extrabold text-blue-dark">{n}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-2 text-sm font-bold" id="front-label">Front of the card</div>
        <div role="radiogroup" aria-labelledby="front-label" className="grid grid-cols-2 gap-2">
          {(['kanji', 'meaning'] as const).map((f) => (
            <button key={f} type="button" role="radio" aria-checked={face === f} onClick={() => setParams(deck ? { deck, front: f } : { front: f }, { replace: true })}
              className={`min-h-11 rounded-xl border-2 border-b-4 font-extrabold ${face === f ? 'border-primary-edge bg-primary-fill text-white' : 'border-border'}`}>
              {f === 'kanji' ? 'Kanji' : 'Meaning'}
            </button>
          ))}
        </div>
      </div>
    );
  }
  return <Deck key={`${deck}-${face}`} kanji={decks[deck]} face={face} words={content.wordById} title={DECKS.find((d) => d.id === deck)!.label} onClose={() => setParams({ front: face }, { replace: true })} />;
}

function Deck({ kanji, face, words, title, onClose }: { kanji: Kanji[]; face: Face; words: Map<string, Word>; title: string; onClose: () => void }) {
  const navigate = useNavigate();
  const [seed, setSeed] = useState(() => Date.now());
  const [queue, setQueue] = useState(() => shuffle(kanji, makeRng(seed)).map((k) => k.id));
  const [known, setKnown] = useState<string[]>([]);
  const [missed, setMissed] = useState<Set<string>>(new Set());
  const [flipped, setFlipped] = useState(false);
  const [dx, setDx] = useState(0);
  const [leaving, setLeaving] = useState<0 | 1 | -1>(0);
  const drag = useRef<{ x: number; id: number; moved: boolean } | null>(null);
  const byId = useMemo(() => new Map(kanji.map((k) => [k.id, k])), [kanji]);
  const total = kanji.length;

  const answer = (knew: boolean) => {
    if (leaving || !queue.length) return;
    setLeaving(knew ? 1 : -1);
    window.setTimeout(() => {
      const [head, ...rest] = queue;
      if (knew) { setKnown((k) => [...k, head!]); setQueue(rest); } else { setMissed((m) => new Set(m).add(head!)); setQueue([...rest, head!]); }
      setFlipped(false); setDx(0); setLeaving(0);
    }, 220);
  };
  const restart = (ids: string[]) => {
    const s = Date.now();
    setSeed(s);
    setQueue(shuffle(ids, makeRng(s)));
    setKnown([]); setMissed(new Set()); setFlipped(false);
  };

  const head = queue[0] ? byId.get(queue[0]) : undefined;
  const firstTry = known.filter((id) => !missed.has(id)).length;

  return (
    <div className="mx-auto flex h-dvh max-w-md flex-col gap-3 overflow-hidden bg-surface px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] md:max-w-lg">
      <div className="flex items-center gap-3">
        <button type="button" aria-label="Back to decks" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full text-2xl font-bold text-muted hover:bg-surface-2">✕</button>
        <div className="h-4 flex-1 overflow-hidden rounded-full bg-border" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={known.length} aria-label="Cards you know">
          <div className="h-full rounded-full bg-primary transition-all duration-300" style={{ width: `${(known.length / Math.max(1, total)) * 100}%` }} />
        </div>
        <span className="text-sm font-extrabold text-muted">{known.length}/{total}</span>
      </div>
      <p className="text-center text-sm font-bold text-muted">{title} · tap to flip · swipe right if you knew it</p>

      {head ? (
        <>
          <div className="relative flex-1 [perspective:1200px]"
            onPointerDown={(e) => { drag.current = { x: e.clientX, id: e.pointerId, moved: false }; }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d || d.id !== e.pointerId) return;
              const off = e.clientX - d.x;
              if (!d.moved && Math.abs(off) < 8) return;
              if (!d.moved) { d.moved = true; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }
              setDx(off);
            }}
            onPointerUp={() => {
              const d = drag.current;
              drag.current = null;
              if (!d) return;
              if (!d.moved) { setFlipped((f) => !f); return; }
              if (Math.abs(dx) > 90) answer(dx > 0); else setDx(0);
            }}
            onPointerCancel={() => { drag.current = null; setDx(0); }}
          >
            {queue[1] && byId.get(queue[1]) ? (
              <div aria-hidden className="absolute inset-0 scale-95 rounded-3xl border-2 border-border bg-surface-2 opacity-70" />
            ) : null}
            <div
              role="button" tabIndex={0} aria-label={flipped ? 'Card back. Tap to flip' : 'Card front. Tap to flip'}
              onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setFlipped((f) => !f); } if (e.key === 'ArrowRight') answer(true); if (e.key === 'ArrowLeft') answer(false); }}
              className="absolute inset-0 touch-pan-y select-none outline-none focus-visible:ring-3 focus-visible:ring-blue rounded-3xl"
              style={{
                transform: `translateX(${leaving ? leaving * 480 : dx}px) rotate(${(leaving ? leaving * 480 : dx) / 18}deg)`,
                transition: drag.current?.moved ? 'none' : 'transform 0.22s ease-out',
              }}
            >
              <div className="relative h-full w-full transition-transform duration-500 [transform-style:preserve-3d]" style={{ transform: flipped ? 'rotateY(180deg)' : 'none' }}>
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-3xl border-2 border-b-4 border-border bg-surface p-6 [backface-visibility:hidden]">
                  {face === 'kanji'
                    ? <span lang="ja" className="text-[140px] font-bold leading-none">{head.char}</span>
                    : <span className="text-center text-4xl font-extrabold">{head.primaryMeaning}</span>}
                  <span className="text-sm font-bold text-muted">{face === 'kanji' ? 'What does it mean? How is it read?' : 'Which kanji is it?'}</span>
                </div>
                <div className="absolute inset-0 overflow-y-auto rounded-3xl border-2 border-b-4 border-blue bg-surface p-5 [backface-visibility:hidden] [transform:rotateY(180deg)]">
                  <Back k={head} words={words} />
                </div>
              </div>
              <SwipeTag dx={leaving ? leaving * 200 : dx} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Button variant="danger" block onClick={() => answer(false)}>↺ Again</Button>
            <Button block onClick={() => answer(true)}>✓ Know it</Button>
          </div>
        </>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <div className="anim-bounce-in text-6xl" aria-hidden>🎴</div>
          <h1 className="anim-fade-up text-3xl font-extrabold">Deck done!</h1>
          <p className="font-bold text-muted">You knew {firstTry} of {total} on the first try.</p>
          <div className="flex w-full flex-col gap-2">
            {missed.size ? <Button block onClick={() => restart([...missed])}>Again: the {missed.size} you missed</Button> : null}
            <Button block variant="secondary" onClick={() => restart(kanji.map((k) => k.id))}>Shuffle the whole deck</Button>
            <Button block variant="outline" onClick={onClose}>Other decks</Button>
            <Button block variant="outline" onClick={() => navigate('/learn')}>Back to Learn</Button>
          </div>
        </div>
      )}
    </div>
  );
}

function SwipeTag({ dx }: { dx: number }) {
  if (Math.abs(dx) < 30) return null;
  const right = dx > 0;
  return (
    <span aria-hidden style={{ opacity: Math.min(1, Math.abs(dx) / 110) }}
      className={`pointer-events-none absolute -top-3 rounded-xl border-4 bg-surface px-3 py-1 text-xl font-extrabold uppercase ${right ? 'left-5 -rotate-12 border-primary text-primary-text' : 'right-5 rotate-12 border-danger text-danger'}`}>
      {right ? 'Know it' : 'Again'}
    </span>
  );
}

function Back({ k, words }: { k: Kanji; words: Map<string, Word> }) {
  const quiz = new Set(k.quizReadings);
  const used = (r: string) => quiz.has(r.replace(/\..*$/, '').replace(/-/g, '')) || quiz.has(toHira(r));
  const row = (label: string, list: string[]) => (list.length ? (
    <div className="flex items-baseline gap-3">
      <span className="w-20 shrink-0 text-sm font-extrabold">{label}</span>
      <span className="flex flex-wrap gap-x-3">
        {[...new Set(list)].slice(0, 4).map((r) => <span key={r} className={used(r) ? 'font-extrabold text-blue-dark' : 'text-muted'}><span lang="ja" className="text-lg">{r.replace(/-/g, '')}</span> <span className="text-xs">{romaji(r.replace(/[.-]/g, ''))}</span></span>)}
      </span>
    </div>
  ) : null);
  const ws = k.wordIds.map((id) => words.get(id)).filter((w): w is Word => !!w).slice(0, 3);
  return (
    <div className="flex flex-col gap-3 text-left">
      <div className="flex items-center gap-4">
        <span lang="ja" className="text-6xl font-bold leading-none">{k.char}</span>
        <div className="min-w-0 flex-1">
          <div className="text-2xl font-extrabold">{k.primaryMeaning}</div>
          {k.meanings.length > 1 ? <div className="truncate text-sm text-muted">{k.meanings.filter((m) => m !== k.primaryMeaning).slice(0, 3).join(', ')}</div> : null}
        </div>
        <span onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
          <SpeakButton text={ws[0]?.reading ?? toHira(k.on[0] ?? k.kun[0] ?? '')} size="sm" />
        </span>
      </div>
      <div className="space-y-1 rounded-xl bg-surface-2 px-3 py-2">
        {row('Japanese', k.kun)}
        {row('Chinese', k.on)}
      </div>
      {ws.length ? (
        <div className="space-y-1">
          <div className="text-sm font-extrabold">Words with {k.char}</div>
          {ws.map((w) => (
            <div key={w.id} className="flex items-baseline gap-2 rounded-xl border-2 border-border px-3 py-1.5">
              <span lang="ja" className="text-lg font-bold">{w.written}</span>
              <span className="text-xs text-muted">{romaji(w.reading)}</span>
              <span className="ml-auto truncate text-sm">{w.meaning.split(/[;,]/)[0]}</span>
            </div>
          ))}
        </div>
      ) : null}
      <KanjiPartsHint char={k.char} />
    </div>
  );
}

/** Katakana -> hiragana (on readings are stored in katakana). */
function toHira(s: string): string {
  return s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
}
