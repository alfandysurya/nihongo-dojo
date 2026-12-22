import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

/** Small floating pill at the top of the screen. */
export function Toast({ children }: { children: ReactNode }) {
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-16 z-50 flex justify-center px-4">
      <div className="animate-[toast-in_0.2s_ease-out] rounded-full border-2 border-b-4 border-secondary-edge bg-secondary-fill px-4 py-2 text-base font-extrabold text-white shadow-lg">{children}</div>
    </div>
  );
}

/** useToast(): render `node` once in your screen, call show(message) to display for ms. */
export function useToast(ms = 1600) {
  const [msg, setMsg] = useState<ReactNode>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const show = useCallback(
    (m: ReactNode) => {
      setMsg(m);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setMsg(null), ms);
    },
    [ms],
  );
  useEffect(() => () => clearTimeout(timer.current), []);
  return { show, node: msg ? <Toast>{msg}</Toast> : null };
}
