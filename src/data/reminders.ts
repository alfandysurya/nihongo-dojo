// Study reminders via Web Push. The app stores this device's push subscription and chosen hours in
// Supabase; an hourly GitHub Actions job (scripts/reminders/send.mjs) sends the notifications.
import { requireSupabase, supabaseConfigured } from './supabase';

export const VAPID_PUBLIC_KEY = (import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined) ?? '';

export interface ReminderPrefs { vocabHour: number | null; reviewHour: number | null }
export const DEFAULT_REMINDERS: ReminderPrefs = { vocabHour: 8, reviewHour: 19 };

export type PushSupport =
  | 'ok'
  | 'needs-install' // iPhone/iPad Safari tab: push only works from the Home Screen app
  | 'unsupported'
  | 'not-configured';

export function isIos(): boolean {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
}

export function isStandalone(): boolean {
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
}

export function pushSupport(): PushSupport {
  if (!supabaseConfigured || !VAPID_PUBLIC_KEY) return 'not-configured';
  const hasApis = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  if (isIos() && !isStandalone()) return 'needs-install';
  return hasApis ? 'ok' : 'unsupported';
}

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function currentSubscription(): Promise<PushSubscription | null> {
  const reg = await navigator.serviceWorker.ready;
  return reg.pushManager.getSubscription();
}

/** Reads this device's saved reminder settings, or null when reminders are off here. */
export async function loadReminders(): Promise<ReminderPrefs | null> {
  if (pushSupport() !== 'ok' || Notification.permission !== 'granted') return null;
  const sub = await currentSubscription();
  if (!sub) return null;
  const { data, error } = await requireSupabase().from('push_subscriptions').select('vocab_hour,review_hour').eq('endpoint', sub.endpoint).maybeSingle();
  if (error || !data) return null;
  return { vocabHour: data.vocab_hour, reviewHour: data.review_hour };
}

/** Asks for permission (must run from a tap), subscribes this device and saves the hours. */
export async function enableReminders(prefs: ReminderPrefs): Promise<void> {
  const sb = requireSupabase();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) throw new Error('Sign in first so reminders know your progress.');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('Notifications are blocked. Allow them for Nihongo Dojo in your phone settings.');
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) }));
  const json = sub.toJSON();
  const { error } = await sb.from('push_subscriptions').upsert({
    endpoint: sub.endpoint,
    user_id: auth.user.id,
    p256dh: json.keys?.p256dh ?? '',
    auth: json.keys?.auth ?? '',
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    vocab_hour: prefs.vocabHour,
    review_hour: prefs.reviewHour,
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
}

export async function disableReminders(): Promise<void> {
  const sub = await currentSubscription();
  if (!sub) return;
  await requireSupabase().from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
  await sub.unsubscribe();
}
