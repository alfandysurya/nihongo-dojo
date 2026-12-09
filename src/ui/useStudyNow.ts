import { useEffect, useState } from 'react';
import { studyDate } from '../domain/time';

/** A `now` (ms) that stays fixed within a study day but moves when the day changes (checked every 30s and when the
 *  app comes back to the front), so "today" screens reset at midnight even if the phone kept the page open. */
export function useStudyNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const check = () => setNow((prev) => (studyDate(Date.now()) !== studyDate(prev) ? Date.now() : prev));
    const id = window.setInterval(check, 30_000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', check); window.removeEventListener('focus', check); };
  }, []);
  return now;
}
