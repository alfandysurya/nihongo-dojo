import type { Prompt } from '../../../domain/exercise';
import { Ruby } from '../../../ui/Ruby';

const hintText: Record<string, string> = { suffix: 'Suffix', prefix: 'Prefix', katakana: 'Katakana', reading: 'Reading', meaning: 'Meaning' };

export function PromptView({ prompt, showRuby, instruction }: { prompt: Prompt; showRuby: (c: string) => boolean; instruction: string }) {
  const ja = prompt.lang === 'ja';
  return (
    <div className="space-y-2 pt-2 short:space-y-1 short:pt-0">
      <p className="text-lg font-extrabold text-text md:text-2xl short:text-base">{instruction}</p>
      <div className="flex flex-col items-center gap-2 rounded-2xl border-2 border-border bg-surface-2 px-4 py-6 text-center md:py-12 short:gap-1 short:py-2">
        {prompt.hint ? <span className="rounded-full bg-secondary/15 px-2.5 py-0.5 text-xs font-extrabold uppercase tracking-wide text-secondary-dark">{hintText[prompt.hint] ?? prompt.hint}</span> : null}
        {ja && prompt.furigana?.length ? (
          <Ruby segments={prompt.furigana} showRuby={showRuby} className="text-5xl font-bold leading-[1.6] md:text-7xl short:text-4xl short:leading-[1.4]" />
        ) : (
          <span lang={ja ? 'ja' : undefined} className={`font-bold ${ja ? 'text-5xl md:text-7xl short:text-4xl' : 'text-3xl md:text-5xl short:text-2xl'}`}>{prompt.text}</span>
        )}
      </div>
    </div>
  );
}
