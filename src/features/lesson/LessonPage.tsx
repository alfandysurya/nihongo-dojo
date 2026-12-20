import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { makeRng } from '../../domain/rng';
import { buildLesson } from '../../domain/session';
import type { Exercise } from '../../domain/exercise';
import { checkAchievements, completeLesson } from '../../data/repo';
import { useSettings, useToday } from '../../data/queries';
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

  const lesson = env?.content.lessonById.get(id);
  const gated = !!lesson && !!today && today.newToday + lesson.newItemIds.length > settings.newPerDay && !override && !exercises;

  useEffect(() => {
    if (!env || !lesson || !today || gated || exercises) return;
    try {
      const list = buildLesson(lesson, env.ctx, makeRng(Date.now()));
      if (list.length === 0) setError(true);
      else setExercises(list);
    } catch {
      setError(true);
    }
  }, [env, lesson, today, gated, exercises]);

  const onFinish = useCallback(
    async (s: SessionStats) => {
      if (!lesson) return;
      const res = await completeLesson(lesson, { accuracy: s.accuracy, perfect: s.perfect, combos: s.combos, answers: s.answers }, Date.now());
      const extra = res.newAchievements.length ? res.newAchievements : await checkAchievements(Date.now()).catch(() => []);
      return { xp: res.xp, newAchievements: extra, title: 'Lesson complete!' };
    },
    [lesson],
  );

  if (!env || !today) return <LoadingScreen />;
  if (!lesson) return <StudyScreen emoji="🤔" title="Lesson not found" actions={<BackButton onClick={() => navigate('/learn')} label="Back to path" />} />;
  if (error) return <StudyScreen emoji="😕" title="Could not build this lesson" actions={<BackButton onClick={() => navigate('/learn')} label="Back to path" />} />;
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
  return <SessionPlayer exercises={exercises} env={env} onFinish={onFinish} onQuit={() => navigate('/learn')} onContinue={() => navigate(nextStep?.to ?? '/learn')} continueLabel={nextStep?.label ?? 'Back to Learn'} hideBackToLearn={!nextStep} />;
}
