import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import type { Lesson } from '../../content/types';
import { makeRng } from '../../domain/rng';
import { buildLevelTest, LEVEL_TEST_PASS } from '../../domain/session';
import type { Exercise } from '../../domain/exercise';
import type { Item } from '../../domain/model';
import { completeLesson } from '../../data/repo';
import { SessionPlayer, type SessionStats } from './SessionPlayer';
import { BackButton, LoadingScreen, StudyScreen } from './StudyScreen';
import { useSessionEnv } from './useSessionEnv';

export default function LevelTestPage() {
  const { level = '' } = useParams();
  const navigate = useNavigate();
  const env = useSessionEnv();
  const [exercises, setExercises] = useState<Exercise[] | null>(null);
  const [error, setError] = useState(false);
  const valid = level === 'n5' || level === 'n4';

  useEffect(() => {
    if (!env || !valid || exercises) return;
    try {
      const lv = env.content[level as 'n5' | 'n4'];
      const items = [...lv.kanji, ...lv.words].map((x) => env.content.item(x.id)).filter((i): i is Item => !!i);
      setExercises(buildLevelTest(items, env.ctx, makeRng(Date.now())));
    } catch {
      setError(true);
    }
  }, [env, level, valid, exercises]);

  const onFinish = useCallback(
    async (s: SessionStats) => {
      const passed = s.accuracy >= LEVEL_TEST_PASS;
      const lesson: Lesson = { id: `test:${level}`, kind: 'kanji', title: `${level.toUpperCase()} level test`, skillId: '', newItemIds: [], itemIds: [] };
      const res = await completeLesson(lesson, { accuracy: s.accuracy, perfect: s.perfect, combos: s.combos, answers: s.answers, isLevelTest: true, passed }, Date.now());
      return { xp: res.xp, newAchievements: res.newAchievements, passed, title: passed ? 'Level test passed!' : 'Level test finished' };
    },
    [level],
  );

  if (!valid || error) return <StudyScreen emoji="🤔" title="Level test not available" actions={<BackButton onClick={() => navigate('/learn')} label="Back to path" />} />;
  if (!env || !exercises) return <LoadingScreen />;
  return <SessionPlayer exercises={exercises} env={env} requeueMissed={false} summaryTitle={`${level.toUpperCase()} level test`} onFinish={onFinish} onQuit={() => navigate('/learn')} onContinue={() => navigate('/learn')} />;
}
