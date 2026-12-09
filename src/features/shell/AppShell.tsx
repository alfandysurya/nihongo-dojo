import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useToday, useTotalXp } from '../../data/queries';
import { useSyncStatus, type SyncStatus } from '../../data/sync';
import { toggleTheme, useTheme } from '../../app/theme';

const svg = (d: ReactNode) => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>
);
interface NavItem { to: string; label: string; icon: ReactNode; match?: (p: string) => boolean; wideMatch?: (p: string) => boolean; wideOnly?: boolean }
const NAV: NavItem[] = [
  { to: '/', label: 'Home', icon: svg(<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10" />) },
  { to: '/learn', label: 'Learn', icon: svg(<path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v13c-3-1-6-1-8 1-2-2-5-2-8-1z M12 6v13" />), match: (p) => p.startsWith('/learn') || p.startsWith('/kana'), wideMatch: (p) => p.startsWith('/learn') },
  { to: '/kana', label: 'Kana', icon: svg(<><path d="M5 6h8M9 4v2M6 6c0 4 2 6 5 7M12 6c0 4-3 7-7 8" /><path d="M14 20l3.5-9 3.5 9M15.3 17h4.4" /></>), wideOnly: true },
  { to: '/review', label: 'Review', icon: svg(<path d="M20 12a8 8 0 1 1-2.5-5.8M20 4v4h-4" />) },
  { to: '/bank', label: 'Bank', icon: svg(<path d="M4 7h16v13H4zM9 7V4h6v3" />) },
  { to: '/achievements', label: 'Achievements', icon: svg(<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14v4M8 20h8" />), wideOnly: true },
  { to: '/settings', label: 'Settings', icon: svg(<><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></>), wideOnly: true },
];

const SUN = svg(<><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>);
const MOON = svg(<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />);

function ThemeButton({ className = '' }: { className?: string }) {
  const { theme } = useTheme();
  const label = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
  return (
    <button type="button" onClick={toggleTheme} aria-label={label} title={label} className={`grid h-9 w-9 place-items-center rounded-xl text-muted hover:bg-surface-2 focus-visible:outline-3 focus-visible:outline-blue ${className}`}>
      {theme === 'dark' ? SUN : MOON}
    </button>
  );
}

const WIDE = '(min-width: 768px)';
function useWide(): boolean {
  return useSyncExternalStore(
    (cb) => {
      if (typeof window.matchMedia !== 'function') return () => undefined;
      const m = window.matchMedia(WIDE);
      m.addEventListener('change', cb);
      return () => m.removeEventListener('change', cb);
    },
    () => typeof window.matchMedia === 'function' && window.matchMedia(WIDE).matches,
    () => false,
  );
}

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

  const wide = useWide();
  const streak = today?.streak ?? 0;
  const level = total?.level ?? 1;
  const xp = total?.xp ?? 0;
  const pctXp = `${Math.round((total?.progress ?? 0) * 100)}%`;

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col bg-surface md:mx-0 md:max-w-none md:pl-20 lg:pl-64">
      {/* Phone: the old top bar lives in a floating button (bottom right, above the tab bar). */}
      <QuickMenu streak={streak} level={level} xp={xp} pctXp={pctXp} sync={sync} />

      {/* On md+ this wrapper is the fixed sidebar; on phones it vanishes and only the bottom nav shows. */}
      <div className="contents md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-20 md:flex-col md:gap-2 md:overflow-y-auto md:border-r-2 md:border-border md:bg-surface md:px-3 md:py-5 lg:w-64 lg:px-4">
        <Link to="/" aria-label="Nihongo Dojo home" className="hidden items-center gap-3 rounded-xl px-1 pb-4 focus-visible:outline-3 focus-visible:outline-blue md:flex md:justify-center lg:justify-start lg:px-3">
          <span lang="ja" className="text-4xl font-extrabold leading-none text-primary-text">道</span>
          <span className="hidden text-2xl font-extrabold tracking-tight text-primary-text lg:inline">Nihongo Dojo</span>
        </Link>

        <nav aria-label="Main" className="glass fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-md justify-around rounded-3xl border-2 border-border/60 shadow-lg md:static md:inset-x-auto md:rounded-none md:border-0 md:shadow-none md:backdrop-blur-none md:z-auto md:mx-0 md:max-w-none md:flex-1 md:flex-col md:justify-start md:gap-1 md:border-t-0 md:bg-transparent md:pb-0">
          {NAV.map((n) => {
            const phoneActive = n.match ? n.match(pathname) : n.to === '/' ? pathname === '/' : pathname.startsWith(n.to);
            const wideActive = (n.wideMatch ?? n.match) ? (n.wideMatch ?? n.match)!(pathname) : n.to === '/' ? pathname === '/' : pathname.startsWith(n.to);
            const active = wide ? wideActive : phoneActive;
            return (
              <NavLink key={n.to} to={n.to} end={n.to === '/'} aria-current={active ? 'page' : undefined} aria-label={n.to === '/review' && due > 0 ? `${n.label}, ${due} due` : undefined} className={`relative min-h-16 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-extrabold uppercase tracking-wide focus-visible:outline-3 focus-visible:outline-blue md:min-h-0 md:flex-none md:rounded-xl md:border-2 md:py-2.5 lg:flex-row lg:justify-start lg:gap-4 lg:px-3 lg:text-[15px] ${n.wideOnly ? 'hidden md:flex' : 'flex'} ${phoneActive ? 'text-blue' : 'text-muted'} ${wideActive ? 'md:border-blue md:bg-blue/10 md:text-blue' : 'md:border-transparent md:text-muted md:hover:bg-surface-2'} ${phoneActive && !wideActive ? 'md:text-muted' : ''}`}>
                {n.icon}
                <span className="md:sr-only lg:not-sr-only">{n.label}</span>
                {n.to === '/review' && due > 0 ? <span className="absolute right-[28%] top-1.5 min-w-5 rounded-full bg-danger px-1 text-center text-[11px] font-extrabold text-white md:right-1.5 md:top-0.5 lg:static lg:ml-auto" aria-hidden>{due > 99 ? '99+' : due}</span> : null}
              </NavLink>
            );
          })}
        </nav>

        <div className="hidden flex-col gap-3 md:flex">
          <div className="flex flex-col items-center gap-2 rounded-2xl border-2 border-border p-2 lg:items-stretch lg:p-3">
            <span aria-label={`Streak ${streak} days`} className="flex items-center justify-center gap-2 font-extrabold text-warning-dark lg:justify-start">
              <span aria-hidden className="text-xl">🔥</span>
              <span className="text-sm lg:text-base">{streak}<span className="hidden lg:inline"> day streak</span></span>
            </span>
            <span aria-label={`Level ${level}, ${xp} XP`} className="hidden flex-col gap-1 text-sm font-extrabold text-blue-dark lg:flex">
              <span>Lv {level} · {xp} XP</span>
              <span className="block h-2 w-full overflow-hidden rounded-full bg-border" aria-hidden>
                <span className="block h-full rounded-full bg-blue" style={{ width: pctXp }} />
              </span>
            </span>
            <span className="flex items-center justify-center gap-2 text-xs font-bold text-muted lg:justify-start">
              <span role="img" aria-label={sync.label} title={sync.label} className={`h-3 w-3 rounded-full ${sync.color}`} />
              <span className="hidden lg:inline">{sync.label}</span>
            </span>
            <ThemeButton className="self-center lg:self-start" />
          </div>
        </div>
      </div>

      <main className="flex-1 pt-[env(safe-area-inset-top)] pb-32 md:pt-0 md:pb-10">
        <div className="md:mx-auto md:w-full md:max-w-5xl md:px-4 lg:px-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

/** Phone-only floating button that opens the streak / XP / sync / theme / settings panel. */
function QuickMenu({ streak, level, xp, pctXp, sync }: { streak: number; level: number; xp: number; pctXp: string; sync: { color: string; label: string } }) {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  const pos = 'fixed right-4 z-40 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+5.25rem)] md:hidden';
  return (
    <>
      {open ? <div className="fixed inset-0 z-30 md:hidden" aria-hidden onClick={() => setOpen(false)} /> : null}
      {open ? (
        <div id="quick-menu" role="dialog" aria-label="Your stats and settings" className={`glass anim-pop ${pos} mb-16 w-64 origin-bottom-right space-y-3 rounded-3xl border-2 border-border/60 p-4 shadow-xl`}>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-lg font-extrabold text-warning-dark"><span aria-hidden>🔥</span>{streak} day streak</span>
            <span role="img" aria-label={sync.label} title={sync.label} className={`h-3 w-3 rounded-full ${sync.color}`} />
          </div>
          <div aria-label={`Level ${level}, ${xp} XP`} className="space-y-1 text-sm font-extrabold text-blue-dark">
            <div>Lv {level} · {xp} XP</div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-border" aria-hidden><div className="h-full rounded-full bg-blue" style={{ width: pctXp }} /></div>
          </div>
          <div className="text-xs font-bold text-muted">{sync.label}</div>
          <div className="flex gap-2">
            <ThemeButton className="h-11 w-11 border-2 border-border" />
            <Link to="/achievements" className="flex flex-1 items-center justify-center rounded-xl border-2 border-border text-sm font-extrabold">🏆 Awards</Link>
            <Link to="/settings" aria-label="Settings" className="grid h-11 w-11 place-items-center rounded-xl border-2 border-border text-muted">{NAV[NAV.length - 1]!.icon}</Link>
          </div>
        </div>
      ) : null}
      <button
        type="button"
        aria-label={open ? 'Close menu' : `Open menu: streak ${streak}, level ${level}`}
        aria-expanded={open}
        aria-controls="quick-menu"
        onClick={() => setOpen((v) => !v)}
        className={`glass ${pos} flex h-14 min-w-14 items-center justify-center gap-1 rounded-full border-2 border-border/60 px-3 text-base font-extrabold shadow-lg active:scale-95 transition`}
      >
        {open ? <span aria-hidden className="text-xl text-muted">✕</span> : <><span aria-hidden>🔥</span><span className="text-warning-dark">{streak}</span></>}
      </button>
    </>
  );
}
