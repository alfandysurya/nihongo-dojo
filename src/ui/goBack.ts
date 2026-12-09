import type { NavigateFunction } from 'react-router-dom';

/** ✕ on a full-screen game: back to wherever you opened it from (Home, Review, Learn), or `fallback` when the
 *  page was opened directly. */
export function goBack(navigate: NavigateFunction, fallback = '/'): void {
  const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
  if (idx > 0) navigate(-1);
  else navigate(fallback, { replace: true });
}
