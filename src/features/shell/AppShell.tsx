import { ScrollTopButton } from '../../ui/ScrollTopButton';
import { useStudyNow } from '../../ui/useStudyNow';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useToday, useTotalXp } from '../../data/queries';
import { useSyncStatus, type SyncStatus } from '../../data/sync';
import { toggleTheme, useTheme } from '../../app/theme';
import { Avatar, AvatarPicker } from '../../ui/Avatar';
import { localPref } from '../../app/localPref';
import { useWriteBackfill } from '../../app/useWriteBackfill';

/** Wide screens: the floating menu sits on the left ('side') or is folded into a bar at the top ('top'). Per device. */
export const navModePref = localPref<'side' | 'top'>('nd-nav', 'side', (r) => (r === 'top' ? 'top' : 'side'), (v) => v);

const svg = (d: ReactNode) => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>
);
interface NavItem { to: string; label: string; icon: ReactNode; match?: (p: string) => boolean; wideMatch?: (p: string) => boolean; wideOnly?: boolean }
const NAV: NavItem[] = [
  { to: '/', label: 'Home', icon: svg(<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10" />) },
  { to: '/learn', label: 'Learn', icon: svg(<path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v13c-3-1-6-1-8 1-2-2-5-2-8-1z M12 6v13" />), match: (p) => p.startsWith('/learn') || p.startsWith('/kana'), wideMatch: (p) => p.startsWith('/learn') },
  { to: '/kana', label: 'Kana', icon: svg(<><path d="M5 6h8M9 4v2M6 6c0 4 2 6 5 7M12 6c0 4-3 7-7 8" /><path d="M14 20l3.5-9 3.5 9M15.3 17h4.4" /></>), wideOnly: true },
  { to: '/kanji-chart', label: 'Kanji', icon: svg(<text x="12" y="18.5" textAnchor="middle" fontSize="17" fontWeight="700" fill="currentColor" stroke="none">字</text>), match: (p) => p.startsWith('/kanji-chart'), wideOnly: true },
  { to: '/search', label: 'Search', icon: svg(<><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>), wideOnly: true },
  { to: '/review', label: 'Review', icon: svg(<path d="M20 12a8 8 0 1 1-2.5-5.8M20 4v4h-4" />) },
  { to: '/bank', label: 'Bank', icon: svg(<path d="M4 7h16v13H4zM9 7V4h6v3" />) },
  { to: '/achievements', label: 'Achievements', icon: svg(<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14v4M8 20h8" />), wideOnly: true },
  { to: '/settings', label: 'Settings', icon: svg(<><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></>), wideOnly: true },
];

const SUN = svg(<><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>);
const MOON = svg(<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />);

function ThemeButton({ className = '', vtName }: { className?: string; vtName?: string }) {
  const { theme } = useTheme();
  const label = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
  return (
    <button type="button" onClick={toggleTheme} aria-label={label} title={label} style={vtName ? { viewTransitionName: vtName } : undefined} className={`grid h-9 w-9 place-items-center rounded-xl text-muted hover:bg-surface-2 focus-visible:outline-3 focus-visible:outline-blue ${className}`}>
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
  const now = useStudyNow();
  useWriteBackfill();
  const today = useToday(now);
  const total = useTotalXp();
  const { status } = useSyncStatus();
  const { pathname } = useLocation();
  const sync = SYNC[status];
  const due = today?.due ?? 0;

  const wide = useWide();
  const top = navModePref.use() === 'top';
  const streak = today?.streak ?? 0;
  const level = total?.level ?? 1;
  const xp = total?.xp ?? 0;
  const pctXp = `${Math.round((total?.progress ?? 0) * 100)}%`;
  const [menuOpen, setMenuOpen] = useState(false);
  const compact = useScrollCompact() && !menuOpen;
  const navRef = useRef<HTMLElement>(null);
  const activeKey = menuOpen ? 'me' : NAV.find((n) => !n.wideOnly && (n.match ? n.match(pathname) : n.to === '/' ? pathname === '/' : pathname.startsWith(n.to)))?.to ?? null;
  const navigate = useNavigate();
  const { lens, dragging, hotKey, handlers } = useTabSlide(navRef, activeKey, (key) => (key === 'me' ? setMenuOpen(true) : (setMenuOpen(false), navigate(key))), [compact]);
  const reviewCue = useReviewCue(today?.date ?? null, due, activeKey === '/review');

  // Wide screens: a floating frosted menu, either down the left side or folded into a bar along the top.
  const shellCls = top ? 'md:pt-24' : 'md:pl-[7rem] lg:pl-[18rem]';
  const frameCls = top
    ? 'md:fixed md:inset-x-0 md:top-3 md:z-30 md:mx-auto md:flex md:w-fit md:max-w-[calc(100%-1.5rem)] md:flex-row md:items-center md:gap-1 md:rounded-full md:border-2 md:border-border/60 md:px-2 md:py-1.5 md:shadow-[0_2px_12px_rgb(0_0_0/0.08)]'
    : 'md:fixed md:inset-y-3 md:left-3 md:z-30 md:flex md:w-20 md:flex-col md:gap-2 md:overflow-y-auto md:rounded-3xl md:border-2 md:border-border/60 md:px-3 md:py-5 md:shadow-[0_2px_12px_rgb(0_0_0/0.08)] lg:w-64 lg:px-4';
  const navWideCls = top ? 'md:flex-row md:gap-0.5' : 'md:flex-1 md:flex-col md:justify-start md:gap-1';
  const linkWideCls = top
    ? 'md:rounded-full md:border-0 md:px-3 md:py-2 md:flex-row md:gap-2 xl:text-sm'
    : 'md:rounded-xl md:border-2 md:py-2.5 lg:flex-row lg:justify-start lg:gap-4 lg:px-3 lg:text-[15px]';
  const labelWideCls = top ? 'md:sr-only xl:not-sr-only' : 'md:sr-only lg:not-sr-only';
  const badgeWideCls = top ? 'md:right-0 md:top-0 xl:static' : 'md:right-1.5 md:top-0.5 lg:static lg:ml-auto';
  const foldLabel = top ? 'Move the menu to the side' : 'Fold the menu to the top';
  // Names for the side <-> top morph: each piece glides from its old place to its new one (wide screens only).
  const vt = (name: string): React.CSSProperties | undefined => (wide ? { viewTransitionName: `nd-${name}` } : undefined);

  return (
    <div style={{ '--float-top': top ? '5.75rem' : '0.75rem' } as React.CSSProperties} className={`mx-auto flex min-h-dvh max-w-md flex-col bg-surface md:mx-0 md:max-w-none ${shellCls}`}>
      {/* Phone: streak, XP, sync, theme and settings open from the avatar at the end of the tab bar. */}
      <AvatarPanel open={menuOpen} onClose={() => setMenuOpen(false)} streak={streak} level={level} xp={xp} pctXp={pctXp} sync={sync} />

      {/* On md+ this wrapper is the floating menu; on phones it vanishes and only the bottom nav shows. */}
      <div style={vt('menu')} className={`contents glass ${frameCls}`}>
        <div className={`hidden md:flex ${top ? 'items-center' : 'flex-col items-center gap-2 pb-3 lg:flex-row lg:justify-between lg:gap-1'}`}>
          <Link to="/" aria-label="Nihongo Dojo home" title="Nihongo Dojo" style={vt('logo')} className={`flex items-center gap-3 rounded-xl focus-visible:outline-3 focus-visible:outline-blue ${top ? 'px-2' : 'px-1 lg:px-2'}`}>
            <span lang="ja" className={`${top ? 'text-2xl' : 'text-4xl'} font-extrabold leading-none text-primary-text`}>道</span>
            {!top ? <span className="hidden whitespace-nowrap text-xl font-extrabold tracking-tight text-primary-text lg:inline">Nihongo Dojo</span> : null}
          </Link>
          {!top ? <FoldButton top={top} label={foldLabel} /> : null}
        </div>

        <nav ref={navRef} {...(wide ? {} : handlers)} aria-label="Main" data-compact={compact} className={`group glass border-2 border-border/60 shadow-[0_2px_12px_rgb(0_0_0/0.08)] fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-md justify-around rounded-3xl transition-all duration-300 max-md:data-[compact=true]:inset-x-14 max-md:data-[compact=true]:rounded-full touch-pan-y md:static md:inset-x-auto md:rounded-none md:border-0 md:shadow-none md:backdrop-blur-none md:z-auto md:mx-0 md:max-w-none md:bg-transparent md:pb-0 md:before:hidden ${navWideCls}`}>
          {lens && !wide ? <span aria-hidden data-drag={dragging} className="tab-lens pointer-events-none absolute inset-y-1 z-0 rounded-[18px] bg-blue/12 group-data-[compact=true]:rounded-full md:hidden" style={{ left: lens.left, width: lens.width, transition: lens.instant ? 'none' : undefined }} /> : null}
          {NAV.map((n) => {
            const phoneActive = n.match ? n.match(pathname) : n.to === '/' ? pathname === '/' : pathname.startsWith(n.to);
            const wideActive = (n.wideMatch ?? n.match) ? (n.wideMatch ?? n.match)!(pathname) : n.to === '/' ? pathname === '/' : pathname.startsWith(n.to);
            const active = wide ? wideActive : phoneActive;
            return (
              <NavLink key={n.to} to={n.to} end={n.to === '/'} title={wide ? n.label : undefined} style={vt(`tab-${n.label.toLowerCase()}`)} data-tab={n.wideOnly ? undefined : n.to} draggable={false} aria-current={active ? 'page' : undefined} aria-label={n.to === '/review' && due > 0 ? `${n.label}, ${due} due` : undefined} className={`relative z-10 min-h-16 flex-1 select-none transition-all duration-300 max-md:group-data-[compact=true]:min-h-11 flex-col items-center justify-center gap-0.5 text-xs font-extrabold uppercase tracking-wide focus-visible:outline-3 focus-visible:outline-blue md:min-h-0 md:flex-none ${linkWideCls} ${n.wideOnly ? 'hidden md:flex' : 'flex'} ${(wide ? phoneActive : hotKey === n.to) ? 'text-blue' : 'text-muted'} ${wideActive ? 'md:border-blue md:bg-blue/10 md:text-blue' : 'md:border-transparent md:text-muted md:hover:bg-surface-2'} ${phoneActive && !wideActive ? 'md:text-muted' : ''}`}>
                {n.to === '/review' && reviewCue ? <ReviewCueIcon icon={n.icon} /> : n.icon}
                <span className={`max-h-5 overflow-hidden transition-all duration-300 max-md:group-data-[compact=true]:max-h-0 max-md:group-data-[compact=true]:opacity-0 ${labelWideCls}`}>{n.label}</span>
                {n.to === '/review' && due > 0 ? <span className={`absolute right-[28%] top-1.5 hidden min-w-5 md:inline rounded-full bg-danger px-1 text-center text-[11px] font-extrabold text-white ${badgeWideCls}`} aria-hidden>{due > 99 ? '99+' : due}</span> : null}
              </NavLink>
            );
          })}
          <button type="button" data-tab="me" onClick={() => setMenuOpen((v) => !v)} aria-expanded={menuOpen} aria-controls="avatar-menu" aria-label={`Me: streak ${streak} days, level ${level}`}
            className={`relative z-10 flex min-h-16 flex-1 select-none flex-col items-center justify-center gap-0.5 text-xs font-extrabold uppercase tracking-wide ${hotKey === 'me' ? 'text-blue' : 'text-muted'} transition-all duration-300 group-data-[compact=true]:min-h-11 md:hidden`}>
            <span className="relative">
              <Avatar size={30} className={menuOpen ? 'ring-blue' : ''} />
              <span aria-hidden className="absolute -bottom-1 -right-2 rounded-full bg-surface px-1 text-[10px] leading-4 font-extrabold text-warning-dark ring-1 ring-border">🔥{streak}</span>
            </span>
            <span className="max-h-5 overflow-hidden transition-all duration-300 group-data-[compact=true]:max-h-0 group-data-[compact=true]:opacity-0">Me</span>
          </button>
        </nav>

        {top ? (
          <div className="hidden items-center gap-1 border-l-2 border-border/60 pl-2 md:flex">
            <span aria-label={`Streak ${streak} days`} title={`${streak} day streak`} style={vt('streak')} className="flex items-center gap-1 px-1 text-sm font-extrabold text-warning-dark"><span aria-hidden>🔥</span>{streak}</span>
            <span aria-label={`Level ${level}, ${xp} XP`} title={`Lv ${level} · ${xp} XP`} className="px-1 text-sm font-extrabold text-blue-dark">Lv {level}</span>
            <span role="img" aria-label={sync.label} title={sync.label} className={`mx-1 h-2.5 w-2.5 rounded-full ${sync.color}`} />
            <ThemeButton vtName="nd-theme" />
            <FoldButton top={top} label={foldLabel} />
          </div>
        ) : (
          <div className="hidden flex-col gap-3 md:flex">
            <div className="flex flex-col items-center gap-2 rounded-2xl border-2 border-border/60 p-2 lg:items-stretch lg:p-3">
              <span aria-label={`Streak ${streak} days`} style={vt('streak')} className="flex items-center justify-center gap-2 font-extrabold text-warning-dark lg:justify-start">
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
              <ThemeButton vtName={wide ? 'nd-theme' : undefined} className="self-center lg:self-start" />
            </div>
          </div>
        )}
      </div>

      <main style={vt('main')} className="flex-1 pt-[env(safe-area-inset-top)] pb-32 md:pt-0 md:pb-10">
        <div className="md:mx-auto md:w-full md:max-w-5xl md:px-4 lg:px-8">
          <Outlet />
          <ScrollTopButton />
        </div>
      </main>
    </div>
  );
}

/** Switches the menu between side and top with an iPad-style morph: the card reshapes into the bar while every tab,
 *  the logo and the buttons glide to their new spots (View Transitions). Plain switch where unsupported or with
 *  Reduce Motion on. */
function morphMenu(mode: 'side' | 'top') {
  const apply = () => flushSync(() => navModePref.set(mode));
  const doc = document as Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } };
  const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!doc.startViewTransition || reduce) { apply(); return; }
  const root = document.documentElement;
  root.classList.add('menu-morph');
  doc.startViewTransition(apply).finished.finally(() => root.classList.remove('menu-morph'));
}

/** Wide screens: folds the side menu up into a top bar, or opens it back out to the side. */
function FoldButton({ top, label }: { top: boolean; label: string }) {
  return (
    <button type="button" onClick={() => morphMenu(top ? 'side' : 'top')} aria-label={label} title={label} style={{ viewTransitionName: 'nd-fold' }}
      className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-muted hover:bg-surface-2 focus-visible:outline-3 focus-visible:outline-blue">
      {top
        ? <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M9 4v16M14 10l2 2-2 2" /></svg>
        : <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M3 9h18M10 15l2-2 2 2" /></svg>}
    </button>
  );
}

/** iPhone-style tab bar: a glass lens sits under the current tab; press and slide along the bar to move it, and
 *  lift to open the tab under your finger. A plain tap still works as a normal link. */
function useTabSlide(navRef: React.RefObject<HTMLElement | null>, activeKey: string | null, go: (key: string) => void, deps: unknown[]) {
  // instant: placed because the bar changed size (shrinking on scroll), so it follows the tab with no lag or bounce.
  const [lens, setLens] = useState<{ left: number; width: number; instant?: boolean } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [dragKey, setDragKey] = useState<string | null>(null);
  const drag = useRef<{ x0: number; id: number; key: string | null; moved: boolean } | null>(null);
  const tabs = () => [...(navRef.current?.querySelectorAll<HTMLElement>('[data-tab]') ?? [])].filter((el) => el.offsetParent);
  const place = useCallback((key: string | null, instant = false) => {
    const el = tabs().find((t) => t.dataset.tab === key);
    setLens(el ? { left: el.offsetLeft + 4, width: el.offsetWidth - 8, instant } : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useLayoutEffect(() => {
    if (!drag.current?.moved) place(activeKey);
    const nav = navRef.current;
    if (!nav || typeof ResizeObserver !== 'function') return;
    const ro = new ResizeObserver(() => !drag.current?.moved && place(activeKey, true));
    // The tabs animate their size with the bar: settle the lens exactly once they finish.
    const settle = (e: TransitionEvent) => { if (!drag.current?.moved && e.target !== nav.querySelector('.tab-lens')) place(activeKey, true); };
    nav.addEventListener('transitionend', settle);
    ro.observe(nav);
    return () => { ro.disconnect(); nav.removeEventListener('transitionend', settle); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeKey, place, ...deps]);
  const keyAt = (x: number) => tabs().find((t) => { const r = t.getBoundingClientRect(); return x >= r.left && x <= r.right; })?.dataset.tab ?? null;
  const handlers = {
    onPointerDown: (e: React.PointerEvent) => { drag.current = { x0: e.clientX, id: e.pointerId, key: keyAt(e.clientX), moved: false }; },
    onPointerMove: (e: React.PointerEvent) => {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      if (!d.moved && Math.abs(e.clientX - d.x0) < 10) return;
      if (!d.moved) { d.moved = true; setDragging(true); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }
      const nav = navRef.current!;
      const r = nav.getBoundingClientRect();
      const under = tabs().find((t) => t.dataset.tab === keyAt(e.clientX));
      const w = under?.offsetWidth ? under.offsetWidth - 8 : 56;
      const left = Math.max(4, Math.min(r.width - w - 4, e.clientX - r.left - w / 2));
      setLens({ left, width: w });
      d.key = keyAt(e.clientX) ?? d.key;
      setDragKey(d.key);
    },
    onPointerUp: (e: React.PointerEvent) => {
      const d = drag.current;
      drag.current = null;
      if (!d || !d.moved) return;
      e.preventDefault();
      setDragging(false);
      setDragKey(null);
      if (d.key) { place(d.key); go(d.key); } else place(activeKey);
    },
    onPointerCancel: () => { drag.current = null; setDragging(false); setDragKey(null); place(activeKey); },
    onClickCapture: (e: React.MouseEvent) => { if (dragging) e.preventDefault(); },
  };
  // hotKey: the tab that should look selected (blue), always the one under the lens.
  return { lens, dragging, hotKey: dragging && dragKey ? dragKey : activeKey, handlers };
}

/** The waiting-reviews icon: a red dot, and one short wiggle at a time so nothing is animating in between. */
const WIGGLE_EVERY_MS = 2600;
function ReviewCueIcon({ icon }: { icon: ReactNode }) {
  const [wiggle, setWiggle] = useState(false);
  useEffect(() => {
    const id = window.setInterval(() => setWiggle(true), WIGGLE_EVERY_MS);
    return () => window.clearInterval(id);
  }, []);
  return (
    <span data-wiggle={wiggle} onAnimationEnd={() => setWiggle(false)} className="review-cue relative max-md:inline-flex">
      {icon}
      <span aria-hidden className="absolute -right-1 -top-0.5 h-2.5 w-2.5 rounded-full bg-danger ring-2 ring-surface md:hidden" />
    </span>
  );
}

/** Phone tab bar cue for reviews: the Review icon wiggles with a red dot while reviews are waiting that you haven't
 *  looked at yet. Opening the Review tab clears it until new reviews arrive or a new day starts. */
const CUE_KEY = 'nd-review-seen';
function useReviewCue(date: string | null, due: number, onReview: boolean): boolean {
  const [seen, setSeen] = useState(() => { try { return localStorage.getItem(CUE_KEY) ?? ''; } catch { return ''; } });
  const [seenDate, seenDue] = seen.split('|');
  useEffect(() => {
    if (!onReview || !date) return;
    const v = `${date}|${due}`;
    if (v === seen) return;
    try { localStorage.setItem(CUE_KEY, v); } catch { /* private mode */ }
    setSeen(v);
  }, [onReview, date, due, seen]);
  if (!date || due === 0 || onReview) return false;
  return seenDate !== date || due > Number(seenDue || 0);
}

/** Hides the phone tab bar's labels while scrolling down (like Safari), shows them again on scroll up or near the top. */
function useScrollCompact(): boolean {
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const d = y - last;
      if (y < 40) setCompact(false);
      else if (d > 6) setCompact(true);
      else if (d < -6) setCompact(false);
      if (Math.abs(d) > 6 || y < 40) last = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return compact;
}

/** Phone-only panel above the tab bar: streak, XP, sync, theme, awards, settings and avatar choice. */
function AvatarPanel({ open, onClose, streak, level, xp, pctXp, sync }: { open: boolean; onClose: () => void; streak: number; level: number; xp: number; pctXp: string; sync: { color: string; label: string } }) {
  const [picking, setPicking] = useState(false);
  const { pathname } = useLocation();
  const [path, setPath] = useState(pathname);
  if (path !== pathname) { setPath(pathname); if (open) onClose(); }
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <>
      <div className="fixed inset-0 z-30 md:hidden" aria-hidden onClick={() => { setPicking(false); onClose(); }} />
      <div id="avatar-menu" role="dialog" aria-label="Your stats and settings" className={`glass border-2 border-border/60 shadow-xl anim-pop fixed right-3 z-40 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+5rem)] w-72 origin-bottom-right space-y-3 rounded-3xl p-4 md:hidden`}>
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => setPicking((v) => !v)} aria-label="Change avatar" className="relative">
            <Avatar size={52} />
            <span aria-hidden className="absolute -bottom-1 -right-1 grid h-5 w-5 place-items-center rounded-full bg-blue text-[11px] text-white">✎</span>
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1 text-lg font-extrabold text-warning-dark"><span aria-hidden>🔥</span>{streak} day streak</div>
            <div className="flex items-center gap-2 text-xs font-bold text-muted"><span className={`h-2.5 w-2.5 rounded-full ${sync.color}`} />{sync.label}</div>
          </div>
        </div>
        {picking ? <AvatarPicker onPicked={() => setPicking(false)} /> : (
          <>
            <div aria-label={`Level ${level}, ${xp} XP`} className="space-y-1 text-sm font-extrabold text-blue-dark">
              <div>Lv {level} · {xp} XP</div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-border" aria-hidden><div className="h-full rounded-full bg-blue" style={{ width: pctXp }} /></div>
            </div>
            <div className="flex gap-2">
              <ThemeButton className="h-11 w-11 border-2 border-border" />
              <Link to="/achievements" className="flex flex-1 items-center justify-center rounded-xl border-2 border-border text-sm font-extrabold">🏆 Awards</Link>
              <Link to="/settings" aria-label="Settings" className="grid h-11 w-11 place-items-center rounded-xl border-2 border-border text-muted">{NAV[NAV.length - 1]!.icon}</Link>
            </div>
          </>
        )}
      </div>
    </>
  );
}
