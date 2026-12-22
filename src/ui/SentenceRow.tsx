import { useCallback, useMemo, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { hideEnglishPref } from '../app/hideEnglishPref';
import type { ExampleSentence } from '../content/load';
import type { TapWord } from '../content/types';
import { useKaraoke } from './karaoke';
import { ColoredRuby, ColoredText, type SentenceSpans } from './SentenceColors';
import { SpeakButton } from './SpeakButton';
import { WordPopup } from './WordPopup';

/** One example sentence: Japanese with furigana, romaji and English coloured by word type, and a speaker button that
 *  reads the kana (so the voice gets it right). While it plays, the word being said is underlined. Tapping a word says
 *  what it is, and the English waits for a tap unless Settings says otherwise. */
export function SentenceRow({ f, romaji, en, spans, words: taps, strong, furigana = true, className = 'items-start p-3' }: {
  f: ExampleSentence['f']; romaji: string; en: string; spans: SentenceSpans; words?: TapWord[]; strong?: (ch: string) => boolean; furigana?: boolean; className?: string;
}) {
  const { words, active } = useKaraoke(f, romaji);
  const ja = useMemo(() => words.map((w) => w.ja), [words]);
  const r = useMemo(() => words.map((w) => w.r), [words]);
  const hideEnglish = hideEnglishPref.use();
  const [shown, setShown] = useState('');
  const [tapped, setTapped] = useState<TapWord | null>(null);
  const close = useCallback(() => setTapped(null), []);
  const open = (e: MouseEvent | KeyboardEvent) => {
    const el = e.target as Element;
    // The furigana belongs to the word below it.
    const at = (el.closest('[data-w]') ?? el.closest('ruby')?.querySelector('[data-w]'))?.getAttribute('data-w');
    if (at) setTapped(taps?.[Number(at)] ?? null);
  };
  const onKey = (e: KeyboardEvent) => {
    if ((e.key !== 'Enter' && e.key !== ' ') || !(e.target as Element).hasAttribute('data-w')) return;
    e.preventDefault();
    open(e);
  };
  const said = useMemo(() => {
    if (!tapped) return null;
    const [a, b] = tapped;
    const inside = words.filter((w) => w.ja[0] >= a && w.ja[1] <= b && w.r[1] > w.r[0]);
    return { ja: f.map(([t]) => t).join('').slice(a, b), r: inside.length ? romaji.slice(inside[0]!.r[0], inside.at(-1)!.r[1]).toLowerCase().replace(/[^a-z\u00c0-\u017f' -]/g, '') : '' };
  }, [tapped, words, f, romaji]);
  return (
    <div className={`flex gap-3 rounded-xl bg-surface-2 ${className}`}>
      <div className="min-w-0 flex-1">
        <div onClick={taps ? open : undefined} onKeyDown={taps ? onKey : undefined}><ColoredRuby f={f} spans={spans.ja} words={taps} strong={strong} furigana={furigana} glow={{ words: ja, active }} /></div>
        <p className="text-sm font-bold text-muted"><ColoredText text={romaji} spans={spans.r} glow={{ words: r, active }} /></p>
        {hideEnglish && shown !== en
          ? <button type="button" onClick={() => setShown(en)} className="block text-sm font-bold text-blue-dark">Show English</button>
          : <p className="text-sm text-muted"><ColoredText text={en} spans={spans.en} /></p>}
      </div>
      <SpeakButton text={f.map(([t, r]) => r ?? t).join('')} size="sm" />
      {tapped && said ? <WordPopup word={tapped} said={said} onClose={close} /> : null}
    </div>
  );
}
