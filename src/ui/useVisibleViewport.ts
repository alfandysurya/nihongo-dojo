import { useEffect, useState, type CSSProperties } from 'react';

/**
 * Pins a full-screen layout to the part of the screen the person can actually see.
 * iPhone Safari does not shrink the page when the keyboard opens; it pans the page up
 * instead, which pushed the question off the top while typing an answer. Tracking the
 * visual viewport keeps header, question and input on screen above the keyboard.
 */
export function useVisibleViewport(): CSSProperties | undefined {
  const [box, setBox] = useState<{ top: number; height: number } | null>(null);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setBox({ top: vv.offsetTop, height: vv.height }));
    };
    // Full-screen study screens: start from the top and stop the page behind from scrolling, so Safari's bars and
    // the visible area settle where the layout expects (opening from a scrolled Home left a gap at top and bottom).
    window.scrollTo(0, 0);
    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    html.style.overflow = 'hidden';
    update();
    const late = window.setTimeout(update, 350); // after Safari's toolbar finishes animating
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(late);
      html.style.overflow = prevOverflow;
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, []);
  if (!box) return undefined;
  return { position: 'fixed', left: 0, right: 0, top: box.top, height: box.height };
}
