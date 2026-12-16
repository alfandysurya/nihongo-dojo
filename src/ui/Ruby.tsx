import type { Furi } from '../content/types';
import { useFuriganaHidden } from '../app/furiganaPref';
/** Japanese text with optional furigana. showRuby decides per segment (shouldShowFurigana). */
export function Ruby({ segments, showRuby, className = '' }: { segments: Furi[]; showRuby: (text: string) => boolean; className?: string }) {
  const hidden = useFuriganaHidden();
  return (
    <span lang="ja" className={className}>
      {segments.map(([text, ruby], i) =>
        ruby && !hidden && showRuby(text) ? (
          <ruby key={i}>
            {text}
            <rt className="text-[0.45em] font-normal">{ruby}</rt>
          </ruby>
        ) : (
          <span key={i}>{text}</span>
        ),
      )}
    </span>
  );
}
