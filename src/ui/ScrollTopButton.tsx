import { useEffect, useState } from 'react';

/** Small frosted round button that appears after you scroll down a long page; tap to go back to the top. */
export function ScrollTopButton() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const on = () => setShow(window.scrollY > 600);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  const toTop = () => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  };
  return (
    <button type="button" onClick={toTop} aria-label="Scroll to top" title="Scroll to top" tabIndex={show ? 0 : -1} aria-hidden={!show}
      className={`glass fixed right-4 z-30 grid h-11 w-11 place-items-center rounded-full border-2 border-border/60 text-text shadow-[0_2px_12px_rgb(0_0_0/0.12)] transition duration-200 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+5rem)] md:bottom-6 md:right-6 ${show ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0'}`}>
      <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
    </button>
  );
}
