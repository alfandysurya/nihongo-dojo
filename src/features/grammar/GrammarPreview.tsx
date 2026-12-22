import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { N5_GRAMMAR } from '../../../curated/grammar/n5';
import type { Exercise } from '../../domain/exercise';
import { SessionPlayer } from '../lesson/SessionPlayer';

const base = (key: string, itemId: string) => ({ key, itemId, cardId: null, facet: null });

/** Dev-only: the first grammar lesson, hand-built, to agree on the look before the real builder exists. */
export default function GrammarPreview() {
  const navigate = useNavigate();
  const exercises = useMemo<Exercise[]>(() => {
    const [wa, nai, ka] = N5_GRAMMAR as [typeof N5_GRAMMAR[0], typeof N5_GRAMMAR[0], typeof N5_GRAMMAR[0]];
    return [
      { ...base('i1', wa.id), type: 'grammar-intro', pattern: wa },
      { ...base('f1', wa.id), type: 'grammar-fill', sentence: wa.examples[0]!, blank: 1, answer: 1, options: [{ ja: 'を', r: 'o' }, { ja: 'は', r: 'wa' }, { ja: 'に', r: 'ni' }, { ja: 'で', r: 'de' }], why: 'は (wa) marks what you are talking about.' },
      { ...base('i2', nai.id), type: 'grammar-intro', pattern: nai },
      { ...base('o1', nai.id), type: 'grammar-order', sentence: nai.examples[0]!, tiles: [2, 3, 0, 1] },
      { ...base('i3', ka.id), type: 'grammar-intro', pattern: ka },
      { ...base('o2', ka.id), type: 'grammar-order', sentence: ka.examples[0]!, tiles: [3, 0, 4, 2, 1] },
    ];
  }, []);
  const leave = () => navigate('/learn');
  return <SessionPlayer exercises={exercises} env={{ getItem: () => undefined, showRuby: () => true }} onFinish={() => {}} onQuit={leave} onContinue={leave} />;
}
