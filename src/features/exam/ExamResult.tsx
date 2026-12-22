import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useContent } from '../../content/load';
import { ACHIEVEMENTS } from '../../domain/achievements';
import { answeredRomaji, bandOf, scorePart, TYPE_INFO, type Band, type ExamQuestion, type Picks } from '../../domain/exam';
import { Banner } from '../../ui/Banner';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { ProgressBar } from '../../ui/Progress';
import { PassageText, StemText } from './ExamText';
import { findWord } from './exams';

const BAND: Record<Band, { title: string; box: string }> = {
  'on-track': { title: 'On track', box: 'border-primary bg-success-bg' },
  close: { title: 'Close', box: 'border-warning-dark bg-warning/20' },
  'not-yet': { title: 'Not yet', box: 'border-danger bg-danger-bg' },
};

/** Score, weakest question types and every answer of a finished part. */
export function ExamResult({ title, questions, picks, xp, newAchievements = [], saveFailed, onDone }: { title: string; questions: ExamQuestion[]; picks: Picks; xp?: number; newAchievements?: string[]; saveFailed?: boolean; onDone: () => void }) {
  const navigate = useNavigate();
  const content = useContent();
  const score = useMemo(() => scorePart(questions, picks), [questions, picks]);
  const band = BAND[bandOf(score.right, score.total)];
  const missed = useMemo(() => {
    if (!content) return [];
    return [...new Set(questions.filter((q, i) => picks[i] !== q.answer).map((q) => q.grammar ?? (q.word ? findWord(content, q.word)?.id : undefined)).filter((id): id is string => !!id))];
  }, [content, questions, picks]);

  return (
    <div className="mx-auto flex h-dvh max-w-md flex-col bg-surface md:max-w-none">
      <main className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-[max(1rem,env(safe-area-inset-top))] md:pt-8">
        <div className="mx-auto max-w-2xl space-y-3">
          <h1 className="text-xl font-extrabold">{title}</h1>
          <div className={`rounded-2xl border-2 p-4 ${band.box}`}>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-2xl font-extrabold">{score.right} of {score.total}</span>
              <span className="font-extrabold">{band.title}</span>
            </div>
            <p className="text-sm font-semibold">An estimate for this part only. The real test does not publish how answers become points.</p>
          </div>
          {saveFailed ? <Banner kind="error" title="Could not save your score" /> : null}
          {newAchievements.map((id) => {
            const a = ACHIEVEMENTS.find((x) => x.id === id);
            return <Banner key={id} kind="info" title={`${a?.icon ?? '🏆'} ${a?.title ?? id}`}>{a?.description ?? 'New achievement unlocked'}</Banner>;
          })}
          <Card className="space-y-3">
            <h2 className="font-extrabold">By question type</h2>
            {score.byType.map((t) => (
              <div key={t.type}>
                <div className="mb-1 flex justify-between text-sm font-bold"><span>{TYPE_INFO[t.type].label}</span><span>{t.right} of {t.total}</span></div>
                <ProgressBar value={t.right / t.total} label={TYPE_INFO[t.type].label} />
              </div>
            ))}
            {xp !== undefined ? <p className="text-sm font-extrabold text-warning-dark">+{xp} XP</p> : null}
          </Card>
          <h2 className="pt-2 font-extrabold">Answers</h2>
          <ol className="space-y-3">
            {questions.map((q, i) => <AnswerRow key={i} n={i + 1} q={q} pick={picks[i] ?? null} />)}
          </ol>
        </div>
      </main>
      <footer className="border-t-2 border-border px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-2xl flex-col gap-2">
          {missed.length ? <Button block onClick={() => navigate(`/review/session?${new URLSearchParams(missed.map((id) => ['item', id]))}`)}>Practice your mistakes</Button> : null}
          <Button block variant={missed.length ? 'outline' : 'primary'} onClick={onDone}>Done</Button>
        </div>
      </footer>
    </div>
  );
}

function OptionText({ q, i }: { q: ExamQuestion; i: number }) {
  const text = q.options[i]!;
  // Spelling options are made-up look-alikes, and the sentence above already gives the reading.
  const r = q.type === 'spelling' ? '' : q.optionsR[i];
  const en = q.optionsEn?.[i];
  return <><span lang="ja" className="font-extrabold">{text}</span>{r ? <span className="text-sm text-muted"> ({r})</span> : null}{en ? <span className="block text-sm">{en}</span> : null}</>;
}

function AnswerRow({ n, q, pick }: { n: number; q: ExamQuestion; pick: number | null }) {
  const right = pick === q.answer;
  return (
    <li className={`rounded-2xl border-2 p-3 ${right ? 'border-border' : 'border-danger'}`}>
      <p className="text-sm font-extrabold text-muted">{n}. <span className={right ? 'text-primary-text' : 'text-danger-dark'}>{right ? '✓ Right' : pick === null ? 'Not answered' : '✕ Wrong'}</span></p>
      <p className="text-lg font-bold leading-loose"><StemText q={q} answered /></p>
      <p className="text-sm text-muted">{answeredRomaji(q)}</p>
      <p className="text-sm font-semibold">{q.en}</p>
      {!right || q.type === 'paraphrase' || (q.passage && q.type !== 'text') ? (
        <div className="mt-2 border-t-2 border-border pt-2 text-[15px]">
          <p>Answer: <OptionText q={q} i={q.answer} /></p>
          {pick !== null && !right ? <p>You picked: <OptionText q={q} i={pick} /></p> : null}
        </div>
      ) : null}
      {q.passage && q.type !== 'text' ? (
        <details className="mt-2">
          <summary className="min-h-9 cursor-pointer text-sm font-extrabold text-blue-dark">Show the text</summary>
          <PassageText passage={q.passage} withRomaji withEnglish />
        </details>
      ) : null}
    </li>
  );
}
