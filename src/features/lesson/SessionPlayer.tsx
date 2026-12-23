import { useVisibleViewport } from '../../ui/useVisibleViewport';
import { play } from '../../ui/sound';
import { MuteButton } from '../../ui/MuteButton';
import { autoSpeak, spokenReading, stopSpeaking } from '../../ui/speak';
import { useNavigate } from 'react-router-dom';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react';
import type { AnswerNote, Exercise, ExerciseResult } from '../../domain/exercise';
import { romaji } from '../../domain/romaji';
import { sentenceKana } from '../../domain/grammar';
import { QuizModeContext } from '../../app/furiganaPref';
import { ACHIEVEMENTS } from '../../domain/achievements';
import { countCombos } from '../../domain/xp';
import type { AnswerInput } from '../../data/repo';
import { Banner } from '../../ui/Banner';
import { Button } from '../../ui/Button';
import { RatingButtons } from '../../ui/RatingButtons';
import { Modal } from '../../ui/Modal';
import { Confetti } from '../../ui/Confetti';
import { ProgressBar } from '../../ui/Progress';
import { StayHere } from '../../ui/StayLink';
import { useToast } from '../../ui/Toast';
import { exerciseRegistry } from './exerciseRegistry';
import type { ExerciseEnv, ExerciseHandle, ExerciseViewProps } from './exercises/types';

export interface SessionStats {
  total: number; // first-try counted answers
  right: number;
  accuracy: number; // 0..1 (1 when nothing was graded)
  perfect: boolean;
  combos: number;
  answers: AnswerInput[];
}

export interface FinishInfo {
  xp?: number;
  newAchievements?: string[];
  passed?: boolean;
  /** What `passed: false` says on the summary (default: the level test's line). */
  failNote?: string;
  title?: string;
  extra?: ReactNode;
}

export interface SessionPlayerProps {
  exercises: Exercise[];
  env: ExerciseEnv;
  /** Fires once per card per session, on its first (graded) answer. */
  onAnswer?: (ex: Exercise, r: ExerciseResult, ms: number) => void;
  /** Fires on the first try of every question, also when a card is asked more than once. */
  onFirstTry?: (ex: Exercise, correct: boolean) => void;
  /** Called when the last exercise is done; may save data. Its result fills the summary. */
  onFinish: (stats: SessionStats) => Promise<FinishInfo | void> | FinishInfo | void;
  onQuit: () => void;
  onContinue: () => void;
  continueLabel?: string;
  continueVariant?: 'primary' | 'danger';
  summaryTitle?: string;
  /** Live note under the summary stats (review: "N more due"). */
  summaryNote?: ReactNode;
  /** A function gets the number of questions left, missed ones that come back included. */
  headerRight?: ReactNode | ((left: number) => ReactNode);
  /** Text of the quit dialog, when answers are saved as you go. */
  quitNote?: string;
  /** Re-ask missed exercises once at the end (default true). */
  requeueMissed?: boolean;
  /** After a wrong typed answer, type the correct one before moving on (practice). */
  retypeWrong?: boolean;
  /** More buttons on the summary, under the main one (e.g. "Other decks"). */
  summaryActions?: ReactNode;
  /** Seconds to answer each question; running out counts as wrong. Off when unset. */
  timeLimit?: number;
  /** Reviews only: itemId to offer a self rating for once this exercise has been answered (null = none). */
  rateAfterAnswer?: (ex: Exercise) => string | null;
  /** The summary's "Back to Learn" link is redundant when the main button already goes there. */
  hideBackToLearn?: boolean;
}

type Phase = 'question' | 'feedback' | 'soft' | 'retype' | 'summary';
const TYPED = new Set(['reading', 'meaning', 'romaji', 'listen-type']);
const REQUEUE_SUFFIX = '~r';
const SOFT_TEXT = { 'soft-other': 'That is another reading of this kanji, but we want the one used here.', 'soft-near': 'Almost: check the long vowel or double consonant.' } as const;
const CHEERS = ['Nice!', 'Correct!', 'Great job!', 'Awesome!'];
const hasKana = (s: string) => /[぀-ヿ]/.test(s);
const hasJa = (s: string) => /[぀-ヿ一-鿿]/.test(s);

export function SessionPlayer({ exercises, env, onAnswer, onFirstTry, onFinish, onQuit, onContinue, continueLabel = 'Continue', continueVariant, summaryTitle, summaryNote, headerRight, quitNote = 'Your progress in this session will be lost.', requeueMissed = true, retypeWrong = false, summaryActions, timeLimit, rateAfterAnswer, hideBackToLearn }: SessionPlayerProps) {
  const [queue, setQueue] = useState<Exercise[]>(exercises);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>('question');
  const [attempt, setAttempt] = useState(0);
  const [last, setLast] = useState<ExerciseResult | null>(null);
  const [canCheck, setCanCheck] = useState(false);
  const [confirmQuit, setConfirmQuit] = useState(false);
  const [info, setInfo] = useState<FinishInfo | null>(null);
  const [stats, setStats] = useState<SessionStats | null>(null);
  const [finishError, setFinishError] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [softHint, setSoftHint] = useState<NonNullable<ExerciseResult['soft']> | null>(null);
  const [secsLeft, setSecsLeft] = useState(0);
  const viewport = useVisibleViewport();
  const { show: showToast, node: toastNode } = useToast();

  const handle = useRef<ExerciseHandle | null>(null);
  const counted = useRef(new Set<string>());
  const firstTry = useRef<boolean[]>([]);
  const answers = useRef<AnswerInput[]>([]);
  const softUsed = useRef(false);
  const startedAt = useRef(Date.now());
  const mainRef = useRef<HTMLElement>(null);
  const phaseRef = useRef<Phase>('question');
  phaseRef.current = phase;

  const ex = queue[index];

  const finish = useCallback(async () => {
    const ft = firstTry.current;
    const right = ft.filter(Boolean).length;
    const s: SessionStats = { total: ft.length, right, accuracy: ft.length ? right / ft.length : 1, perfect: ft.length > 0 && right === ft.length, combos: countCombos(ft), answers: answers.current };
    setStats(s);
    setPhase('summary');
    play('complete');
    try {
      setInfo((await onFinish(s)) ?? {});
    } catch {
      setFinishError(true);
      setInfo({});
    }
  }, [onFinish]);

  const next = useCallback(() => {
    stopSpeaking();
    if (index + 1 < queue.length) {
      setIndex(index + 1);
      setPhase('question');
      setAttempt(0);
      setLast(null);
      setCanCheck(false);
      setTimedOut(false);
      setSoftHint(null);
      softUsed.current = false;
      startedAt.current = Date.now();
    } else {
      void finish();
    }
  }, [index, queue.length, finish]);

  const handleResult = useCallback(
    (r0: ExerciseResult) => {
      if (!ex) return;
      if (ex.type === 'intro' || ex.type === 'grammar-intro' || ex.type === 'match') {
        next();
        return;
      }
      let r = r0;
      // Typing the right answer after a miss: no grading, just practice. Right moves on; wrong clears for another go.
      if (phaseRef.current === 'retype') {
        if (r.correct) { play('correct'); next(); }
        else { play('wrong'); setAttempt((a) => a + 1); setCanCheck(false); }
        return;
      }
      // "So close": the hint shows and the answer box stays open, so you fix it and press Enter again.
      if (r.soft && !softUsed.current && !r.correct) {
        softUsed.current = true;
        setSoftHint(r.soft);
        return;
      }
      setSoftHint(null);
      if (r.soft) r = { ...r, soft: undefined };
      const isRequeue = ex.key.endsWith(REQUEUE_SUFFIX);
      if (!isRequeue) onFirstTry?.(ex, r.correct);
      if (ex.cardId && !isRequeue) {
        // Accuracy, perfect and combos count every first-try exercise answer.
        firstTry.current.push(r.correct);
        const ms = Date.now() - startedAt.current;
        // Only the first answer per card per session is logged and may change its SRS stage.
        if (!counted.current.has(ex.cardId)) {
          counted.current.add(ex.cardId);
          answers.current.push({ cardId: ex.cardId, correct: r.correct, given: r.given, expected: r.expected, ms });
          onAnswer?.(ex, r, ms);
        }
        if (r.correct) {
          let run = 0;
          for (let i = firstTry.current.length - 1; i >= 0 && firstTry.current[i]; i--) run++;
          if (run % 5 === 0) showToast(`${run} in a row! +2 XP`);
          if (run % 5 === 0) setTimeout(() => play('combo'), 250);
        }
      }
      play(r.correct ? 'correct' : 'wrong');
      // Say the reading that is on screen: what you typed when right, the correct answer shown when wrong.
      // A question about one of the kanji's words (大きい) shows that word's reading in the note: say that, not the kanji's.
      const noteReading = 'note' in ex ? ex.note?.reading : undefined;
      const shown = 'sentence' in ex ? sentenceKana(ex.sentence) : readingFacet(ex) && hasKana(r.correct ? r.given : r.expected) ? (r.correct ? r.given : r.expected) : noteReading || spokenReading(env.getItem(ex.itemId));
      autoSpeak(shown, 350);
      if (!r.correct && requeueMissed && !isRequeue) setQueue((q) => [...q, { ...ex, key: ex.key + REQUEUE_SUFFIX }]);
      setLast(r);
      if (!r.correct && retypeWrong && TYPED.has(ex.type)) {
        setAttempt((a) => a + 1);
        setCanCheck(false);
        setPhase('retype');
        return;
      }
      blurAnswer();
      setPhase('feedback');
    },
    [ex, env, next, onAnswer, onFirstTry, requeueMissed, retypeWrong, showToast],
  );

  const primary = useCallback(() => {
    const p = phaseRef.current;
    if (p === 'question' || p === 'retype') handle.current?.check();
    else if (p === 'soft') {
      setAttempt((a) => a + 1);
      setPhase('question');
      setLast(null);
      setCanCheck(false);
    } else if (p === 'feedback') next();
  }, [next]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.repeat || e.defaultPrevented || confirmQuit) return;
      const p = phaseRef.current;
      if (p === 'summary') return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'BUTTON' || t.tagName === 'A')) return; // native activation
      if ((p === 'question' || p === 'retype') && t?.tagName === 'INPUT') return; // the input handles it
      e.preventDefault();
      primary();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [primary, confirmQuit]);

  // Leaving the question (feedback, "So close", next): drop focus from the answer box first, so iOS closes the keyboard
  // cleanly instead of keeping a disabled, focused input (which left the page panned and untappable).
  useEffect(() => {
    if (phase !== 'question' && phase !== 'retype') blurAnswer();
  }, [phase]);

  // Every question starts at its top, however far down the last one was.
  useLayoutEffect(() => { if (mainRef.current) mainRef.current.scrollTop = 0; }, [index]);

  // The result panel takes room from the options: bring your pick, then the right answer, back into view.
  useLayoutEffect(() => {
    if (phase !== 'feedback') return;
    for (const state of ['wrong', 'correct']) mainRef.current?.querySelector(`[data-state="${state}"]`)?.scrollIntoView?.({ block: 'nearest' });
  }, [phase]);

  // Timed mode: a countdown for each question (restarts after "So close"). Running out counts as a wrong answer.
  const timed = !!timeLimit && phase === 'question' && !!ex && ex.type !== 'intro' && ex.type !== 'grammar-intro' && ex.type !== 'match';
  useEffect(() => {
    if (!timed || !ex || !timeLimit) return;
    const end = Date.now() + timeLimit * 1000;
    setSecsLeft(timeLimit);
    const id = setInterval(() => {
      const left = Math.ceil((end - Date.now()) / 1000);
      setSecsLeft(Math.max(0, left));
      if (Date.now() >= end && phaseRef.current === 'question') {
        clearInterval(id);
        setTimedOut(true);
        handleResult({ correct: false, given: '', expected: expectedFor(ex, env) });
      }
    }, 200);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timed, ex?.key, attempt]);

  const View = useMemo(() => (ex ? (exerciseRegistry[ex.type] as ComponentType<ExerciseViewProps>) : null), [ex]);

  if (phase === 'summary') {
    return <Summary stats={stats} info={info} error={finishError} title={summaryTitle} note={summaryNote} continueLabel={continueLabel} continueVariant={continueVariant} onContinue={onContinue} actions={summaryActions} hideBack={hideBackToLearn} />;
  }
  if (!ex || !View) return null;

  const isIntro = ex.type === 'intro' || ex.type === 'grammar-intro';
  const isMatch = ex.type === 'match';
  // The intro card carries its own rating dropdown in the kanji header; answered questions get the rating bar in the footer, above the result (in the flow, so it never covers the answer).
  const ratingItem = phase === 'feedback' && ex.type !== 'intro' ? rateAfterAnswer?.(ex) ?? null : null;
  const progress = index / queue.length;
  const headerNode = typeof headerRight === 'function' ? headerRight(queue.length - index - (phase === 'feedback' || phase === 'retype' ? 1 : 0)) : headerRight;
  const expectedText = last?.expected ?? '';
  const note = ex.type === 'choice' || ex.type === 'listen-choice' || ex.type === 'listen-type' ? ex.note ?? itemNote(env.getItem(ex.itemId), expectedText)
    : ex.type === 'grammar-fill' ? itemNote(env.getItem(ex.itemId), expectedText) : null;
  const why = 'why' in ex ? ex.why : undefined;
  const buttonLabel = phase === 'question' || phase === 'retype' ? (isIntro ? 'Continue' : 'Check') : phase === 'soft' ? 'Try again' : 'Continue';

  return (
    <div style={viewport} className="mx-auto flex h-dvh max-w-md flex-col bg-surface md:max-w-none">
      <header className="flex items-center gap-3 px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))] md:mx-auto md:w-full md:max-w-[45rem] md:px-6 md:pt-8">
        <button type="button" aria-label="Quit session" onClick={() => setConfirmQuit(true)} className="grid h-10 w-10 place-items-center rounded-xl text-2xl font-extrabold text-muted hover:bg-surface-2 focus-visible:outline-3 focus-visible:outline-blue">
          ✕
        </button>
        <div className="flex-1">
          <ProgressBar value={progress} label="Session progress" />
        </div>
        {headerNode ? <div className="text-sm font-extrabold text-muted">{headerNode}</div> : null}
        <MuteButton />
        {timeLimit ? (
          <div role="timer" aria-label={`${secsLeft} seconds left`} className={`grid h-10 min-w-12 place-items-center rounded-full border-2 px-2 text-sm font-extrabold tabular-nums ${timed && secsLeft <= 3 ? 'border-danger text-danger anim-pop' : 'border-border text-muted'}`}>
            ⏱ {timed ? secsLeft : '–'}
          </div>
        ) : null}
      </header>
      {timeLimit ? (
        <div className="mx-4 h-1.5 overflow-hidden rounded-full bg-border md:mx-auto md:w-full md:max-w-[42rem]" aria-hidden>
          {timed ? <div key={`${ex.key}:${attempt}`} className="timer-bar h-full rounded-full bg-warning" style={{ animationDuration: `${timeLimit}s` }} /> : null}
        </div>
      ) : null}

      <main ref={mainRef} className={`min-h-0 flex-1 overflow-y-auto px-4 py-2 md:px-6 md:py-6`}>
        <div className="mx-auto h-full max-w-2xl">
          <div key={ex.key} className="anim-ex-in h-full">
          <StayHere.Provider value><QuizModeContext.Provider value={!isIntro}>
            <View key={`${ex.key}:${attempt}`} exercise={ex} locked={phase === 'feedback' || phase === 'soft'} env={env} onResult={handleResult} onCanCheck={setCanCheck} handle={handle} />
          </QuizModeContext.Provider></StayHere.Provider>
          </div>
        </div>
      </main>

      {!isMatch ? (
        <footer className="relative border-t-2 border-border bg-surface px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-6 md:pb-[max(1.5rem,env(safe-area-inset-bottom))] md:pt-5">
          <div className="mx-auto max-w-2xl space-y-2 md:space-y-3">
          {ratingItem ? (
            <RatingButtons key={ex.key} itemId={ratingItem} scope={ex.facet === 'write' ? 'write' : 'quiz'} facet={ex.facet ?? undefined} fresh />
          ) : null}
          {phase === 'feedback' && last ? (
            last.correct ? (
              <div className="anim-pop"><Banner compact kind="success" title={CHEERS[index % CHEERS.length]}>{note ? <NoteLine note={note} /> : why ? <span className="text-text">{why}</span> : null}</Banner></div>
            ) : (
              <div className="anim-slide-up"><Banner compact kind="error" title={timedOut ? "Time's up! Correct answer:" : 'Correct answer:'}>
                <span lang={hasJa(expectedText) ? 'ja' : undefined} className="text-base font-extrabold">{expectedText}</span>
                {readingFacet(ex) && hasKana(expectedText) ? <span className="ml-2 text-sm font-semibold">({romaji(expectedText)})</span> : null}
                <AlsoAccepted ex={ex} shown={expectedText} />
                {last.expectedRomaji && note?.ja !== expectedText ? <span className="ml-2 text-sm font-semibold">({last.expectedRomaji})</span> : null}
                {note ? <NoteLine note={note} shown={expectedText} /> : null}
                {why ? <span className="block text-text">{why}</span> : null}
              </Banner></div>
            )
          ) : null}
          {phase === 'retype' && last ? (
            <div className="anim-slide-up"><Banner compact kind="error" title={timedOut ? "Time's up! Correct answer:" : 'Correct answer:'}>
              <span lang={hasJa(expectedText) ? 'ja' : undefined} className="text-base font-extrabold">{expectedText}</span>
              {readingFacet(ex) && hasKana(expectedText) ? <span className="ml-2 text-sm font-semibold">({romaji(expectedText)})</span> : null}
              <AlsoAccepted ex={ex} shown={expectedText} />
              <span className="block text-sm font-semibold">Type it once to remember it.</span>
            </Banner></div>
          ) : null}
          {phase === 'question' && softHint ? <div className="anim-slide-up"><Banner kind="hint" title="So close! Fix it and press Enter.">{SOFT_TEXT[softHint]}</Banner></div> : null}
          <Button block variant={phase === 'feedback' && last && !last.correct ? 'danger' : phase === 'soft' ? 'warning' : 'primary'} className="md:ml-auto md:block md:w-auto md:min-w-56" disabled={(phase === 'question' || phase === 'retype') && !canCheck} onClick={primary}>
            {buttonLabel}
          </Button>
          {phase === 'retype' ? <button type="button" onClick={next} className="mx-auto block text-sm font-extrabold text-muted hover:text-text md:mr-0">Skip</button> : null}
          </div>
        </footer>
      ) : (
        <div className="pb-[max(1rem,env(safe-area-inset-bottom))] md:pb-6" />
      )}

      {toastNode}
      <Modal
        open={confirmQuit}
        title="Quit this session?"
        onClose={() => setConfirmQuit(false)}
        actions={
          <>
            <Button block onClick={() => setConfirmQuit(false)}>Keep going</Button>
            <Button block variant="danger" onClick={onQuit}>Quit</Button>
          </>
        }
      >
        {quitNote}
      </Modal>
    </div>
  );
}

/** What a choice question's item is, to learn it with the result: written form, hiragana, meaning. */
function itemNote(item: ReturnType<ExerciseEnv['getItem']>, answer: string): AnswerNote | null {
  if (!item) return null;
  if (item.kind === 'word') return { ja: item.data.written, reading: item.data.reading, en: item.data.meanings[0] ?? item.data.meaning };
  // A reading question's answer is the reading to show (会 · あう), not the course's usual one.
  if (item.kind === 'kanji') return { ja: item.data.char, reading: hasKana(answer) && !hasJa(answer.replace(/[぀-ヿ]/g, '')) ? answer : spokenReading(item), en: item.data.primaryMeaning || item.data.meanings[0] };
  return null; // kana: the question and options already show the character and its romaji
}

/** 教会 · きょうかい (kyōkai) · church */
function NoteLine({ note, shown }: { note: AnswerNote; shown?: string }) {
  // Each fact once: skip what the banner already shows, the reading when the word is kana, a meaning that only repeats the romaji.
  const reading = note.reading && note.reading !== note.ja ? note.reading : '';
  const ro = romaji(reading || note.ja);
  const roTag = <span className="text-sm text-muted">({ro})</span>;
  const kanaOnly = !reading && hasKana(note.ja);
  const extra: ReactNode[] = [];
  if (reading && reading !== shown) extra.push(<span key="r"><span lang="ja">{reading}</span> {roTag}</span>);
  else if ((reading || kanaOnly) && (reading || note.ja) === shown) extra.push(<span key="r">{roTag}</span>);
  const en = note.en && note.en !== shown && note.en.toLowerCase() !== ro.toLowerCase() ? note.en : '';
  if (en) extra.push(<span key="en">{en}</span>);
  if (!extra.length) return null; // nothing new to learn here
  const parts: ReactNode[] = note.ja !== shown ? [<span key="ja"><span lang="ja" className="font-extrabold">{note.ja}</span>{kanaOnly ? <> {roTag}</> : null}</span>, ...extra] : extra;
  return <span className={`${shown ? 'block' : ''} font-semibold text-text`}>{parts.flatMap((p, i) => (i ? [' · ', p] : [p]))}</span>;
}

/** The answer to show when time runs out. */
function expectedFor(ex: Exercise, env: ExerciseEnv): string {
  if ('accepted' in ex && ex.accepted.length) return ex.accepted[0]!;
  if (ex.type === 'choice' || ex.type === 'listen-choice') return ex.options[ex.answer] ?? '';
  const item = env.getItem(ex.itemId);
  if (ex.type === 'romaji' && item?.kind === 'kana') return item.data.romaji;
  return '';
}

/** True when the answer shown is a kana reading (a listening choice answers with the written form instead). */
/** Typed reading questions with several right answers: list the others, each with its own romaji. */
function AlsoAccepted({ ex, shown }: { ex: Exercise; shown: string }) {
  if (ex.type !== 'reading') return null;
  const rest = ex.accepted.filter((r) => r !== shown);
  if (!rest.length) return null;
  return (
    <span className="block text-sm font-semibold">
      Also right: {rest.map((r, i) => (
        <span key={r}>{i ? ', ' : ''}<span lang="ja">{r}</span> ({romaji(r)})</span>
      ))}
    </span>
  );
}

function readingFacet(ex: Exercise): boolean {
  return ex.facet === 'reading' && ex.type !== 'listen-choice';
}

function blurAnswer() {
  const a = document.activeElement as HTMLElement | null;
  if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA')) a.blur();
}

function Summary({ stats, info, error, title, note, continueLabel, continueVariant, onContinue, actions, hideBack }: { stats: SessionStats | null; info: FinishInfo | null; error: boolean; title?: string; note?: ReactNode; continueLabel: string; continueVariant?: 'primary' | 'danger'; onContinue: () => void; actions?: ReactNode; hideBack?: boolean }) {
  const navigate = useNavigate();
  const pct = stats ? Math.round(stats.accuracy * 100) : 0;
  const heading = info?.title ?? title ?? 'Session complete!';
  return (
    <div className="mx-auto flex h-dvh max-w-md flex-col bg-surface px-4 md:max-w-none md:px-6 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
      {info && info.passed !== false && pct >= 60 ? <Confetti count={stats?.perfect ? 70 : 40} /> : null}
      <main className="mx-auto flex w-full flex-1 flex-col items-center justify-center gap-5 overflow-y-auto text-center md:max-w-xl md:gap-6">
        <div className="anim-bounce-in text-6xl" aria-hidden>{info?.passed === false ? '💪' : '🎉'}</div>
        <h1 className="anim-fade-up text-3xl font-extrabold">{heading}</h1>
        {!info ? <p className="font-bold text-muted">Saving…</p> : null}
        {error ? <Banner kind="error" title="Could not save your progress" /> : null}
        {stats?.perfect ? <span className="anim-pop rounded-full bg-warning px-4 py-1 text-base font-extrabold text-text">⭐ Perfect!</span> : null}
        <div className="flex w-full justify-center gap-3 *:min-w-0 *:flex-1 *:max-w-[calc(50%-0.375rem)]">
          {info?.xp !== undefined ? (
            <div className="anim-pop rounded-2xl border-2 border-warning-dark bg-warning/20 p-3 [animation-delay:150ms]">
              <div className="text-xs font-extrabold uppercase text-warning-dark">XP earned</div>
              <div className="text-3xl font-extrabold"><CountUp to={info.xp} prefix="+" /></div>
            </div>
          ) : null}
          <div className="anim-pop rounded-2xl border-2 border-primary bg-success-bg p-3 [animation-delay:300ms]">
            <div className="text-xs font-extrabold uppercase text-primary-text">Accuracy</div>
            <div className="text-3xl font-extrabold"><CountUp to={pct} suffix="%" /></div>
          </div>
        </div>
        {stats && stats.combos > 0 ? <p className="font-bold text-secondary-dark">{stats.combos} combo bonus{stats.combos > 1 ? 'es' : ''}</p> : null}
        {info?.passed !== undefined ? <Banner kind={info.passed ? 'success' : 'info'} title={info.passed ? 'Level test passed!' : info.failNote ?? 'Not quite yet: you need 80% to pass.'} /> : null}
        {info?.newAchievements?.length ? (
          <div className="anim-fade-up w-full space-y-2 [animation-delay:450ms]">
            {info.newAchievements.map((id) => {
              const a = ACHIEVEMENTS.find((x) => x.id === id);
              return <Banner key={id} kind="info" title={`${a?.icon ?? '🏆'} ${a?.title ?? id}`}>{a?.description ?? 'New achievement unlocked'}</Banner>;
            })}
          </div>
        ) : null}
        {info?.extra}
        {note ? <p className="font-bold text-muted">{note}</p> : null}
      </main>
      <div className="flex w-full flex-col gap-2 md:mx-auto md:max-w-xl">
        <Button block variant={continueVariant} disabled={!info} onClick={onContinue}>{continueLabel}</Button>
        {actions}
        {hideBack ? null : <button type="button" disabled={!info} onClick={() => navigate('/learn')} className="mx-auto block py-1 text-sm font-extrabold text-muted hover:text-text disabled:opacity-50">Back to Learn</button>}
      </div>
    </div>
  );
}

/** Counts up from 0 to `to` over ~0.8s (jumps straight there with reduced motion). */
function CountUp({ to, prefix = '', suffix = '' }: { to: number; prefix?: string; suffix?: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setN(to); return; }
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 800);
      setN(Math.round(to * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  // Screen readers (and tests) get the final value; the rolling number is decoration.
  return <><span className="sr-only">{`${prefix}${to}${suffix}`}</span><span aria-hidden>{`${prefix}${n}${suffix}`}</span></>;
}
