import { useMemo } from 'react';
import type { ExampleSentence } from '../content/load';
import { useKaraoke } from './karaoke';
import { ColoredRuby, ColoredText, type Span } from './SentenceColors';
import { SpeakButton } from './SpeakButton';

/** One example sentence: Japanese with furigana, romaji and English in matching colours, and a speaker button that
 *  reads the kana (so the voice gets it right). While it plays, the word being said is underlined. */
export function SentenceRow({ f, romaji, en, spans, strong, furigana = true, className = 'items-start p-3' }: {
  f: ExampleSentence['f']; romaji: string; en: string; spans: { ja: Span[]; r: Span[]; en: Span[] }; strong?: (ch: string) => boolean; furigana?: boolean; className?: string;
}) {
  const { words, active } = useKaraoke(f, romaji);
  const ja = useMemo(() => words.map((w) => w.ja), [words]);
  const r = useMemo(() => words.map((w) => w.r), [words]);
  return (
    <div className={`flex gap-3 rounded-xl bg-surface-2 ${className}`}>
      <div className="min-w-0 flex-1">
        <ColoredRuby f={f} spans={spans.ja} strong={strong} furigana={furigana} glow={{ words: ja, active }} />
        <p className="text-sm font-bold text-muted"><ColoredText text={romaji} spans={spans.r} glow={{ words: r, active }} /></p>
        <p className="text-sm text-muted"><ColoredText text={en} spans={spans.en} /></p>
      </div>
      <SpeakButton text={f.map(([t, r]) => r ?? t).join('')} size="sm" />
    </div>
  );
}
