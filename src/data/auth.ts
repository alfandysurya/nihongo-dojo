// Supabase auth: email OTP (6-digit code typed in the app) and Google. Sync is disabled when env vars are missing.
import { useEffect, useState } from 'react';
import { requireSupabase, supabase } from './supabase';

export const syncConfigured: boolean = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);

export async function sendEmailCode(email: string): Promise<void> {
  const { error } = await requireSupabase().auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
  if (error) throw error;
}
export async function verifyEmailCode(email: string, code: string): Promise<void> {
  const { error } = await requireSupabase().auth.verifyOtp({ email, token: code, type: 'email' });
  if (error) throw error;
}
export async function signInWithGoogle(): Promise<void> {
  const { error } = await requireSupabase().auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin + import.meta.env.BASE_URL + 'settings' },
  });
  if (error) throw error;
}
export async function signOut(): Promise<void> {
  const { error } = await requireSupabase().auth.signOut();
  if (error) throw error;
}

type Session = { email: string | null; userId: string | null };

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
