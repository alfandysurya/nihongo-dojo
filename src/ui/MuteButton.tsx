import { setSoundOn, useSoundOn } from './sound';
import { stopSpeaking } from './speak';

/** Quick mute for answer sounds and words read aloud, the same switch as Settings > Sounds and pronunciation. */
export function MuteButton({ className = '' }: { className?: string }) {
  const on = useSoundOn();
  const toggle = () => {
    if (on) stopSpeaking();
    setSoundOn(!on);
  };
  return (
    <button
      type="button"
      aria-label={on ? 'Mute sounds' : 'Turn sounds on'}
      aria-pressed={!on}
      title={on ? 'Mute sounds' : 'Turn sounds on'}
      onClick={toggle}
      className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-muted hover:bg-surface-2 focus-visible:outline-3 focus-visible:outline-blue ${className}`}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M11 5L6 9H3v6h3l5 4z" fill="currentColor" />
        {on ? <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /> : <path d="M16 9l6 6M22 9l-6 6" />}
      </svg>
    </button>
  );
}
