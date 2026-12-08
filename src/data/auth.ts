// Supabase auth: email OTP (6-digit code typed in the app) and Google. Sync is disabled when env vars are missing.
export const syncConfigured: boolean = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);
export async function sendEmailCode(email: string): Promise<void> { void email; throw new Error('TODO') }
export async function verifyEmailCode(email: string, code: string): Promise<void> { void email; void code; throw new Error('TODO') }
export async function signInWithGoogle(): Promise<void> { throw new Error('TODO') }
export async function signOut(): Promise<void> { throw new Error('TODO') }
export function useSession(): { email: string | null; userId: string | null } | null { throw new Error('TODO') }
