import { useEffect, useState } from 'react';
import { loadSentences, type ExampleSentence } from '../content/load';
import { Ruby } from './Ruby';
import { SpeakButton } from './SpeakButton';

const always = () => true;

export function useSentences(wordId: string): ExampleSentence[] | undefined {
  const [list, setList] = useState<ExampleSentence[] | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    loadSentences().then((all) => alive && setList(all[wordId] ?? [])).catch(() => alive && setList([]));
    return () => { alive = false; };
  }, [wordId]);
  return list;
}

/** Example sentences with furigana, translation and a speaker button (reads the kana, so TTS gets it right). */
export function ExampleSentences({ wordId, max = 2, title = 'Example' }: { wordId: string; max?: number; title?: string }) {
  const list = useSentences(wordId);
  if (!list?.length) return null;
  return (
    <div className="space-y-2 text-left">
      <h3 className="text-sm font-extrabold uppercase tracking-wide text-muted">{title}</h3>
      {list.slice(0, max).map((s, i) => (
        <div key={i} className="flex items-start gap-3 rounded-xl bg-surface-2 p-3">
          <div className="min-w-0 flex-1">
            <Ruby segments={s.f} showRuby={always} className="text-lg leading-[2]" />
            <p className="text-sm text-muted">{s.en}</p>
          </div>
          <SpeakButton text={s.f.map(([t, r]) => r ?? t).join('')} size="sm" />
        </div>
      ))}
      <p className="text-[10px] text-muted">Sentences from Tatoeba.org (CC BY 2.0 FR)</p>
    </div>
  );
}
