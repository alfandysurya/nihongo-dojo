import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { Exercise, ExerciseResult } from '../../domain/exercise';
import type { Card } from '../../domain/model';
import { makeRng } from '../../domain/rng';
import { buildReviewExercise } from '../../domain/session';
import { orderDue } from '../../domain/srs';
import { SRS } from '../../domain/srs.config';
import { checkAchievements, recordReview } from '../../data/repo';
import { useBank, useDueCards } from '../../data/queries';
import { Button } from '../../ui/Button';
import { SessionPlayer } from '../lesson/SessionPlayer';
import { LoadingScreen, StudyScreen } from '../lesson/StudyScreen';
import { useSessionEnv } from '../lesson/useSessionEnv';

interface Round { exercises: Exercise[]; cards: Map<string, Card> }

export default function ReviewPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const tag = params.get('tag')?.toLowerCase().trim() || null;
  const env = useSessionEnv();
  const bank = useBank();
  const [now, setNow] = useState(() => Date.now());
  const due = useDueCards(now);
  const [round, setRound] = useState<Round | null>(null);
  const [roundNo, setRoundNo] = useState(0);

  const tagged = useMemo(() => (tag && bank ? new Set(bank.filter((b) => !b.deletedAt && b.tags.includes(tag)).map((b) => b.id)) : null), [tag, bank]);
  const filtered = useMemo(() => (due ? due.filter((c) => !tagged || tagged.has(c.itemId)) : undefined), [due, tagged]);
  const ready = !!env && !!filtered && (!tag || !!bank);

  useEffect(() => {
    if (!ready || round || !filtered || filtered.length === 0) return;
    const rng = makeRng(Date.now());
    const cards = new Map<string, Card>();
    const exercises: Exercise[] = [];
    for (const c of orderDue(filtered, now, SRS.reviewRoundSize)) {
      const e = buildReviewExercise(c, env.ctx, rng);
      if (e) {
        exercises.push(e);
        cards.set(c.id, c);
      }
    }
    if (exercises.length) setRound({ exercises, cards });
  }, [ready, round, filtered, now, env]);

  const onAnswer = useCallback(
    (ex: Exercise, r: ExerciseResult, ms: number) => {
      const card = ex.cardId ? round?.cards.get(ex.cardId) : undefined;
      if (card) void recordReview(card, { cardId: card.id, correct: r.correct, given: r.given, expected: r.expected, ms }, Date.now());
    },
    [round],
  );

  const onFinish = useCallback(async () => ({ newAchievements: await checkAchievements(Date.now()).catch(() => []), title: 'Review complete!' }), []);

  if (!ready) return <LoadingScreen />;
  const remaining = filtered.length;

  if (!round) {
    return (
      <StudyScreen emoji="✅" title="All caught up" actions={<><Button block onClick={() => navigate('/')}>Back home</Button><Button block variant="secondary" onClick={() => navigate('/practice')}>Typing challenge</Button></>}>
        {tag ? `No cards due for tag "${tag}".` : 'No reviews due right now. Nice work!'}
      </StudyScreen>
    );
  }

  const more = remaining > 0;
  return (
    <SessionPlayer
      key={roundNo}
      exercises={round.exercises}
      env={env}
      onAnswer={onAnswer}
      onFinish={onFinish}
      onQuit={() => navigate('/')}
      headerRight={`${remaining} due`}
      summaryNote={more ? `${remaining} more due` : 'All caught up'}
      continueLabel={more ? 'Another round' : 'Done'}
      onContinue={() => {
        if (more) {
          setRound(null);
          setNow(Date.now());
          setRoundNo((n) => n + 1);
        } else navigate('/');
      }}
    />
  );
}
