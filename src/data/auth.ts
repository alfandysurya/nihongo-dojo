// Supabase auth: email OTP (6-digit code typed in the app) and Google. Sync is disabled when env vars are missing.
import { useEffect, useState } from 'react';
import { requireSupabase, supabase } from './supabase';

export const syncConfigured: boolean = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);

/** Show Google sign-in only after the Google provider is enabled in Supabase (set VITE_GOOGLE_AUTH=true). */
export const googleEnabled: boolean = import.meta.env.VITE_GOOGLE_AUTH === 'true';

export async function sendEmailCode(email: string): Promise<void> {
  const { error } = await requireSupabase().auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: window.location.origin + import.meta.env.BASE_URL } });
  if (error) throw error;
}
export async function verifyEmailCode(email: string, code: string): Promise<void> {
  const { error } = await requireSupabase().auth.verifyOtp({ email, token: code, type: 'email' });
  if (error) throw error;
}
export async function signInWithGoogle(): Promise<void> {
  const { error } = await requireSupabase().auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin + import.meta.env.BASE_URL },
  });
  if (error) throw error;
}
export async function signOut(): Promise<void> {
  const { error } = await requireSupabase().auth.signOut();
  if (error) throw error;
}

type Session = { email: string | null; userId: string | null };

export type AuthState = { status: 'loading' } | { status: 'signedOut' } | { status: 'signedIn'; email: string | null; userId: string };

/** Sign-in state for the app gate. The session is kept in localStorage, so this resolves offline too. */
export function useAuthState(): AuthState {
  const [state, setState] = useState<AuthState>({ status: 'loading' });
  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    const apply = (s: { user: { id: string; email?: string | null } } | null) => {
      if (alive) setState(s ? { status: 'signedIn', email: s.user.email ?? null, userId: s.user.id } : { status: 'signedOut' });
    };
    void supabase.auth.getSession().then(({ data }) => apply(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => apply(s));
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, []);
  return state;
}

export function useSession(): Session | null {
  const [session, setSession] = useState<Session | null>(null);
  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    const toSession = (s: { user: { id: string; email?: string | null } } | null): Session | null =>
      s ? { email: s.user.email ?? null, userId: s.user.id } : null;
    void supabase.auth.getSession().then(({ data }) => { if (alive) setSession(toSession(data.session)); });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => { if (alive) setSession(toSession(s)); });
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, []);
  return supabase ? session : null;
}
