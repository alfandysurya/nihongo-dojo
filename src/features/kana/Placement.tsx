import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Exercise, ExerciseResult } from '../../domain/exercise';
import { makeRng, shuffle } from '../../domain/rng';
import { ensureCards, saveSettings } from '../../data/repo';
import { Button } from '../../ui/Button';
import { SessionPlayer } from '../lesson/SessionPlayer';
import { LoadingScreen, StudyScreen } from '../lesson/StudyScreen';
import { useSessionEnv } from '../lesson/useSessionEnv';

/** Placement check: 3 random hiragana per basic row, typed as romaji. A row with all 3 right starts at stage 2. */
export default function Placement() {
  const navigate = useNavigate();
  const env = useSessionEnv();
  const [started, setStarted] = useState(false);
  const [exercises, setExercises] = useState<Exercise[] | null>(null);
  const rowOf = useRef(new Map<string, string>());
  const rowKana = useRef(new Map<string, string[]>());
  const results = useRef(new Map<string, boolean[]>());

  useEffect(() => {
    if (!started || !env || exercises) return;
    const rng = makeRng(Date.now());
    const rows = new Map<string, string[]>();
    for (const k of env.content.kana.kana) {
      if (k.script !== 'h' || k.group !== 'basic') continue;
      rows.set(k.row, [...(rows.get(k.row) ?? []), k.id]);
    }
    const list: Exercise[] = [];
    for (const [row, ids] of rows) {
      const chosen = shuffle(ids, rng).slice(0, 3);
      rowKana.current.set(row, chosen);
      for (const id of chosen) {
        const k = env.content.kanaById.get(id)!;
        rowOf.current.set(`${id}#recognize`, row);
        list.push({ type: 'romaji', key: `place:${id}`, cardId: `${id}#recognize`, itemId: id, facet: 'recognize', prompt: { text: k.char, lang: 'ja' } });
      }
    }
    setExercises(list);
  }, [started, env, exercises]);

  const onAnswer = useCallback((ex: Exercise, r: ExerciseResult) => {
    const row = ex.cardId ? rowOf.current.get(ex.cardId) : undefined;
    if (row) results.current.set(row, [...(results.current.get(row) ?? []), r.correct]);
  }, []);

  const onFinish = useCallback(async () => {
    const known: string[] = [];
    let rows = 0;
    for (const [row, ids] of rowKana.current) {
      const res = results.current.get(row) ?? [];
      if (res.length === ids.length && res.every(Boolean)) {
        const all = [...(env?.content.kana.kana ?? [])].filter((k) => k.script === 'h' && k.group === 'basic' && k.row === row).map((k) => k.id);
        known.push(...all);
        rows++;
      }
    }
    const now = Date.now();
    if (known.length) await ensureCards(known, 2, now);
    await saveSettings({ placementDone: true });
    return { title: 'Placement done', extra: <p className="font-bold">{rows} row{rows === 1 ? '' : 's'} marked as known.</p> };
  }, [env]);

  const skip = async () => {
    await saveSettings({ placementDone: true });
    navigate('/kana');
  };

  if (!started) {
    return (
      <StudyScreen emoji="🧭" title="Placement check" actions={
        <>
          <Button block onClick={() => setStarted(true)}>Start</Button>
          <Button block variant="outline" onClick={() => void skip()}>Skip</Button>
        </>
      }>
        Type the romaji for 3 hiragana from each row. Rows you get all right start as Familiar, so you can skip what you already know.
      </StudyScreen>
    );
  }
  if (!env || !exercises) return <LoadingScreen />;
  return <SessionPlayer exercises={exercises} env={env} requeueMissed={false} onAnswer={onAnswer} onFinish={onFinish} onQuit={() => navigate('/kana')} onContinue={() => navigate('/kana')} />;
}
