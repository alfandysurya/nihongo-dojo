import { Link } from 'react-router-dom';

const GAMES = [
  { to: '/flashcards', icon: '字', title: 'Kanji flashcards', note: 'Flip and swipe', tint: 'bg-secondary/15 border-secondary/40 text-secondary-dark' },
  { to: '/practice', icon: '打', title: 'Typing challenge', note: 'Type readings and meanings', tint: 'bg-blue/15 border-blue/40 text-blue-dark' },
  { to: '/writing', icon: '書', title: 'Writing', note: 'Draw kana and kanji', tint: 'bg-primary/15 border-primary/40 text-primary-text' },
  { to: '/kana/duel', icon: 'シツ', title: 'Look-alike duel', note: 'シ or ツ? Spot the twin', tint: 'bg-danger/15 border-danger/40 text-danger' },
  { to: '/kana/speed', icon: 'あ⚡', title: 'Speed tap', note: 'Kana against the clock', tint: 'bg-warning/25 border-warning/60 text-warning-dark' },
] as const;

/** Mini games, grouped; each card is filled with its game's colour: extra practice that never changes your review schedule. */
export function GamesSection({ className = '' }: { className?: string }) {
  return (
    <section aria-labelledby="games-title" className={`min-w-0 rounded-2xl border-2 border-border bg-surface p-4 ${className}`}>
      <h2 id="games-title" className="text-lg font-extrabold">Games</h2>
      <p className="mb-3 text-sm text-muted">Extra practice. Doesn't change your reviews.</p>
      <div className="grid grid-cols-2 gap-3">
        {GAMES.map((g) => (
          <Link key={g.to} to={g.to} className={`flex flex-col items-start gap-2 rounded-2xl border-2 border-b-4 p-3 transition hover:brightness-[0.97] ${g.tint} active:translate-y-[2px] active:border-b-2 focus-visible:outline-3 focus-visible:outline-blue`}>
            <span aria-hidden lang="ja" className="grid h-12 min-w-12 place-items-center rounded-xl bg-surface/70 px-2 text-2xl font-bold leading-none">{g.icon}</span>
            <span className="text-[15px] font-extrabold leading-tight text-text">{g.title}</span>
            <span className="text-xs text-muted">{g.note}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
