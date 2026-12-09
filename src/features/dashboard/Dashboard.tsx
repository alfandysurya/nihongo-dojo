import { useStudyNow } from '../../ui/useStudyNow';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useContent } from '../../content/load';
import { checkStreakFreeze, saveSettings } from '../../data/repo';
import { useActivity, useAnswers, useBank, useCards, useItemResolver, useLessons, useSettings, useToday, useVocabOfDayHistory } from '../../data/queries';
import { addDays, DAY_MS, isoWeek, startOfStudyDay } from '../../domain/time';
import { useGotIt } from '../../app/gotIt';
import { GamesSection } from '../../ui/GamesSection';
import { HOME_SECTIONS, homeLayoutPref, type HomeSectionId } from '../../app/homeLayout';
import { HomeHeader, HomeLayoutEditor } from './HomeChrome';
import { Button } from '../../ui/Button';
import { BarChart } from '../../ui/BarChart';
import { Card } from '../../ui/Card';
import { Heatmap } from '../../ui/Heatmap';
import { ProgressBar, ProgressRing } from '../../ui/Progress';
import { VocabOfDayCard } from '../vocab/VocabOfDayCard';
import { nextLesson } from '../path/unlock';
import { accuracyByFacet, bankStats, bestStageByItem, computeCoverage, dailyXpMap, examPace, upcomingDue, weakestCards, weeklyRecap, type Acc } from './stats';

const pct = (a: Acc) => (a.total ? Math.round((a.right / a.total) * 100) : null);
// Phone order is the source order of the cards; lg+ resets it and places cards by column.
const ORD = [
  'order-1 lg:order-none anim-fade-up [animation-delay:0ms]', 'order-2 lg:order-none anim-fade-up [animation-delay:50ms]', 'order-3 lg:order-none anim-fade-up [animation-delay:100ms]', 'order-4 lg:order-none anim-fade-up [animation-delay:150ms]', 'order-5 lg:order-none anim-fade-up [animation-delay:200ms]', 'order-6 lg:order-none anim-fade-up [animation-delay:250ms]', 'order-7 lg:order-none anim-fade-up [animation-delay:300ms]',
  'order-8 lg:order-none anim-fade-up [animation-delay:350ms]', 'order-9 lg:order-none anim-fade-up [animation-delay:400ms]', 'order-10 lg:order-none anim-fade-up [animation-delay:450ms]', 'order-11 lg:order-none anim-fade-up [animation-delay:500ms]', 'order-12 lg:order-none anim-fade-up [animation-delay:550ms]', 'order-13 lg:order-none anim-fade-up [animation-delay:600ms]',
];
const Title = ({ children }: { children: React.ReactNode }) => <h2 className="mb-2 text-base font-extrabold">{children}</h2>;

export default function Dashboard() {
  const navigate = useNavigate();
  const content = useContent();
  const settings = useSettings();
  const cards = useCards();
  const lessons = useLessons();
  const activity = useActivity();
  const vocab = useVocabOfDayHistory();
  const bank = useBank();
  const resolve = useItemResolver();
  const now = useStudyNow();
  const answers = useAnswers(now - 30 * DAY_MS);
  const today = useToday(now);
  const [saved, setSaved] = useState(false);

  // Streak freeze toast.
  useEffect(() => {
    let off = false;
    let t: ReturnType<typeof setTimeout> | undefined;
    checkStreakFreeze(now).then((r) => {
      if (r && !off) { setSaved(true); t = setTimeout(() => setSaved(false), 5000); }
    }).catch(() => undefined);
    return () => { off = true; if (t) clearTimeout(t); };
  }, [now]);

  const date = today?.date;
  // Weekly recap: decided once, on the first render with data in a new ISO week.
  const recapDecided = useRef(false);
  const [recapOpen, setRecapOpen] = useState(false);
  useEffect(() => {
    if (recapDecided.current || !date || !activity) return;
    recapDecided.current = true;
    const week = isoWeek(date);
    if (settings.lastRecapWeek !== week) {
      setRecapOpen(true);
      void saveSettings({ lastRecapWeek: week });
    }
  }, [date, activity, settings.lastRecapWeek]);

  const best = useMemo(() => bestStageByItem(cards ?? []), [cards]);
  const coverage = useMemo(() => (content ? computeCoverage(content, best) : []), [content, best]);
  const xpMap = useMemo(() => dailyXpMap(activity ?? [], vocab ?? []), [activity, vocab]);
  const itemsMap = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of activity ?? []) m.set(r.date, (m.get(r.date) ?? 0) + r.answered);
    return m;
  }, [activity]);
  const recap = useMemo(() => (date && activity ? weeklyRecap(activity, xpMap, date) : null), [activity, xpMap, date]);
  const bars = useMemo(() => {
    if (!date) return [];
    return Array.from({ length: 30 }, (_, i) => {
      const d = addDays(date, i - 29);
      return { label: d.slice(5), value: xpMap.get(d) ?? 0, highlight: d === date };
    });
  }, [xpMap, date]);
  const acc7 = useMemo(() => accuracyByFacet(answers ?? [], now, 7), [answers, now]);
  const acc30 = useMemo(() => accuracyByFacet(answers ?? [], now, 30), [answers, now]);
  const gotIt = useGotIt();
  const layout = homeLayoutPref.use();
  const [editing, setEditing] = useState(false);
  const weak = useMemo(() => weakestCards(answers ?? [], now, 30, 10, gotIt), [answers, now, gotIt]);
  const upcoming = useMemo(() => upcomingDue(cards ?? [], startOfStudyDay(now)), [cards, now]);
  const bstats = useMemo(() => bankStats(bank?.length ?? 0, cards ?? [], now), [bank, cards, now]);
  const next = useMemo(() => (content && lessons ? nextLesson(content, lessons) : null), [content, lessons]);

  const nothingYet = settings && !settings.placementDone && cards !== undefined && cards.length === 0;
  const due = today?.due ?? 0;
  const goalRatio = today ? Math.min(1, today.xp / Math.max(1, today.goal)) : 0;

  const startFromA = async () => {
    await saveSettings({ placementDone: true });
    const first = content?.kana.lessons[0];
    navigate(first ? `/lesson/${first.id}` : '/learn');
  };

  const remaining = coverage.filter((c) => c.key !== 'hira' && c.key !== 'kata').reduce((n, c) => n + c.total - c.learned, 0);
  const pace = settings.examDate && date ? examPace(settings.examDate, date, remaining, activity ?? []) : null;
  const maxUp = Math.max(1, ...upcoming);
  const dayNames = date ? upcoming.map((_, i) => (i === 0 ? 'Today' : i === 1 ? 'Tmrw' : addDays(date, i).slice(5))) : [];

  const sections: Record<HomeSectionId, ReactNode> = {
    goal: (
      <Card>
        <div className="flex items-center gap-4 lg:gap-6">
          <ProgressRing value={goalRatio} size={84} color={today?.goalMet ? 'var(--color-warning)' : 'var(--color-primary)'}>
            <span aria-label={`${today?.xp ?? 0} of ${today?.goal ?? 0} XP`}>{today?.xp ?? 0}/{today?.goal ?? settings.goal}</span>
          </ProgressRing>
          <div className="flex-1">
            <div className="text-lg font-extrabold">{today?.goalMet ? 'Daily goal met!' : 'Daily goal'}</div>
            <div className="text-sm text-muted">Streak <b className="text-text">🔥 {today?.streak ?? 0}</b> {today?.streak === 1 ? 'day' : 'days'}</div>
          </div>
        </div>
        <div className="mt-4 grid gap-2 lg:grid-cols-2">
          <Button block disabled={due === 0} onClick={() => navigate('/review/session')}>{due ? `Review ${due}` : 'Nothing due'}</Button>
          {next ? (
            <Button block variant="blue" onClick={() => navigate(`/lesson/${next.id}`)}>Continue learning</Button>
          ) : (
            <Button block variant="blue" onClick={() => navigate('/learn')}>Open the path</Button>
          )}
        </div>
        {due > 100 && <p className="mt-2 text-center text-sm font-bold text-danger">Lots of reviews waiting. Clear some before new lessons.</p>}
      </Card>
    ),
    games: <GamesSection />,
    vocab: <VocabOfDayCard />,
    coverage: (
      <Card>
        <Title>Coverage</Title>
        <div className="space-y-2 lg:grid lg:grid-cols-2 lg:gap-x-8 lg:gap-y-3 lg:space-y-0">
          {coverage.map((c) => (
            <div key={c.key}>
              <div className="mb-1 flex justify-between text-sm"><span className="font-bold">{c.label}</span><span className="text-muted">{c.learned}/{c.total} ({c.total ? Math.round((c.learned / c.total) * 100) : 0}%)</span></div>
              <ProgressBar value={c.total ? c.learned / c.total : 0} label={`${c.label} learned`} />
            </div>
          ))}
        </div>
        <div className="mt-3 flex gap-4 text-sm font-bold">
          <Link to="/kana" className="text-blue">Kana chart</Link>
          <Link to="/achievements" className="text-blue">Achievements</Link>
        </div>
      </Card>
    ),
    activity: (
      <Card>
        <Title>Activity</Title>
        {date && <Heatmap values={itemsMap} endDate={date} />}
      </Card>
    ),
    xp: (
      <Card>
        <Title>XP, last 30 days</Title>
        <BarChart data={bars} goal={settings.goal} label="XP per day, last 30 days" unit=" XP" />
      </Card>
    ),
    bank: (
      <Card>
        <div className="flex items-center justify-between"><Title>My bank</Title><Link to="/bank" className="text-sm font-bold text-blue">Open</Link></div>
        <div className="grid grid-cols-3 text-center">
          <Stat n={bstats.items} label="Items" /><Stat n={bstats.learned} label="Learned" /><Stat n={bstats.due} label="Due" />
        </div>
      </Card>
    ),
    accuracy: (
      <Card>
        <Title>Accuracy</Title>
        <div className="grid grid-cols-2 gap-3 text-center">
          {([['Meaning', 'meaning'], ['Reading', 'reading']] as const).map(([label, k]) => (
            <div key={k} className="rounded-xl bg-surface-2 p-3">
              <div className="text-sm font-bold text-muted">{label}</div>
              <div className="text-sm">7 days <b className="text-lg">{pct(acc7[k]) ?? '–'}{pct(acc7[k]) !== null && '%'}</b></div>
              <div className="text-sm">30 days <b className="text-lg">{pct(acc30[k]) ?? '–'}{pct(acc30[k]) !== null && '%'}</b></div>
            </div>
          ))}
        </div>
      </Card>
    ),
    // Only shown while something is giving you trouble; "I got it" in practice takes an item off until you miss it again.
    weak: weak.length > 0 ? (
      <Card>
        <Title>Weakest items</Title>
        <p className="-mt-1 mb-2 text-xs font-semibold text-muted">What you've missed lately. Practise them and tap "I got it" once each one sticks.</p>
          <>
            <ol className="space-y-1">
              {weak.map((w) => {
                const it = resolve?.(w.itemId);
                const label = it?.kind === 'kana' ? it.data.char : it?.kind === 'kanji' ? it.data.char : it?.kind === 'word' ? it.data.written : w.itemId;
                const mean = it?.kind === 'kanji' ? it.data.primaryMeaning : it?.kind === 'word' ? it.data.meaning : it?.kind === 'kana' ? it.data.romaji : '';
                const to = w.itemId.startsWith('kanji:') ? `/kanji/${encodeURIComponent(w.itemId.slice(6))}` : w.itemId.startsWith('word:') ? `/word/${encodeURIComponent(w.itemId)}` : null;
                const inner = (<><span lang="ja" className="w-20 truncate text-lg">{label}</span><span className="flex-1 truncate text-sm text-muted">{mean} ({w.facet})</span><span className="text-sm font-bold text-danger">{w.wrong}×</span></>);
                return <li key={w.cardId}>{to ? <Link to={to} className="flex items-center gap-2">{inner}</Link> : <div className="flex items-center gap-2">{inner}</div>}</li>;
              })}
            </ol>
            <Button block className="mt-3" variant="secondary" onClick={() => navigate(`/review/session?cards=${encodeURIComponent(weak.map((w) => w.cardId).join(','))}`)}>Practice these</Button>
          </>
      </Card>
    ) : null,
    upcoming: (
      <Card>
        <Title>Upcoming reviews</Title>
        <div className="flex h-24 items-end gap-1" role="img" aria-label={`Reviews due over the next 7 days: ${upcoming.join(', ')}`}>
          {upcoming.map((n, i) => (
            <div key={i} className="flex flex-1 flex-col items-center justify-end gap-1">
              <span className="text-xs font-bold">{n}</span>
              <div className="w-full rounded-t-md bg-blue" style={{ height: `${Math.max(n ? 4 : 2, (n / maxUp) * 56)}px`, opacity: n ? 1 : 0.3 }} />
            </div>
          ))}
        </div>
        <div className="mt-1 flex gap-1 text-center text-[10px] text-muted">{dayNames.map((d, i) => <span key={i} className="flex-1">{d}</span>)}</div>
      </Card>
    ),
    exam: settings.examDate && pace ? (
        <Card>
          <Title>Exam countdown</Title>
          {pace.daysLeft < 0 ? <p className="text-sm text-muted">The exam date has passed. Update it in Settings.</p> : (
            <>
              <div className="text-3xl font-extrabold">{pace.daysLeft} <span className="text-base text-muted">days to go</span></div>
              <p className={`mt-1 text-sm font-bold ${pace.onPace ? 'text-primary-text' : 'text-danger'}`}>
                {pace.onPace ? 'On pace.' : 'Behind pace.'} {pace.remaining} items left; you need {pace.perDayNeeded.toFixed(1)}/day and are learning {pace.perDayNow.toFixed(1)}/day.
              </p>
            </>
          )}
        </Card>
    ) : null,
  };
  const visible = layout.order.filter((id) => !layout.hidden.includes(id) && sections[id]);
  const col = (c: 'main' | 'side') => visible.filter((id) => HOME_SECTIONS.find((h) => h.id === id)?.col === c);

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4 p-4 md:max-w-3xl lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-6 lg:px-2 lg:py-8">
      <HomeHeader className="order-first lg:col-span-2" onCustomize={() => setEditing(true)} />
      {saved && <div role="status" className={`${ORD[0]} lg:col-span-2 rounded-2xl border-2 border-warning-dark bg-warning/20 p-3 text-center font-extrabold`}>🔥 Streak saved! A freeze covered your missed day.</div>}

      {nothingYet && (
        <Card className={`${ORD[1]} lg:col-span-2 border-primary text-center`}>
          <h2 className="text-xl font-extrabold">Welcome to Nihongo Dojo</h2>
          <p className="my-2 text-muted">Already know some kana? Take a quick placement check. Otherwise start from <span lang="ja">あ</span>.</p>
          <div className="grid gap-2">
            <Button onClick={() => navigate('/kana/placement')}>Kana placement check</Button>
            <Button variant="outline" onClick={startFromA}>Start from あ</Button>
          </div>
        </Card>
      )}

      {recapOpen && recap && (
        <Card className={`${ORD[2]} lg:col-span-2 border-blue`}>
          <div className="flex items-start justify-between">
            <Title>Last week ({recap.week})</Title>
            <button className="text-sm font-bold text-muted" onClick={() => setRecapOpen(false)} aria-label="Dismiss recap">✕</button>
          </div>
          <ul className="space-y-1 text-sm">
            <li><b>{recap.xp} XP</b> <Delta now={recap.xp} prev={recap.prevXp} /></li>
            <li><b>{recap.newItems} new items</b> <Delta now={recap.newItems} prev={recap.prevNewItems} /></li>
            <li><b>{recap.accuracy === null ? 'no answers' : `${Math.round(recap.accuracy * 100)}% accuracy`}</b>
              {recap.accuracy !== null && recap.prevAccuracy !== null && <Delta now={Math.round(recap.accuracy * 100)} prev={Math.round(recap.prevAccuracy * 100)} suffix="%" />}</li>
          </ul>
        </Card>
      )}

      {/* Your sections, in your order. Phones: one column; wide screens: main and side columns, each in your order. */}
      {(['main', 'side'] as const).map((c) => (
        <div key={c} className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-4">
          {col(c).map((id) => (
            <div key={id} className="min-w-0 anim-fade-up order-(--o) lg:order-none" style={{ '--o': 10 + visible.indexOf(id), animationDelay: `${Math.min(visible.indexOf(id), 10) * 50}ms` } as CSSProperties}>
              {sections[id]}
            </div>
          ))}
        </div>
      ))}
      <button type="button" onClick={() => setEditing(true)} className="order-last mx-auto rounded-full px-4 py-2 text-sm font-extrabold text-blue hover:bg-blue/10 lg:col-span-2">✏️ Customize Home</button>
      <HomeLayoutEditor open={editing} onClose={() => setEditing(false)} available={(id) => !!sections[id]} />
    </div>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return <div><div className="text-2xl font-extrabold">{n}</div><div className="text-xs text-muted">{label}</div></div>;
}

function Delta({ now, prev, suffix = '' }: { now: number; prev: number; suffix?: string }) {
  const d = now - prev;
  return <span className={`text-xs font-bold ${d >= 0 ? 'text-primary-text' : 'text-danger'}`}>({d >= 0 ? '+' : ''}{d}{suffix} vs week before)</span>;
}
