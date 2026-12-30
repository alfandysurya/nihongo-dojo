import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { Exercise, ExerciseResult } from '../../domain/exercise';
import type { Card } from '../../domain/model';
import { makeRng } from '../../domain/rng';
import { buildReviewExercise, buildWeakPractice } from '../../domain/session';
import { orderDue } from '../../domain/srs';
import { SRS } from '../../domain/srs.config';
import { checkAchievements, logPracticeAnswer, recordReview } from '../../data/repo';
import { markGotIt } from '../../app/gotIt';
import { useBank, useCardMap, useDueCards, useToday } from '../../data/queries';
import { Button } from '../../ui/Button';
import { goBack } from '../../ui/goBack';
import { SessionPlayer } from '../lesson/SessionPlayer';
import { LoadingScreen, StudyScreen } from '../lesson/StudyScreen';
import { useNextStep } from '../../app/useNextStep';
import { useSessionEnv } from '../lesson/useSessionEnv';

interface Round { exercises: Exercise[]; cards: Map<string, Card> }

export default function ReviewPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const tag = params.get('tag')?.toLowerCase().trim() || null;
  // ?cards=a,b,c: practise these cards now (e.g. weakest items), due or not. Practice doesn't move the schedule.
  const picked = useMemo(() => params.get('cards')?.split(',').filter(Boolean) ?? null, [params]);
  // ?item=a&item=b: practise these words or kanji (missed in a practice exam), studied before or not.
  const examItems = useMemo(() => (params.has('item') ? params.getAll('item') : null), [params]);
  const cardMap = useCardMap();
  const env = useSessionEnv();
  const nextStep = useNextStep();
  const nextLessonStep = nextStep?.kind === 'lesson' ? nextStep : null;
  const bank = useBank();
  const [now, setNow] = useState(() => Date.now());
  const due = useDueCards(now, !!tag);
  const overLimit = useToday(now)?.waiting ?? 0; // due, but over today's limit
  const [round, setRound] = useState<Round | null>(null);
  const [roundNo, setRoundNo] = useState(0);

  const tagged = useMemo(() => (tag && bank ? new Set(bank.filter((b) => !b.deletedAt && b.tags.includes(tag)).map((b) => b.id)) : null), [tag, bank]);
  const filtered = useMemo(() => {
    if (picked) return cardMap ? picked.map((id) => cardMap.get(id)).filter((c): c is Card => !!c && !c.orphaned) : undefined;
    return due ? due.filter((c) => !tagged || tagged.has(c.itemId)) : undefined;
  }, [picked, cardMap, due, tagged]);
  const ready = !!env && !!filtered && (!tag || !!bank);

  useEffect(() => {
    if (!ready || round || !filtered || (filtered.length === 0 && !examItems)) return;
    const rng = makeRng(Date.now());
    const cards = new Map<string, Card>();
    const exercises: Exercise[] = [];
    if (examItems) {
      const items = examItems.map((id) => env.ctx.getItem(id)).filter((i): i is NonNullable<typeof i> => !!i);
      const ex = buildWeakPractice(items, env.ctx, rng);
      if (ex.length) setRound({ exercises: ex, cards });
      return;
    }
    if (picked) {
      const items = [...new Set(filtered.map((c) => c.itemId))].map((id) => env.ctx.getItem(id)).filter((i): i is NonNullable<typeof i> => !!i);
      const ex = buildWeakPractice(items, env.ctx, rng);
      if (ex.length) setRound({ exercises: ex, cards });
      return;
    }
    for (const c of orderDue(filtered, now, SRS.reviewRoundSize)) {
      const e = buildReviewExercise(c, env.ctx, rng);
      if (e) {
        exercises.push(e);
        cards.set(c.id, c);
      }
    }
    if (exercises.length) setRound({ exercises, cards });
  }, [ready, round, filtered, now, env, examItems, picked]);

  // Weak-item practice: first-try result per item this round. Items you got right every time leave "Weakest items"
  // when the round finishes, as if you rated them Okay.
  const practised = useRef(new Map<string, boolean>());
  const onAnswer = useCallback(
    (ex: Exercise, r: ExerciseResult, ms: number) => {
      if (examItems) {
        // Words you have not started have no card, so there is nothing to log for them.
        if (ex.cardId && cardMap?.has(ex.cardId)) logPracticeAnswer(ex, r, ms);
        return;
      }
      if (picked) {
        logPracticeAnswer(ex, r, ms);
        return;
      }
      const card = ex.cardId ? round?.cards.get(ex.cardId) : undefined;
      if (card) void recordReview(card, { cardId: card.id, correct: r.correct, given: r.given, expected: r.expected, ms }, Date.now());
    },
    [round, picked, examItems, cardMap],
  );
  const onFirstTry = useCallback((ex: Exercise, correct: boolean) => {
    practised.current.set(ex.itemId, (practised.current.get(ex.itemId) ?? true) && correct);
  }, []);
  const onPracticeFinish = useCallback(() => {
    const now = Date.now();
    for (const [itemId, allRight] of practised.current) if (allRight) markGotIt(itemId, now);
    practised.current.clear();
    return { title: 'Practice complete!' };
  }, []);

  // Weak-item practice rates every item (word, kana or kanji): Okay or better takes it off "Weakest items".
  // Regular reviews only rate kanji.
  const rateAfterAnswer = useCallback(
    (ex: Exercise) => (ex.type === 'match' ? null : picked ? ex.itemId : ex.cardId && ex.itemId.startsWith('kanji:') ? ex.itemId : null),
    [picked],
  );

  const onFinish = useCallback(async () => ({ newAchievements: await checkAchievements(Date.now()).catch(() => []), title: 'Review complete!' }), []);

  if (!ready) return <LoadingScreen />;
  const remaining = filtered.length;

  if (!round && (picked || examItems)) {
    return (
      <StudyScreen emoji="🤔" title="Nothing to practise" actions={<Button block onClick={() => navigate('/')}>Back home</Button>}>
        These items aren't in your study list anymore.
      </StudyScreen>
    );
  }

  if (!round) {
    return (
      <StudyScreen emoji="✅" title={overLimit && !tag ? 'Done for today' : 'All caught up'} actions={<>{nextLessonStep ? <Button block onClick={() => navigate(nextLessonStep.to)}>{nextLessonStep.label}</Button> : null}<Button block variant={nextLessonStep ? 'outline' : 'primary'} onClick={() => navigate('/review')}>Back to Review</Button><Button block variant="secondary" onClick={() => navigate('/practice')}>Typing challenge</Button></>}>
        {tag ? `No cards due for tag "${tag}".` : overLimit ? `${overLimit} more wait for another day.` : 'No reviews due right now. Nice work!'}
      </StudyScreen>
    );
  }

  if (examItems) {
    return (
      <SessionPlayer
        key={roundNo}
        exercises={round.exercises}
        env={env}
        onAnswer={onAnswer}
        onFinish={() => ({ title: 'Practice complete!' })}
        onQuit={() => goBack(navigate, '/learn')}
        headerRight="Exam mistakes"
        quitNote="Your exam result is saved either way."
        retypeWrong
        summaryNote="Practice doesn't change your review schedule."
        continueLabel="Done"
        onContinue={() => goBack(navigate, '/learn')}
        hideBackToLearn
      />
    );
  }

  if (picked) {
    return (
      <SessionPlayer
        key={roundNo}
        exercises={round.exercises}
        env={env}
        onAnswer={onAnswer}
        onFirstTry={onFirstTry}
        rateAfterAnswer={rateAfterAnswer}
        onFinish={onPracticeFinish}
        onQuit={() => { practised.current.clear(); navigate('/'); }}
        headerRight="Weak items"
        quitNote="Your answers so far are saved, but items only leave Weakest items when you finish the round."
        retypeWrong
        summaryNote="Items you got right every time leave Weakest items. Right answers add a few skill points; practice doesn't change your review schedule."
        continueLabel="Practise again"
        onContinue={() => {
          practised.current.clear();
          setRound(null);
          setRoundNo((n) => n + 1);
        }}
      />
    );
  }

  const more = remaining > 0;
  // Due cards that did not fit in this round.
  const waiting = filtered.filter((c) => !round.cards.has(c.id)).length;
  return (
    <SessionPlayer
      key={roundNo}
      exercises={round.exercises}
      env={env}
      onAnswer={onAnswer}
      rateAfterAnswer={rateAfterAnswer}
      onFinish={onFinish}
      onQuit={() => navigate('/review')}
      headerRight={(left) => `${left + waiting} left`}
      quitNote="Answers so far are saved. The rest stay due."
      summaryNote={more ? `${remaining} more due` : overLimit && !tag ? `Done for today. ${overLimit} more wait for another day.` : 'All caught up'}
      continueLabel={more ? 'Another round' : nextLessonStep?.label ?? 'Done'}
      onContinue={() => {
        if (more) {
          setRound(null);
          setNow(Date.now());
          setRoundNo((n) => n + 1);
        } else navigate(nextLessonStep?.to ?? '/review');
      }}
    />
  );
}
