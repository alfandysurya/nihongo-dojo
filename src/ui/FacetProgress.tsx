import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useItemAnswers } from '../data/queries';
import type { AnswerRow, Card, Stage } from '../domain/model';
import { DAY_MS, startOfStudyDay } from '../domain/time';
import { STAGE_NAMES, StageChip } from './StageChip';

export type FacetCard = Pick<Card, 'stage' | 'correct' | 'wrong' | 'lastSeenAt' | 'dueAt'>;
export interface FacetRow {
  label: string;
  /** Card id (`item#facet`), to show its recent answers. */
  cardId: string;
  card: FacetCard | undefined;
  /** What this skill tests, e.g. "See the kanji, give its keyword". */
  tests: string;
  off?: boolean;
  /** Shown when the card does not exist yet. */
  notStarted?: string;
}

const GAP = ['', '1 day', '3 days', '1 week', '1 month'];

function dayWord(t: number, now: number): string {
  const d = Math.round((startOfStudyDay(t) - startOfStudyDay(now)) / DAY_MS);
  if (d === 0) return 'today';
  if (d === 1) return 'tomorrow';
  if (d === -1) return 'yesterday';
  if (d < 0) return `${-d} days ago`;
  return new Date(t).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
}

const HISTORY = 10;
const shortDate = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

/** The last answers for one skill as small dots, oldest on the left: green = right, red = missed.
 *  Hover (desktop) or tap (phone) a dot for a small popup over it: right or missed, the date, and for a miss what you
 *  answered. Tapping anywhere else closes it. The popup is nudged sideways to stay on screen. */
function AnswerDots({ list }: { list: AnswerRow[] }) {
  const [sel, setSel] = useState<string | null>(null);
  const root = useRef<HTMLSpanElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!sel) return;
    const close = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setSel(null); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [sel]);
  useLayoutEffect(() => {
    const t = tip.current;
    if (!t) return;
    t.style.translate = '-50% 0';
    const r = t.getBoundingClientRect();
    const pad = 8;
    const shift = r.left < pad ? pad - r.left : r.right > window.innerWidth - pad ? window.innerWidth - pad - r.right : 0;
    if (shift) t.style.translate = `calc(-50% + ${shift}px) 0`;
  }, [sel]);
  if (!list.length) return null;
  const right = list.filter((a) => a.correct).length;
  return (
    <span ref={root} role="group" aria-label={`Last ${list.length} answers: ${right} right, ${list.length - right} missed`} className="flex items-center justify-center" onPointerLeave={(e) => { if (e.pointerType === 'mouse') setSel(null); }}>
      {list.map((x) => (
        <span key={x.id} className="relative">
          <button
            type="button"
            aria-label={`${x.correct ? 'Right' : 'Missed'}, ${shortDate(x.at)}`}
            aria-expanded={sel === x.id}
            onPointerEnter={(e) => { if (e.pointerType === 'mouse') setSel(x.id); }}
            onFocus={() => setSel(x.id)}
            onBlur={() => setSel((v) => (v === x.id ? null : v))}
            onClick={() => setSel(x.id)}
            className="grid h-5 w-[14px] place-items-center rounded focus-visible:outline-2 focus-visible:outline-blue"
          >
            <span className={`h-2 w-2 rounded-full ${x.correct ? 'bg-primary' : 'bg-danger'} ${sel === x.id ? 'scale-150' : ''} transition-transform`} />
          </button>
          {sel === x.id ? (
            <span ref={tip} role="tooltip" style={{ translate: '-50% 0' }} className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-1 w-max max-w-[13rem] rounded-xl border border-border bg-surface px-2.5 py-1.5 text-left text-[11px] leading-snug shadow-lg">
              <b className={x.correct ? 'text-primary-dark' : 'text-danger-dark'}>{x.correct ? 'Right' : 'Missed'}</b>
              <span className="text-muted"> · {shortDate(x.at)}</span>
              {!x.correct && x.given ? <span className="block">You: <span lang="ja">{x.given}</span><br />Answer: <span lang="ja">{x.expected}</span></span> : null}
            </span>
          ) : null}
        </span>
      ))}
    </span>
  );
}

/** The proof for one skill: answers so far, last test, next review and what moves it up. */
function proof(f: FacetRow, now: number): string[] {
  const c = f.card;
  if (!c) return [f.notStarted ?? 'Not started yet.'];
  const lines: string[] = [];
  const total = c.correct + c.wrong;
  lines.push(total ? `${c.correct} right, ${c.wrong} missed in reviews${c.lastSeenAt ? `, last tested ${dayWord(c.lastSeenAt, now)}` : ''}.` : c.stage ? 'Learned in a lesson, not reviewed yet.' : 'In your reviews, waiting for its first test.');
  const due = c.dueAt <= now ? 'now' : dayWord(c.dueAt, now);
  if (c.stage >= 4) lines.push(`Next check ${due}. Get it right to keep it Mastered.`);
  else lines.push(`Next review ${due}. Get it right to reach ${STAGE_NAMES[Math.min(4, c.stage + 1)]}.`);
  return lines;
}

/** Stage chips for each skill of an item (Meaning, Reading, Writing...) with the overall level the charts show,
 *  why the overall is what it is, and a "Why these levels?" fold with the proof for each skill and how levels move. */
export function FacetProgress({ itemId, facets, overall, rule = 'average', now = Date.now() }: { itemId: string; facets: FacetRow[]; overall: Stage; rule?: 'average' | 'lowest'; now?: number }) {
  const answers = useItemAnswers(itemId) ?? [];
  const recent = (f: FacetRow) => answers.filter((a) => a.cardId === f.cardId).slice(-HISTORY);
  const active = facets.filter((f) => !f.off);
  const names = active.map((f) => f.label);
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
  const stageOf = (f: FacetRow) => f.card?.stage ?? 0;
  const weakest = active.length > 1 ? active.reduce((a, b) => (stageOf(b) < stageOf(a) ? b : a)) : undefined;
  const spread = weakest && active.some((f) => stageOf(f) > stageOf(weakest));
  return (
    <div className="space-y-2">
      <div className="grid gap-2 text-center" style={{ gridTemplateColumns: `repeat(${facets.length}, minmax(0, 1fr))` }}>
        {facets.map((f) => (
          <div key={f.label} className={`flex flex-col items-center gap-1 ${f.off ? 'opacity-60' : ''}`}>
            <span className="text-sm font-bold">{f.label}</span>
            <StageChip stage={f.card?.stage} />
            <AnswerDots list={recent(f)} />
            {f.off ? <span className="text-[11px] font-bold text-muted">off in Settings</span> : null}
          </div>
        ))}
      </div>
      <div className="flex items-center justify-center gap-2 text-sm font-bold text-muted">Overall <StageChip stage={overall} /></div>
      {active.length > 1 ? (
        <p className="text-center text-xs text-muted">
          {rule === 'average' ? `Overall is the average of ${list}.` : `Overall is the lowest of ${list}.`}
          {spread ? <> {weakest!.label} is the weakest, so practising it raises the overall most.</> : null}
        </p>
      ) : null}
      <details className="group rounded-xl bg-surface-2 px-3 py-2 text-sm">
        <summary className="cursor-pointer list-none text-center text-xs font-extrabold text-blue-dark [&::-webkit-details-marker]:hidden">
          Why these levels? <span aria-hidden className="inline-block transition-transform group-open:rotate-180">▾</span>
        </summary>
        <ul className="mt-2 space-y-2">
          {facets.map((f) => (
            <li key={f.label}>
              <p className="flex items-center gap-2 font-extrabold">{f.label} <StageChip stage={f.card?.stage} /></p>
              <p className="text-xs text-muted">Tests: {f.tests}.</p>
              {f.off ? <p className="text-xs text-muted">Writing questions are off in Settings, so this does not count now.</p> : proof(f, now).map((l) => <p key={l} className="text-xs">{l}</p>)}
            </li>
          ))}
        </ul>
        <div className="mt-3 border-t border-border pt-2 text-xs">
          <p className="font-extrabold">How a level moves</p>
          <p className="mt-1 flex flex-wrap items-center gap-1">
            {STAGE_NAMES.map((n, i) => (
              <span key={n} className="inline-flex items-center gap-1">
                {i ? <span className="text-muted">→</span> : null}
                <StageChip stage={i as Stage} />
              </span>
            ))}
          </p>
          <p className="mt-1 text-muted">
            Each right answer in a review moves a skill one step up and waits longer before the next check
            ({GAP.slice(1).map((g, i) => `${STAGE_NAMES[i + 1]} ${g}`).join(', ')}). A miss moves it only one step down and brings it back tomorrow. The dots are your last answers (oldest on the left,
            green right, red missed), from reviews, lessons, practice and games. Hover or tap a dot for details.
          </p>
        </div>
      </details>
    </div>
  );
}

