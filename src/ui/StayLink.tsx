import { createContext, useContext, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

/** True inside a panel shown over a lesson: following a link would leave the lesson and lose its progress. */
export const StayHere = createContext(false);
export const useStayHere = () => useContext(StayHere);

/** A Link, or plain text when inside a lesson panel (StayHere). */
export function StayLink({ to, className, plainClassName, children }: { to: string; className?: string; plainClassName?: string; children: ReactNode }) {
  return useStayHere() ? <div className={plainClassName ?? className}>{children}</div> : <Link to={to} className={className}>{children}</Link>;
}
