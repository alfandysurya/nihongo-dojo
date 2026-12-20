import { Link } from 'react-router-dom';

const GAMES = [
  { to: '/flashcards', icon: '字', title: 'Kanji flashcards', note: 'Flip and swipe', tint: 'bg-secondary/15 text-secondary-dark', anim: 'game-flip' },
  { to: '/practice', icon: '打', title: 'Typing challenge', note: 'Type readings and meanings', tint: 'bg-blue/15 text-blue-dark', anim: 'game-type' },
  { to: '/writing', icon: '書', title: 'Writing', note: 'Draw kana and kanji', tint: 'bg-primary/15 text-primary-text', anim: 'game-write' },
  { to: '/kana/duel', icon: 'シツ', title: 'Look-alike duel', note: 'シ or ツ? Spot the twin', tint: 'bg-danger/15 text-danger', anim: 'game-duel' },
  { to: '/kana/speed', icon: 'あ⚡', title: 'Speed tap', note: 'Kana against the clock', tint: 'bg-warning/25 text-warning-dark', anim: 'game-zap' },
] as const;

/** Mini games, grouped (each icon plays a small loop that hints at its game; see .game-* in index.css): extra practice that never changes your review schedule. */
export function GamesSection({ className = '' }: { className?: string }) {
  return (
    <section aria-labelledby="games-title" className={`min-w-0 rounded-2xl border-2 border-border bg-surface p-4 ${className}`}>
      <h2 id="games-title" className="text-lg font-extrabold">Games</h2>
      <p className="mb-3 text-sm text-muted">Extra practice. Doesn't change your reviews.</p>
      <div className="grid grid-cols-2 gap-3">
        {GAMES.map((g, i) => (
          <Link key={g.to} to={g.to} style={{ animationDelay: `${i * 70}ms`, ['--game-delay' as string]: `${i * 0.6}s` }} className="game-tile anim-pop flex flex-col items-start gap-2 rounded-2xl border-2 border-b-4 border-border p-3 transition hover:bg-surface-2 active:translate-y-[2px] active:border-b-2 focus-visible:outline-3 focus-visible:outline-blue">
            <span aria-hidden lang="ja" className={`game-icon ${g.anim} grid h-12 min-w-12 place-items-center rounded-xl px-2 text-2xl font-bold leading-none ${g.tint}`}>{g.icon}</span>
            <span className="text-[15px] font-extrabold leading-tight">{g.title}</span>
            <span className="text-xs text-muted">{g.note}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
