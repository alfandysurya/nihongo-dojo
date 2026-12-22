import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DEFAULT_LAYOUT, HOME_SECTIONS, homeLayoutPref, move, setHidden, type HomeSectionId } from '../../app/homeLayout';
import { greetingFor, namePref } from '../../app/profile';
import { Modal } from '../../ui/Modal';

/** Updates once a minute so the greeting follows the clock. */
function useHour(): number {
  const [h, setH] = useState(() => new Date().getHours());
  useEffect(() => {
    const t = window.setInterval(() => setH(new Date().getHours()), 60_000);
    const vis = () => setH(new Date().getHours());
    document.addEventListener('visibilitychange', vis);
    return () => { window.clearInterval(t); document.removeEventListener('visibilitychange', vis); };
  }, []);
  return h;
}

/** Home header: the Nihongo Dojo logo and name, and a greeting for the time of day with your name. */
export function HomeHeader({ className = '', onCustomize }: { className?: string; onCustomize: () => void }) {
  const name = namePref.use();
  const g = greetingFor(useHour());
  return (
    <header className={`anim-fade-up flex flex-col gap-3 ${className}`}>
      {/* Wide screens already show the logo in the menu, so it only shows here on phones. */}
      <div className="flex items-center gap-2.5 md:hidden">
        <span aria-hidden lang="ja" className="grid h-10 w-10 place-items-center rounded-xl border-b-4 border-primary-edge bg-primary-fill text-2xl font-extrabold leading-none text-white">道</span>
        <span className="flex-1 text-xl font-extrabold tracking-tight text-primary-text">Nihongo Dojo</span>
      </div>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-extrabold leading-tight">
            <span lang="ja">{g.ja}</span>{name ? `, ${name}` : ''}!
          </h1>
          <p className="text-sm font-semibold text-muted">
            {g.romaji} · {g.en}
            {!name ? <> · <Link to="/settings" className="font-extrabold text-blue">Add your name</Link></> : null}
          </p>
        </div>
        <Link to="/search" aria-label="Search" title="Search" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 focus-visible:outline-3 focus-visible:outline-blue">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
        </Link>
        <button type="button" onClick={onCustomize} aria-label="Customize Home" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-lg text-muted hover:bg-surface-2">✏️</button>
      </div>
    </header>
  );
}

/** Reorder, hide and add back Home sections. Saved on this device. */
export function HomeLayoutEditor({ open, onClose, available }: { open: boolean; onClose: () => void; available: (id: HomeSectionId) => boolean }) {
  const layout = homeLayoutPref.use();
  const label = (id: HomeSectionId) => HOME_SECTIONS.find((s) => s.id === id)!.label;
  const shown = layout.order.filter((id) => !layout.hidden.includes(id));
  const hidden = layout.order.filter((id) => layout.hidden.includes(id));
  const btn = 'grid h-9 w-9 place-items-center rounded-lg border-2 border-border text-sm font-extrabold disabled:opacity-30';
  return (
    <Modal open={open} title="Customize Home" onClose={onClose}
      actions={<><button type="button" className="mr-auto text-sm font-bold text-muted" onClick={() => homeLayoutPref.set(DEFAULT_LAYOUT)}>Reset</button><button type="button" className="rounded-xl bg-primary-fill px-5 py-2 font-extrabold text-white" onClick={onClose}>Done</button></>}>
      <div className="max-h-[60dvh] space-y-4 overflow-y-auto">
        <ul className="space-y-2" aria-label="Sections on Home">
          {shown.map((id, i) => (
            <li key={id} className="flex items-center gap-2 rounded-xl border-2 border-border px-3 py-2">
              <span className="flex-1 font-bold text-text">
                {label(id)}
                {!available(id) ? <span className="block text-xs font-semibold text-muted">Shows up when there's something to show</span> : null}
              </span>
              <button type="button" className={btn} aria-label={`Move ${label(id)} up`} disabled={i === 0} onClick={() => homeLayoutPref.set(move(layout, id, -1))}>↑</button>
              <button type="button" className={btn} aria-label={`Move ${label(id)} down`} disabled={i === shown.length - 1} onClick={() => homeLayoutPref.set(move(layout, id, 1))}>↓</button>
              <button type="button" className={`${btn} text-danger`} aria-label={`Remove ${label(id)}`} onClick={() => homeLayoutPref.set(setHidden(layout, id, true))}>✕</button>
            </li>
          ))}
        </ul>
        {hidden.length ? (
          <div>
            <div className="mb-2 text-sm font-extrabold text-muted">Add a section</div>
            <ul className="space-y-2">
              {hidden.map((id) => (
                <li key={id}>
                  <button type="button" onClick={() => homeLayoutPref.set(setHidden(layout, id, false))} className="flex w-full items-center gap-2 rounded-xl border-2 border-dashed border-border px-3 py-2 text-left font-bold text-text hover:bg-surface-2">
                    <span className="grid h-7 w-7 place-items-center rounded-full bg-primary-fill text-white">+</span>{label(id)}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
