import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { makeRng } from '../../domain/rng';
import { buildLesson } from '../../domain/session';
import type { Exercise } from '../../domain/exercise';
import { checkAchievements, completeLesson } from '../../data/repo';
import { accuracyPasses, LESSON_PASS, lessonPassed } from '../../domain/lessonDone';
import { useDoneLessons, useSettings, useToday } from '../../data/queries';
import { Button } from '../../ui/Button';
import { SessionPlayer, type SessionStats } from './SessionPlayer';
import { BackButton, LoadingScreen, StudyScreen } from './StudyScreen';
import { useNextStep } from '../../app/useNextStep';
import { useSessionEnv } from './useSessionEnv';

export default function LessonPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const env = useSessionEnv();
  const nextStep = useNextStep();
  const settings = useSettings();
  const [now] = useState(() => Date.now());
  const today = useToday(now);
  const [override, setOverride] = useState(false);
  const [exercises, setExercises] = useState<Exercise[] | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false); // the last attempt left the next lesson locked
  const done = useDoneLessons();

  const lesson = env?.content.lessonById.get(id);
  // A lesson you have finished before, or are trying again, has nothing new in it for the daily limit.
  const held = !!lesson && lesson.newItemIds.length > 0 && !!today && today.waiting > 0 && !!done && !done.has(id) && attempt === 0 && !override && !exercises;
  const gated = !!lesson && !!today && !!done && !done.has(id) && attempt === 0 && today.newToday + lesson.newItemIds.length > settings.newPerDay && !override && !exercises;

  useEffect(() => {
    if (!env || !lesson || !today || !done || held || gated || exercises) return;
    try {
      const list = buildLesson(lesson, env.ctx, makeRng(Date.now()));
      if (list.length === 0) setError(true);
      else setExercises(list);
    } catch {
      setError(true);
    }
  }, [env, lesson, today, done, held, gated, exercises]);

  const onFinish = useCallback(
    async (s: SessionStats) => {
      if (!lesson) return;
      const before = done?.get(lesson.id);
      const res = await completeLesson(lesson, { accuracy: s.accuracy, perfect: s.perfect, combos: s.combos, answers: s.answers, alreadyDone: lessonPassed(before) }, Date.now());
      const extra = res.newAchievements.length ? res.newAchievements : await checkAchievements(Date.now()).catch(() => []);
      if (!lessonPassed(before) && !accuracyPasses(s.accuracy)) {
        setFailed(true);
        return { xp: res.xp, newAchievements: extra, title: 'Not quite yet', passed: false, failNote: `You need ${LESSON_PASS * 100}% to unlock the next lesson.` };
      }
      return { xp: res.xp, newAchievements: extra, title: 'Lesson complete!' };
    },
    [lesson, done],
  );

  const tryAgain = () => { setFailed(false); setExercises(null); setAttempt((a) => a + 1); };

  if (!env || !today || !done) return <LoadingScreen />;
  if (!lesson) return <StudyScreen emoji="🤔" title="Lesson not found" actions={<BackButton onClick={() => navigate('/learn')} label="Back to path" />} />;
  if (error) return <StudyScreen emoji="😕" title="Could not build this lesson" actions={<BackButton onClick={() => navigate('/learn')} label="Back to path" />} />;
  if (held) {
    return (
      <StudyScreen emoji="🔁" title="Reviews first" actions={
        <>
          {today.due ? <Button block onClick={() => navigate('/review/session')}>{`Review ${today.due}`}</Button> : null}
          <Button block variant="outline" onClick={() => setOverride(true)}>Continue anyway</Button>
          <BackButton onClick={() => navigate('/learn')} />
        </>
      }>
        {today.waiting} more {today.waiting === 1 ? 'review is' : 'reviews are'} waiting beyond today's limit. New lessons open again once you have caught up.
      </StudyScreen>
    );
  }
  if (gated) {
    return (
      <StudyScreen emoji="🛑" title="Daily new limit reached" actions={
        <>
          <Button block onClick={() => navigate('/review/session')}>Review instead</Button>
          <Button block variant="outline" onClick={() => setOverride(true)}>Continue anyway</Button>
          <BackButton onClick={() => navigate('/learn')} />
        </>
      }>
        Daily new limit reached: you have already met {today.newToday} new items today (limit {settings.newPerDay}). Review instead?
      </StudyScreen>
    );
  }
  if (!exercises) return <LoadingScreen />;
  const after = failed ? { onContinue: tryAgain, continueLabel: 'Try again', continueVariant: 'danger' as const }
    : { onContinue: () => navigate(nextStep?.to ?? '/learn'), continueLabel: nextStep?.label ?? 'Back to Learn', hideBackToLearn: !nextStep };
  return <SessionPlayer key={attempt} exercises={exercises} env={env} onFinish={onFinish} onQuit={() => navigate('/learn')} {...after} />;
}
