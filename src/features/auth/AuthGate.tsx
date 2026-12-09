import { useState, type FormEvent, type ReactNode } from 'react';
import { googleEnabled, sendEmailCode, signInWithGoogle, syncConfigured, useAuthState, verifyEmailCode } from '../../data/auth';
import { Button } from '../../ui/Button';

/** When Supabase is configured, nothing in the app opens until you sign in. Without it (local dev) the app is open. */
export function AuthGate({ children }: { children: ReactNode }) {
  if (!syncConfigured) return <>{children}</>;
  return <Gate>{children}</Gate>;
}

function Gate({ children }: { children: ReactNode }) {
  const auth = useAuthState();
  if (auth.status === 'signedIn') return <>{children}</>;
  if (auth.status === 'loading') return <div className="grid h-full place-items-center text-muted">Loading…</div>;
  return <LoginScreen />;
}

function LoginScreen() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try { await fn(); } catch (e) { setError(friendly(e)); } finally { setBusy(false); }
  };
  const submitEmail = (e: FormEvent) => { e.preventDefault(); void run(async () => { await sendEmailCode(email.trim()); setStep('code'); }); };
  const submitCode = (e: FormEvent) => { e.preventDefault(); void run(() => verifyEmailCode(email.trim(), code.trim())); };

  return (
    <main className="mx-auto flex min-h-full max-w-sm flex-col justify-center gap-6 p-6">
      <div className="text-center">
        <div lang="ja" className="text-6xl font-bold text-primary">道</div>
        <h1 className="mt-2 text-2xl font-extrabold">Nihongo Dojo</h1>
        <p className="mt-1 text-muted">Private app. Sign in to continue.</p>
      </div>
      {step === 'email' ? (
        <form onSubmit={submitEmail} className="flex flex-col gap-3">
          <label className="font-bold" htmlFor="login-email">Email</label>
          <input id="login-email" type="email" required autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)}
            className="min-h-12 rounded-xl border-2 border-border bg-surface-2 px-4 text-base focus:border-blue focus:outline-none" />
          <Button type="submit" disabled={busy || !email.includes('@')} block>{busy ? 'Sending…' : 'Email me a sign-in link'}</Button>
        </form>
      ) : (
        <form onSubmit={submitCode} className="flex flex-col gap-3">
          <p className="rounded-xl bg-surface-2 p-3 text-center">
            Check <b>{email}</b>. Tap <b>Sign in</b> in the email and it opens the app signed in.
            If the email shows a code instead, type it here.
          </p>
          <label className="font-bold" htmlFor="login-code">Code (only if your email has one)</label>
          <input id="login-code" required autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6,10}" maxLength={10} value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            className="min-h-12 rounded-xl border-2 border-border bg-surface-2 px-4 text-center font-mono text-2xl tracking-[0.4em] focus:border-blue focus:outline-none" />
          <Button type="submit" disabled={busy || code.length < 6} block>{busy ? 'Checking…' : 'Sign in'}</Button>
          <Button type="button" variant="ghost" onClick={() => { setStep('email'); setCode(''); }}>Use another email</Button>
        </form>
      )}
      {googleEnabled ? (
        <div className="flex flex-col gap-2">
          <div className="text-center text-sm text-muted">or</div>
          <Button type="button" variant="outline" block disabled={busy} onClick={() => void run(signInWithGoogle)}>Continue with Google</Button>
        </div>
      ) : null}
      {error ? <p role="alert" className="rounded-xl bg-danger-bg p-3 text-center font-bold text-danger-dark">{error}</p> : null}
    </main>
  );
}

function friendly(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (/not allowed|signups? not allowed|database error|allowlist/i.test(msg)) return 'This app is private. That account is not allowed.';
  if (/expired|invalid/i.test(msg)) return 'That code is wrong or expired. Try again or request a new one.';
  if (/rate|too many/i.test(msg)) return 'Too many tries. Wait a minute and try again.';
  return msg;
}
