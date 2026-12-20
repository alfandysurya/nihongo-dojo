import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { makeRng } from '../../domain/rng';
import { buildMiniLesson } from '../../domain/session';
import type { Exercise } from '../../domain/exercise';
import { ensureCards, ensureWriteCards } from '../../data/repo';
import { SessionPlayer } from './SessionPlayer';
import { BackButton, LoadingScreen, StudyScreen } from './StudyScreen';
import { useSessionEnv } from './useSessionEnv';

export default function MiniLessonPage() {
  const { itemId = '' } = useParams();
  const navigate = useNavigate();
  const env = useSessionEnv();
  const [exercises, setExercises] = useState<Exercise[] | null>(null);
  const [error, setError] = useState(false);
  const id = decodeURIComponent(itemId);

  useEffect(() => {
    if (!env || exercises) return;
    const item = env.getItem(id);
    if (!item) return setError(true);
    try {
      setExercises(buildMiniLesson(item, env.ctx, makeRng(Date.now())));
    } catch {
      setError(true);
    }
  }, [env, id, exercises]);

  const onFinish = useCallback(async () => {
    const now = Date.now();
    await ensureCards([id], 1, now);
    // a writing question in the mini lesson (course kana / kanji with strokes) starts the item's write card too
    if (exercises?.some((e) => e.type === 'write' && e.cardId)) await ensureWriteCards([id], 1, now);
    return { title: 'Added to your reviews!' };
  }, [id, exercises]);

  if (error) return <StudyScreen emoji="🤔" title="Item not found" actions={<BackButton onClick={() => navigate('/')} label="Home" />} />;
  if (!env || !exercises) return <LoadingScreen />;
  return <SessionPlayer exercises={exercises} env={env} onFinish={onFinish} onQuit={() => navigate('/')} onContinue={() => navigate('/')} />;
}
