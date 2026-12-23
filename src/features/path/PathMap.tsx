import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import { ChartIcon } from '../../ui/ChartIcon';
import { useContent, type ContentIndex } from '../../content/load';
import type { Skill, Track } from '../../content/types';
import type { Card } from '../../domain/model';
import { skillStrength } from '../../domain/srs';
import { useCards, useDoneLessons, useToday } from '../../data/queries';
import { Button } from '../../ui/Button';
import { Card as Panel } from '../../ui/Card';
import { Modal } from '../../ui/Modal';
import { romaji } from '../../domain/romaji';
import { PathLine } from './PathLine';
import { lessonStates, nextLesson, trackComplete, type NodeState } from './unlock';

type TabId = 'kana' | 'n5' | 'n4' | 'grammar';
const TABS: { id: TabId; label: string }[] = [
  { id: 'kana', label: 'Kana' },
  { id: 'n5', label: 'N5' },
  { id: 'n4', label: 'N4' },
  { id: 'grammar', label: 'Grammar' },
];

/** One thing a lesson teaches: the path shows the Japanese, the info button adds romaji and English. Grammar has English only. */
interface Taught { en: string; ja?: string; roma?: string }

/** "South Korea, Korea" -> "South Korea": the first meaning, with its capitals. Commas inside brackets do not split. */
const firstMeaning = (meaning: string) => meaning.split(/[;,](?![^(]*\))/)[0]!.trim();

/** What a lesson teaches. Empty for practice lessons. */
function taught(content: ContentIndex, ids: string[]): Taught[] {
  return ids.flatMap((id): Taught[] => {
    const it = content.item(id);
    if (it?.kind === 'word') return [{ en: firstMeaning(it.data.meaning), ja: it.data.written, roma: romaji(it.data.reading) }];
    if (it?.kind === 'kanji') return [{ en: it.data.primaryMeaning || it.data.meanings[0] || '', ja: it.data.char, roma: romaji(it.data.quizReadings.slice(0, 2).join('・')) }];
    if (it?.kind === 'kana') return [{ en: '', ja: it.data.char, roma: it.data.romaji }];
    const g = content.grammarById.get(id);
    return g ? [{ en: g.meaning }] : [];
  });
}
const WIND = [0, 36, 56, 36, 0, -36, -56, -36];

/** How well this group is remembered (0-5). Tap for what it means. */
function StrengthBars({ value }: { value: number }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative -ml-1">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label={`Memory strength ${value} of 5. What is this?`}
        className="flex items-center gap-1.5 rounded-lg px-1 py-0.5 hover:bg-surface">
        <span className="text-[10px] font-extrabold uppercase tracking-wide text-muted">Memory</span>
        <span className="flex gap-1" aria-hidden>
          {[0, 1, 2, 3, 4].map((i) => <span key={i} className={`h-2 w-3.5 rounded-full ${i < value ? 'bg-primary' : 'bg-border'}`} />)}
        </span>
        <span className="text-xs font-extrabold text-muted">{value}/5</span>
      </button>
      {open ? (
        <p role="note" className="anim-fade-up absolute left-0 top-full z-20 mt-1 w-64 rounded-xl border-2 border-border bg-surface p-3 text-left text-xs font-semibold text-muted shadow-lg">
          How well you remember this group. It fills up as you get reviews right over days (1 day, 3 days, a week, a month)
          and drops one when lots of its reviews are waiting.
        </p>
      ) : null}
    </div>
  );
}

const nodeStyle: Record<NodeState, string> = {
  done: 'bg-primary border-primary-dark text-white',
  current: 'bg-primary border-primary-dark text-white h-20 w-20 text-3xl animate-pulse motion-reduce:animate-none',
  locked: 'bg-border border-border text-muted',
};

/** The Japanese a lesson teaches, beside its circle. Tap it for the romaji and the English. */
function LessonLabel({ items, right }: { items: Taught[]; right: boolean }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const shown = [...new Set(items.map((t) => t.ja))]; // 九 is taught twice, as kyuu and ku
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={`Romaji and meaning: ${shown.join('、')}`}
        className={`flex min-h-11 max-w-full items-center gap-1.5 rounded-lg py-1 hover:bg-surface-2 ${right ? 'text-left' : 'flex-row-reverse text-right'}`}>
        <span lang="ja" className="min-w-0 text-sm font-bold leading-tight text-text">{shown.map((ja) => <span key={ja} className="block truncate">{ja}</span>)}</span>
        <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" className="h-4 w-4 shrink-0 text-muted"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 7.6v.1" /></svg>
      </button>
      {/* In the page body: the circle's own box is shifted sideways, which would shift the sheet too. */}
      {open ? createPortal(
        <Modal open title="In this lesson" onClose={close} actions={<Button block variant="outline" onClick={close}>Close</Button>}>
          <ul className="divide-y-2 divide-border">
            {items.map((t, i) => (
              <li key={i} className="flex items-baseline justify-between gap-4 py-2">
                <span className="min-w-0"><span lang="ja" className="block text-lg font-extrabold text-text">{t.ja}</span>{t.roma}</span>
                {t.en ? <span className="max-w-[55%] text-right text-text">{t.en}</span> : null}
              </li>
            ))}
          </ul>
        </Modal>,
        document.body,
      ) : null}
    </>
  );
}

function Node({ id, title, items, state, perfect, offset, scrollTo }: { scrollTo: boolean; id: string; title: string; items: Taught[]; state: NodeState; perfect: boolean; offset: number }) {
  const icon = state === 'done' ? '✓' : state === 'current' ? '★' : '🔒';
  const base = `grid h-16 w-16 place-items-center rounded-full border-b-4 text-2xl font-extrabold ${nodeStyle[state]}`;
  const gold = state === 'done' && perfect ? ' !bg-warning !border-warning-dark' : '';
  const label = `${items.map((t) => t.en || t.roma).join(', ') || title}, ${state === 'done' ? 'completed' : state === 'current' ? 'start' : 'locked'}`;
  // Open the path at your next lesson instead of the top, so you don't scroll down every time.
  const ref = useRef<HTMLDivElement>(null);
  const isCurrent = state === 'current' && scrollTo;
  useEffect(() => {
    if (!isCurrent) return;
    const raf = requestAnimationFrame(() => ref.current?.scrollIntoView({ block: 'center' }));
    return () => cancelAnimationFrame(raf);
  }, [isCurrent]);
  return (
    <div ref={ref} style={{ transform: `translateX(${offset}px)` }} className="flex flex-col items-center">
      {state === 'current' && <span className="mb-1 rounded-lg border-2 border-border bg-surface px-2 py-0.5 text-xs font-extrabold uppercase text-primary-text">Start</span>}
      <div className="relative">
        {state === 'locked' ? (
          <span role="img" aria-label={label} data-path-stop={state} className={base}>{icon}</span>
        ) : (
          <Link to={`/lesson/${id}`} aria-label={label} data-path-stop={state} className={base + gold}>{icon}</Link>
        )}
        {/* Beside the circle, on the roomier side, so the line between lessons stays clear. */}
        <div style={{ maxWidth: 128 + Math.abs(offset) }} className={`absolute top-1/2 w-max -translate-y-1/2 text-xs leading-tight text-muted ${offset > 0 ? 'right-full mr-3 text-right' : 'left-full ml-3'}`}>
          {items.some((t) => t.ja) ? <LessonLabel items={items} right={offset <= 0} />
            : items.length ? items.map((t, i) => <span key={i} className="block font-bold text-text">{t.en}</span>) : title}
        </div>
      </div>
    </div>
  );
}

const SkillBlock = memo(function SkillBlock({ content, skill, track, states, done, strength, startIndex }: {
  content: ContentIndex;
  skill: Skill;
  track: Track;
  states: Map<string, NodeState>;
  done: Map<string, { perfect: boolean }>;
  strength: number;
  startIndex: number;
}) {
  const lessons = skill.lessonIds.map((id) => track.lessons.find((l) => l.id === id)).filter((l) => !!l);
  const doneCount = lessons.filter((l) => states.get(l.id) === 'done').length;
  const allDone = lessons.length > 0 && doneCount === lessons.length;
  // Only the group you're working on is open; the rest fold to one line until tapped.
  const hasCurrent = lessons.some((l) => states.get(l.id) === 'current');
  const [tapped, setTapped] = useState<boolean | null>(null);
  const open = tapped ?? hasCurrent;

  return (
    <section className={open ? 'mb-6' : 'mb-4'} aria-label={skill.title}>
      {/* The top row is the same open or folded, so the arrow stays put and only turns. */}
      <div data-path-stop={(open ? doneCount > 0 || hasCurrent : allDone) ? 'done' : 'locked'} className="rounded-2xl border-2 border-border bg-surface-2">
        <h3>
          <button type="button" onClick={() => setTapped(!open)} aria-expanded={open} className="flex min-h-12 w-full items-center gap-3 rounded-2xl px-4 py-1 text-left">
            <span className={`w-8 shrink-0 text-center text-sm font-extrabold ${allDone ? 'text-primary-text' : 'text-muted'}`}>
              {allDone ? <><span aria-hidden>✓</span><span className="sr-only">Completed</span></>
                : doneCount === 0 && !hasCurrent ? <><span aria-hidden>🔒</span><span className="sr-only">Not started</span></>
                : `${doneCount}/${lessons.length}`}
            </span>
            <span className="min-w-0 flex-1 truncate font-extrabold">{skill.title}</span>
            <span className="shrink-0 text-xs text-muted">{lessons.length} {lessons.length === 1 ? 'lesson' : 'lessons'}</span>
            <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round"
              className={`h-5 w-5 shrink-0 text-muted transition-transform motion-reduce:transition-none ${open ? 'rotate-90' : ''}`}><path d="m9 6 6 6-6 6" /></svg>
          </button>
        </h3>
        {open ? <div className="flex pb-2 pl-14 pr-4"><StrengthBars value={strength} /></div> : null}
      </div>
      {open ? (
        <div className="mt-4 flex flex-col items-center gap-8">
          {lessons.map((l, i) => (
            <Node key={l.id} id={l.id} title={l.title} items={taught(content, l.newItemIds)} state={states.get(l.id) ?? 'locked'} perfect={!!done.get(l.id)?.perfect} offset={WIND[(startIndex + i) % WIND.length]!} scrollTo={tapped === null} />
          ))}
        </div>
      ) : null}
    </section>
  );
});

export default function PathMap() {
  const content = useContent();
  const lessons = useDoneLessons();
  const cards = useCards();
  const now = useMemo(() => Date.now(), []);
  const today = useToday(now);
  const [params, setParams] = useSearchParams();
  const done = useMemo(() => lessons ?? new Map(), [lessons]);

  const defaultTab = useMemo<TabId>(() => {
    if (!content) return 'kana';
    const n = nextLesson(content, done);
    return n?.id.startsWith('lesson:n4') ? 'n4' : n?.id.startsWith('lesson:n5') ? 'n5' : n?.kind === 'grammar' ? 'grammar' : 'kana';
  }, [content, done]);
  const q = params.get('track');
  const tab: TabId = TABS.find((t) => t.id === q)?.id ?? defaultTab;

  const byItem = useMemo(() => {
    const m = new Map<string, Card[]>();
    for (const c of cards ?? []) {
      if (c.facet === 'write') continue; // path strength is about the lesson's quiz facets
      const a = m.get(c.itemId);
      if (a) a.push(c);
      else m.set(c.itemId, [c]);
    }
    return m;
  }, [cards]);

  const track: Track | null = content ? content[tab] : null;
  const states = useMemo(() => (track ? lessonStates(track, done) : new Map<string, NodeState>()), [track, done]);
  const strengths = useMemo(() => {
    const m = new Map<string, number>();
    if (!track) return m;
    for (const s of track.skills) {
      const cs = s.itemIds.flatMap((id) => byItem.get(id) ?? []);
      m.set(s.id, cs.length ? skillStrength(cs, s.itemIds.length, now) : 0);
    }
    return m;
  }, [track, byItem, now]);

  if (!content || !track) return <div className="p-4 text-muted">Loading…</div>;

  const startIndex = new Map<string, number>();
  let counter = 0;
  for (const u of track.units) for (const sid of u.skillIds) {
    startIndex.set(sid, counter);
    counter += track.skills.find((s) => s.id === sid)?.lessonIds.length ?? 0;
  }
  const complete = trackComplete(track, done);
  const due = today?.due ?? 0;

  return (
    <div className="mx-auto max-w-xl p-4 md:max-w-2xl lg:max-w-3xl lg:py-8">
      {due > 100 && (
        <Link to="/review/session" className="mb-4 block rounded-2xl border-2 border-warning-dark bg-warning/20 p-3 font-extrabold">
          Review first: {due} reviews are waiting. New lessons can wait.
        </Link>
      )}
      <div role="tablist" aria-label="Track" style={{ viewTransitionName: 'nd-tracks' }} className="glass sticky top-[max(0.5rem,env(safe-area-inset-top))] z-20 -mx-2 mb-4 flex gap-2 rounded-2xl border-2 border-border/60 p-1.5 shadow-[0_2px_12px_rgb(0_0_0/0.08)] md:top-(--float-top)">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setParams({ track: t.id }, { replace: true })}
            className={`min-h-11 flex-auto rounded-xl px-1 border-2 border-b-4 text-sm font-extrabold uppercase ${tab === t.id ? 'border-blue-dark bg-blue text-white' : 'border-border bg-surface text-text'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'kana' && (
        <div className="mb-4 grid grid-cols-2 gap-2 text-center text-sm font-extrabold">
          <Link to="/kana" className="flex items-center justify-center gap-1.5 rounded-xl border-2 border-border p-2"><ChartIcon className="h-4 w-4" />Kana chart</Link>
          <Link to="/kanji-chart" className="flex items-center justify-center gap-1.5 rounded-xl border-2 border-border p-2"><ChartIcon className="h-4 w-4" />Kanji chart</Link>
          <Link to="/kana/speed" className="rounded-xl border-2 border-border p-2">⚡ Speed tap</Link>
          <Link to="/kana/duel" className="rounded-xl border-2 border-border p-2">シツ Duel</Link>
        </div>
      )}

      {(tab === 'n5' || tab === 'n4') && (
        <div className="mb-4 text-center text-sm font-extrabold">
          <Link to="/kanji-chart" className="inline-flex items-center gap-1.5 rounded-xl border-2 border-border px-4 py-2"><ChartIcon className="h-4 w-4" />Kanji chart</Link>
        </div>
      )}

      <div className="relative isolate">
      <PathLine key={tab} states={states} />
      {track.units.map((u) => (
        <div key={u.id}>
          <h2 className="mb-3 mt-2 text-xl font-extrabold"><span className="bg-surface pr-2">{u.title}</span></h2>
          {u.skillIds.map((sid) => {
            const s = content.skillById.get(sid) ?? track.skills.find((x) => x.id === sid);
            if (!s) return null;
            return <SkillBlock key={sid} content={content} skill={s} track={track} states={states} done={done} strength={strengths.get(sid) ?? 0} startIndex={startIndex.get(sid) ?? 0} />;
          })}
        </div>
      ))}
      </div>

      {tab === 'n5' && (
        <Link to="/exam/n5" className="mb-4 flex items-center gap-3 rounded-2xl border-2 border-b-4 border-border bg-surface p-4 hover:bg-surface-2">
          <span aria-hidden className="text-3xl">📝</span>
          <span className="flex-1"><span className="block font-extrabold">N5 final review</span><span className="block text-sm text-muted">Timed practice exams like the real JLPT</span></span>
          <span aria-hidden className="text-xl font-extrabold text-muted">›</span>
        </Link>
      )}

      {(tab === 'n5' || tab === 'n4') && (
        <Panel className="mb-8 text-center">
          <div className="flex justify-center">
            {complete ? (
              <Link to={`/level-test/${tab}`} aria-label={`${tab.toUpperCase()} level test`} className="grid h-20 w-20 place-items-center rounded-full border-b-4 border-warning-dark bg-warning text-3xl">🏆</Link>
            ) : (
              <span role="img" aria-label="Level test, locked" className="grid h-20 w-20 place-items-center rounded-full bg-border text-3xl text-muted">🔒</span>
            )}
          </div>
          <p className="mt-2 font-extrabold">{tab.toUpperCase()} level test</p>
          <p className="text-sm text-muted">{complete ? 'Pass with 80% to earn 50 XP.' : 'Finish every lesson in this level to unlock it.'}</p>
        </Panel>
      )}
    </div>
  );
}
