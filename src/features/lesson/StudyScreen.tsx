import type { ReactNode } from 'react';
import { Button } from '../../ui/Button';

/** Full-screen centred message used by study flows (loading, errors, gates). */
export function StudyScreen({ emoji, title, children, actions }: { emoji?: string; title: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mx-auto flex h-dvh max-w-md md:max-w-lg flex-col items-center justify-center gap-4 bg-surface px-6 text-center">
      {emoji ? <div className="anim-bounce-in" aria-hidden><div className="anim-float text-6xl">{emoji}</div></div> : null}
      <h1 className="anim-fade-up text-2xl font-extrabold">{title}</h1>
      {children ? <div className="font-semibold text-muted">{children}</div> : null}
      {actions ? <div className="flex w-full flex-col gap-2">{actions}</div> : null}
    </div>
  );
}

export function LoadingScreen() {
  return <StudyScreen emoji="⏳" title="Loading…" />;
}

export function BackButton({ onClick, label = 'Back' }: { onClick: () => void; label?: string }) {
  return <Button block variant="outline" onClick={onClick}>{label}</Button>;
}
