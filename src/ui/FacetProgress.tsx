import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useItemAnswers } from '../data/queries';
import type { AnswerRow, Card, Stage } from '../domain/model';
import { DAY_MS, startOfStudyDay } from '../domain/time';
import { POINTS, levelProgress, levelTop, pointsOf } from '../domain/points';
import { NOT_SCHEDULED } from '../domain/srs';
import { STAGE_NAMES, StageChip, stageColor } from './StageChip';

export type FacetCard = Pick<Card, 'stage' | 'correct' | 'wrong' | 'lastSeenAt' | 'dueAt' | 'points' | 'lastDelta' | 'lastShield'>;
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

const HISTORY = 6;
const shortDate = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

const SRC: Record<NonNullable<AnswerRow['src']>, string> = { review: 'Review', lesson: 'Lesson', practice: 'Practice' };
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

/** Skill points for one skill: a bar that fills inside the current level (e.g. Familiar 140 / 200), the latest change at
 *  its end (+100 green, −30 red, "Shielded" when the level shield caught a miss). Hover (desktop) or tap (phone) the
 *  bar for the last answers: right or missed, date, where, what you typed on a miss, and the points each one moved.
 *  Tapping anywhere else closes it. The popup is nudged sideways to stay on screen. */
function SkillBar({ card, list }: { card: FacetCard | undefined; list: AnswerRow[] }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);
  useLayoutEffect(() => {
    const t = tip.current;
    if (!t) return;
    t.style.translate = '-50% 0';
    const r = t.getBoundingClientRect();
    const pad = 8;
    const shift = r.left < pad ? pad - r.left : r.right > window.innerWidth - pad ? window.innerWidth - pad - r.right : 0;
    if (shift) t.style.translate = `calc(-50% + ${shift}px) 0`;
  }, [open]);
  if (!card || card.stage === 0) return null;
  const stage = card.stage;
  const pts = pointsOf(card);
  const { ratio } = levelProgress(card);
  const top = stage >= 4 ? POINTS.max : levelTop(stage) + 1;
  const d = card.lastDelta;
  const tag = card.lastShield ? { text: 'Shielded', cls: 'text-blue-dark' } : d === undefined || d === 0 ? null : { text: signed(d), cls: d > 0 ? 'text-primary-dark' : 'text-danger-dark' };
  return (
    <div ref={root} className="relative w-full max-w-[9rem]" onPointerLeave={(e) => { if (e.pointerType === 'mouse') setOpen(false); }}>
      <button
        type="button"
        aria-label={`${STAGE_NAMES[stage]}, ${pts} of ${top} skill points${tag ? `, latest ${tag.text}` : ''}. Show recent answers`}
        aria-expanded={open}
        onPointerEnter={(e) => { if (e.pointerType === 'mouse') setOpen(true); }}
        onClick={() => setOpen(true)}
        onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}
        className="block w-full rounded-lg px-1 py-0.5 focus-visible:outline-2 focus-visible:outline-blue"
      >
        <span className="flex items-center gap-1.5">
          <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2" style={{ boxShadow: 'inset 0 0 0 1px var(--color-border)' }}>
            <span className="block h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${Math.max(4, Math.round(ratio * 100))}%`, background: stageColor(stage) }} />
          </span>
          {tag ? <span className={`text-[11px] font-extrabold tabular-nums ${tag.cls}`}>{tag.text}</span> : null}
        </span>
        <span className="mt-0.5 block text-[10px] font-bold tabular-nums text-muted">{pts} / {top}</span>
      </button>
      {open ? (
        <div ref={tip} role="tooltip" style={{ translate: '-50% 0' }} className="pointer-events-none absolute top-full left-1/2 z-30 mt-1 w-max max-w-[15rem] rounded-xl border border-border bg-surface px-2.5 py-1.5 text-left text-[11px] leading-snug shadow-lg">
          <p className="font-extrabold">{STAGE_NAMES[stage]} · {pts} / {top} points</p>
          {list.length ? (
            <ul className="mt-1 space-y-1">
              {[...list].reverse().map((x) => (
                <li key={x.id}>
                  <b className={x.correct ? 'text-primary-dark' : 'text-danger-dark'}>{x.correct ? 'Right' : 'Missed'}</b>
                  <span className="text-muted"> · {shortDate(x.at)}{x.src ? ` · ${SRC[x.src]}` : ''}</span>
                  {x.shield ? <b className="text-blue-dark"> · Shielded</b> : x.delta ? <b className={x.delta > 0 ? 'text-primary-dark' : 'text-danger-dark'}> · {signed(x.delta)}</b> : null}
                  {!x.correct && x.given ? <span className="block">You: <span lang="ja">{x.given}</span> · Answer: <span lang="ja">{x.expected}</span></span> : null}
                </li>
              ))}
            </ul>
          ) : <p className="text-muted">No answers yet.</p>}
        </div>
      ) : null}
    </div>
  );
}

/** The proof for one skill: answers so far, last test, next review and what moves it up. */
function proof(f: FacetRow, now: number): string[] {
  const c = f.card;
  if (!c) return [f.notStarted ?? 'Not started yet.'];
  if (c.dueAt === NOT_SCHEDULED) return ['Not learned yet. It joins your reviews when you finish its lesson.'];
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
            <SkillBar card={f.card} list={recent(f)} />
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
            Each skill has a points bar: 100 points per level (Learning 0, Familiar 100, Strong 200, Mastered 300 to 400). A right answer in a
            review adds 100, one level up, and waits longer before the next check ({GAP.slice(1).map((g, i) => `${STAGE_NAMES[i + 1]} ${g}`).join(', ')}).
            A miss takes 30 points and brings it back tomorrow. The level shield stops a miss at the bottom of your level: only a second miss in a
            row drops the level. Right answers in lessons, practice and games add 10 (up to 30 a day) but never move the level. Hover or tap a bar for
            your last answers. <Link to="/guide" className="font-bold text-blue-dark underline">Full guide</Link>
          </p>
        </div>
      </details>
    </div>
  );
}

