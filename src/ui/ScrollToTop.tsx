import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';

/** New screen, start at the top. Without this a page opened from a scrolled Home kept Home's scroll position, which on
 *  iPhone left full-screen study screens shifted down with a gap under the Continue button. */
export function ScrollToTop() {
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}
