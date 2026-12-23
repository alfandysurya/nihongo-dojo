import { canSpeak, speak } from './speak';

/** Round speaker button that says `text` in Japanese. Hidden where the browser has no speech. */
export function SpeakButton({ text, className = '', size = 'md' }: { text: string; className?: string; size?: 'sm' | 'md' }) {
  if (!text || !canSpeak()) return null;
  const dim = size === 'sm' ? 'h-9 w-9' : 'h-12 w-12';
  return (
    <button
      type="button"
      data-speaks
      aria-label="Play pronunciation"
      title="Play pronunciation"
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); speak(text); }}
      className={`inline-grid ${dim} shrink-0 place-items-center rounded-full border-2 border-b-4 border-blue-dark bg-blue text-white active:translate-y-[2px] active:border-b-2 focus-visible:outline-3 focus-visible:outline-blue/40 ${className}`}
    >
      <svg width={size === 'sm' ? 18 : 22} height={size === 'sm' ? 18 : 22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M11 5L6 9H3v6h3l5 4z" fill="currentColor" />
        <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
      </svg>
    </button>
  );
}
