import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Exercise } from '../../domain/exercise';
import type { Item } from '../../domain/model';
import { makeRng } from '../../domain/rng';
import { buildTypingChallenge } from '../../domain/session';
import { useCards } from '../../data/queries';
import { goBack } from '../../ui/goBack';
import { Button } from '../../ui/Button';
import { SessionPlayer } from '../lesson/SessionPlayer';
import { LoadingScreen, StudyScreen } from '../lesson/StudyScreen';
import { useSessionEnv } from '../lesson/useSessionEnv';

/** Typing challenge: random typing questions over learned kanji and words. Never changes SRS stages and awards no XP. */
export default function PracticePage() {
  const navigate = useNavigate();
  const env = useSessionEnv();
  const cards = useCards();
  const [round, setRound] = useState<Exercise[] | null>(null);
  const [roundNo, setRoundNo] = useState(0);
  const ready = !!env && !!cards;

  useEffect(() => {
    if (!ready || round) return;
    const ids = [...new Set(cards.map((c) => c.itemId))];
    const pool = ids.map((id) => env.getItem(id)).filter((i): i is Item => !!i && i.kind !== 'kana');
    setRound(buildTypingChallenge(pool, env.ctx, makeRng(Date.now())));
  }, [ready, round, cards, env]);

  if (!ready || !round) return <LoadingScreen />;
  if (round.length === 0) {
    return (
      <StudyScreen emoji="⌨️" title="Nothing to practise yet" actions={<Button block onClick={() => navigate('/learn')}>Open the path</Button>}>
        Finish a kanji or vocabulary lesson first, then come back to test what you have learned.
      </StudyScreen>
    );
  }

  return (
    <SessionPlayer
      key={roundNo}
      exercises={round}
      env={env}
      onFinish={() => ({ title: 'Challenge complete!' })}
      onQuit={() => goBack(navigate)}
      headerRight="Typing challenge"
      summaryNote="Practice does not change your review schedule."
      continueLabel="Another challenge"
      onContinue={() => {
        setRound(null);
        setRoundNo((n) => n + 1);
      }}
    />
  );
}
