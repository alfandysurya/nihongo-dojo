import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

/** New screen, start at the top. Without this a page opened from a scrolled Home kept Home's scroll position, which on
 *  iPhone left full-screen study screens shifted down with a gap under the Continue button.
 *  Going Back (POP) restores where that page was scrolled to, so the Kana chart is where you left it. */
export function ScrollToTop() {
  const { pathname, key } = useLocation();
  const type = useNavigationType();
  const saved = useRef(new Map<string, number>());
  const current = useRef(key);
  useEffect(() => {
    const onScroll = () => saved.current.set(current.current, window.scrollY);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useLayoutEffect(() => {
    current.current = key;
    const y = type === 'POP' ? saved.current.get(key) ?? 0 : 0;
    window.scrollTo(0, y);
    if (!y) return;
    // The page may still be loading (lazy chunk, content); retry briefly until it is tall enough.
    let n = 0;
    let raf = 0;
    const tick = () => {
      if (Math.abs(window.scrollY - y) < 2 || ++n > 30) return;
      window.scrollTo(0, y);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [pathname, key, type]);
  return null;
}
