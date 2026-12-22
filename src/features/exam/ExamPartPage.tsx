import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { examLast, examRomajiPref, examRuns, setRun, type ExamRun } from '../../app/examPref';
import { saveExamPart } from '../../data/repo';
import { clock, examPartKey, parseStem, scorePart, stemRomaji, TYPE_INFO, type ExamPartId, type ExamQuestion, type PartInfo } from '../../domain/exam';
import { romaji } from '../../domain/romaji';
import { Button } from '../../ui/Button';
import { ChoiceTile } from '../../ui/ChoiceTile';
import { goBack } from '../../ui/goBack';
import { Modal } from '../../ui/Modal';
import { ProgressBar } from '../../ui/Progress';
import { BackButton, StudyScreen } from '../lesson/StudyScreen';
import { ExamResult } from './ExamResult';
import { examQuestions, partInfo } from './exams';

export default function ExamPartPage() {
  const { level = '', exam = '', part = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const info = level === 'n5' ? partInfo(level, part) : undefined;
  const questions = useMemo(() => (level === 'n5' && info ? examQuestions(level, Number(exam), info.id) : null), [level, exam, info]);
  const key = examPartKey('n5', Number(exam), part as ExamPartId);
  const last = examLast.use()[key];
  const [earned, setEarned] = useState<{ xp?: number; newAchievements?: string[]; failed?: boolean }>({});
  const [empty, setEmpty] = useState(false);
  // Back to the exam page this part was opened from, still on the same exam.
  const home = useCallback(() => goBack(navigate, `/exam/${level}?exam=${exam}`), [navigate, level, exam]);

  const finish = useCallback((run: ExamRun) => {
    if (!questions) return;
    const answered = run.picks.filter((p) => p !== null).length;
    // Nothing answered: no score, no XP, and the last real try stays.
    if (!answered) { setRun(key, null); setEmpty(true); return; }
    const s = scorePart(questions, run.picks);
    examLast.set({ ...examLast.get(), [key]: run.picks });
    setRun(key, null);
    setParams({ result: '' }, { replace: true });
    saveExamPart(key, s.right, s.total, answered, Date.now())
      .then((r) => setEarned(r), () => setEarned({ failed: true }));
  }, [questions, key, setParams]);

  if (!info || !questions) return <StudyScreen emoji="🤔" title="This part is not ready yet" actions={<BackButton onClick={() => navigate('/learn')} label="Back to Learn" />} />;
  if (empty) return <StudyScreen emoji="📝" title="No questions answered" actions={<BackButton onClick={home} />}>This try was not saved.</StudyScreen>;
  if (params.has('result')) {
    if (!last) return <StudyScreen emoji="🤔" title="No answers on this device" actions={<BackButton onClick={home} />} />;
    return <ExamResult title={`N5 exam ${exam}: ${info.title.toLowerCase()}`} questions={questions} picks={last} xp={earned.xp} newAchievements={earned.newAchievements} saveFailed={earned.failed} onDone={home} />;
  }
  return <ExamPlayer key={key} runKey={key} info={info} questions={questions} onFinish={finish} onQuit={home} />;
}

function ExamPlayer({ runKey, info, questions, onFinish, onQuit }: { runKey: string; info: PartInfo; questions: ExamQuestion[]; onFinish: (run: ExamRun) => void; onQuit: () => void }) {
  // Closing the app does not stop the clock: the run is saved with its start time and picked up where it was.
  const [run, setRunState] = useState<ExamRun>(() => {
    const saved = examRuns.get()[runKey];
    return saved && saved.picks.length === questions.length ? saved : { startedAt: Date.now(), picks: questions.map(() => null), index: 0 };
  });
  const [now, setNow] = useState(() => Date.now());
  const [overview, setOverview] = useState(false);
  const [confirmQuit, setConfirmQuit] = useState(false);
  const withRomaji = examRomajiPref.use();
  const done = useRef(false);
  const mainRef = useRef<HTMLElement>(null);
  const left = info.minutes * 60 - (now - run.startedAt) / 1000;

  useEffect(() => { if (!done.current) setRun(runKey, run); }, [runKey, run]);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);
  // Stable, because the clock re-renders twice a second and Modal moves focus whenever onClose changes.
  const closeQuit = useCallback(() => setConfirmQuit(false), []);
  const end = useCallback(() => {
    if (done.current) return;
    done.current = true;
    onFinish(run);
  }, [onFinish, run]);
  const timeUp = left <= 0;
  useEffect(() => { if (timeUp) end(); }, [timeUp, end]);

  const { index, picks } = run;
  const q = questions[index]!;
  const pick = picks[index] ?? null;
  const unanswered = picks.filter((p) => p === null).length;
  const go = useCallback((i: number) => { setRunState((r) => ({ ...r, index: i })); setOverview(false); mainRef.current?.scrollTo?.(0, 0); }, []);
  const choose = useCallback((o: number) => setRunState((r) => ({ ...r, picks: r.picks.map((p, i) => (i === r.index ? o : p)) })), []);
  // After the last question comes the overview, where skipped questions wait.
  const next = useCallback(() => (index + 1 < questions.length ? go(index + 1) : setOverview(true)), [index, questions.length, go]);

  useEffect(() => {
    if (overview || confirmQuit) return;
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= 4) choose(n - 1);
      else if (e.key === 'Enter' && !e.repeat && pick !== null && !(e.target instanceof HTMLButtonElement)) next();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [overview, confirmQuit, choose, next, pick]);

  return (
    <div className="mx-auto flex h-dvh max-w-md flex-col bg-surface md:max-w-none">
      <header className="mx-auto w-full max-w-2xl px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))] md:px-6 md:pt-8">
        <div className="flex items-center justify-between gap-2">
          <button type="button" aria-label="Quit this part" onClick={() => setConfirmQuit(true)} className="grid h-10 w-10 place-items-center rounded-xl text-2xl font-extrabold text-muted hover:bg-surface-2 focus-visible:outline-3 focus-visible:outline-blue">✕</button>
          {overview ? <span className="text-sm font-extrabold text-muted">All questions</span> : (
            <button type="button" onClick={() => setOverview(true)} className="min-h-10 rounded-xl px-2 text-sm font-extrabold text-muted hover:bg-surface-2">Question {index + 1} of {questions.length}</button>
          )}
          <span role="timer" className={`rounded-full border-2 px-3 py-1 text-sm font-extrabold tabular-nums ${left <= 60 ? 'border-danger text-danger-dark' : 'border-border text-text'}`}>{clock(left)}</span>
        </div>
        <div className="mt-1"><ProgressBar value={(questions.length - unanswered) / questions.length} color="var(--color-blue)" label="Questions answered" /></div>
      </header>

      <main ref={mainRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-2 md:px-6 md:py-6">
        <div className="mx-auto h-full max-w-2xl">
          {overview ? (
            <div className="space-y-4">
              <h1 className="text-xl font-extrabold">{unanswered ? `${unanswered} not answered yet` : 'All questions answered'}</h1>
              <p className="text-sm font-semibold text-muted">Tap a number to go back to it.</p>
              <div className="grid grid-cols-5 gap-2 md:grid-cols-7">
                {picks.map((p, i) => (
                  <button key={i} type="button" onClick={() => go(i)} aria-label={`Question ${i + 1}, ${p === null ? 'not answered' : 'answered'}`} className={`min-h-12 rounded-xl border-2 border-b-4 font-extrabold ${p === null ? 'border-warning-dark bg-surface text-text' : 'border-blue bg-blue/10 text-text'}`}>{i + 1}</button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex min-h-full flex-col gap-4">
              <h1 className="text-lg font-extrabold">{TYPE_INFO[q.type].ask}</h1>
              <div className="rounded-2xl border-2 border-border bg-surface-2 px-4 py-6 text-center">
                <p className="text-2xl font-bold leading-loose"><StemText q={q} /></p>
                {withRomaji ? <p className="text-sm font-semibold text-muted">{stemRomaji(q)}</p> : null}
              </div>
              <div className="mt-auto grid gap-3 md:grid-cols-2" role="group" aria-label="Answers">
                {q.options.map((o, i) => (
                  <ChoiceTile key={i} index={i + 1} state={pick === i ? 'selected' : 'idle'} onClick={() => choose(i)}>
                    <span lang="ja" className={q.optionsR ? 'block text-lg leading-snug' : 'text-2xl'}>{o}</span>
                    {withRomaji && q.type !== 'spelling' ? <span className="block text-sm font-semibold text-muted">{q.optionsR?.[i] ?? romaji(o)}</span> : null}
                  </ChoiceTile>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>

      <footer className="border-t-2 border-border bg-surface px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-6 md:pt-5">
        <div className="mx-auto max-w-2xl">
          {overview ? <Button block onClick={end}>Finish and see results</Button> : (
            <>
              <Button block disabled={pick === null} onClick={next}>Next</Button>
              <button type="button" onClick={next} className={`mx-auto block min-h-9 text-sm font-extrabold text-muted hover:text-text ${pick === null ? '' : 'invisible'}`}>Skip for now</button>
            </>
          )}
        </div>
      </footer>

      <Modal
        open={confirmQuit}
        title="Leave this part?"
        onClose={closeQuit}
        actions={
          <>
            <Button block onClick={closeQuit}>Keep going</Button>
            <Button block variant="outline" onClick={onQuit}>Leave, clock keeps running</Button>
            <Button block variant="danger" onClick={() => { done.current = true; setRun(runKey, null); onQuit(); }}>Stop and drop my answers</Button>
          </>
        }
      >
        Like the real test, this part cannot be paused.
      </Modal>
    </div>
  );
}

/** The sentence with its underlined word or gap. `answered` shows the word in kanji with its reading, and fills the gap. */
export function StemText({ q, answered = false }: { q: ExamQuestion; answered?: boolean }) {
  const { before, target, after } = parseStem(q.ja);
  const mark = 'underline decoration-blue decoration-[3px] underline-offset-8';
  return (
    <span lang="ja" className="break-keep">
      {before}
      {target === 'gap' ? (answered ? <span className={mark}>{q.options[q.answer]}</span> : <span aria-label="gap" className="mx-1 inline-block w-16 border-b-[3px] border-blue align-baseline" />)
        : target ? <span className={mark}>{answered ? `${target.written}（${target.reading}）` : q.type === 'kanji' ? target.written : target.reading}</span> : null}
      {after}
    </span>
  );
}
