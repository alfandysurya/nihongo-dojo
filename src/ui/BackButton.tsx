import { useNavigate } from 'react-router-dom';
import { goBack } from './goBack';

/** "‹ Back" at the top of a detail page: the page you came from, or `fallback` when it was opened directly.
 *  `phoneOnly` for pages the wide-screen menu already reaches. `onClick` replaces going back (panels over a lesson). */
export function BackButton({ fallback = '/', phoneOnly = false, onClick }: { fallback?: string; phoneOnly?: boolean; onClick?: () => void }) {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={onClick ?? (() => goBack(navigate, fallback))} className={`flex min-h-11 w-fit items-center gap-1 rounded-xl border-2 border-b-4 border-border px-3 py-1 text-sm font-extrabold text-text hover:bg-surface-2 focus-visible:outline-3 focus-visible:outline-blue ${phoneOnly ? 'md:hidden' : ''}`}>
      <span aria-hidden>‹</span> Back
    </button>
  );
}
