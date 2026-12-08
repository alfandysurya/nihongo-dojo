import { useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useToday, useTotalXp } from '../../data/queries';
import { useSyncStatus, type SyncStatus } from '../../data/sync';

const svg = (d: ReactNode) => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>
);
const NAV: { to: string; label: string; icon: ReactNode; match?: (p: string) => boolean }[] = [
  { to: '/', label: 'Home', icon: svg(<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10" />) },
  { to: '/learn', label: 'Learn', icon: svg(<path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v13c-3-1-6-1-8 1-2-2-5-2-8-1z M12 6v13" />), match: (p) => p.startsWith('/learn') || p.startsWith('/kana') },
  { to: '/review', label: 'Review', icon: svg(<path d="M20 12a8 8 0 1 1-2.5-5.8M20 4v4h-4" />) },
  { to: '/bank', label: 'Bank', icon: svg(<path d="M4 7h16v13H4zM9 7V4h6v3" />) },
];

const SYNC: Record<SyncStatus, { color: string; label: string }> = {
  off: { color: 'bg-border', label: 'Sync off' },
  synced: { color: 'bg-primary', label: 'Synced' },
  syncing: { color: 'bg-blue', label: 'Syncing' },
  offline: { color: 'bg-warning', label: 'Offline' },
  signin: { color: 'bg-danger', label: 'Sign in to sync' },
};

export function AppShell() {
  const [now] = useState(() => Date.now());
  const today = useToday(now);
  const total = useTotalXp();
  const { status } = useSyncStatus();
  const { pathname } = useLocation();
  const sync = SYNC[status];
  const due = today?.due ?? 0;

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col bg-surface">
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b-2 border-border bg-surface px-4 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <Link to="/" aria-label="Nihongo Dojo home" className="text-xl font-extrabold text-primary-text focus-visible:outline-3 focus-visible:outline-blue">
          <span lang="ja">道</span>
        </Link>
        <div className="flex flex-1 items-center justify-center gap-4 text-sm font-extrabold">
          <span aria-label={`Streak ${today?.streak ?? 0} days`} className="flex items-center gap-1 text-warning-dark">
            <span aria-hidden className="text-lg">🔥</span>
            {today?.streak ?? 0}
          </span>
          <span aria-label={`Level ${total?.level ?? 1}, ${total?.xp ?? 0} XP`} className="flex flex-col items-center leading-tight">
            <span className="text-blue-dark">Lv {total?.level ?? 1} · {total?.xp ?? 0} XP</span>
            <span className="block h-1.5 w-20 overflow-hidden rounded-full bg-border" aria-hidden>
              <span className="block h-full rounded-full bg-blue" style={{ width: `${Math.round((total?.progress ?? 0) * 100)}%` }} />
            </span>
          </span>
        </div>
        <span role="img" aria-label={sync.label} title={sync.label} className={`h-3 w-3 rounded-full ${sync.color}`} />
        <Link to="/settings" aria-label="Settings" className="grid h-9 w-9 place-items-center rounded-xl text-muted hover:bg-surface-2 focus-visible:outline-3 focus-visible:outline-blue">
          {svg(<><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" /></>)}
        </Link>
      </header>

      <main className="flex-1 pb-24">
        <Outlet />
      </main>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-md justify-around border-t-2 border-border bg-surface pb-[env(safe-area-inset-bottom)]">
        {NAV.map((n) => {
          const active = n.match ? n.match(pathname) : n.to === '/' ? pathname === '/' : pathname.startsWith(n.to);
          return (
            <NavLink key={n.to} to={n.to} end={n.to === '/'} aria-current={active ? 'page' : undefined} className={`relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-extrabold uppercase tracking-wide focus-visible:outline-3 focus-visible:outline-blue ${active ? 'text-blue' : 'text-muted'}`}>
              {n.icon}
              {n.label}
              {n.to === '/review' && due > 0 ? <span className="absolute right-[28%] top-1.5 min-w-5 rounded-full bg-danger px-1 text-center text-[11px] font-extrabold text-white" aria-label={`${due} due`}>{due > 99 ? '99+' : due}</span> : null}
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
