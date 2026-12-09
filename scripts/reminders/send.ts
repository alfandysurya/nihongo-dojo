// Hourly study reminders. Run by .github/workflows/reminders.yml.
// Needs: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT.
import { createClient } from '@supabase/supabase-js';
import webpush from 'web-push';
import { endOfLocalDay, localNow, remindersFor, type Sub, type UserState } from './plan.ts';

const env = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`Missing ${k}`);
  return v;
};

async function main() {
  const sb = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
  webpush.setVapidDetails(env('VAPID_SUBJECT'), env('VAPID_PUBLIC_KEY'), env('VAPID_PRIVATE_KEY'));
  const now = new Date();

  const { data: subs, error } = await sb.from('push_subscriptions').select('endpoint,user_id,tz,vocab_hour,review_hour,last_vocab_date,last_review_date,p256dh,auth');
  if (error) throw error;
  console.log(`${subs.length} subscription(s)`);

  const stateCache = new Map<string, UserState>();
  for (const s of subs as (Sub & { p256dh: string; auth: string })[]) {
    const key = `${s.user_id}|${s.tz}`;
    let state = stateCache.get(key);
    if (!state) {
      const { date } = localNow(now, s.tz);
      const cutoff = endOfLocalDay(now, s.tz);
      const { count } = await sb.from('rows').select('key', { count: 'exact', head: true })
        .eq('user_id', s.user_id).eq('tbl', 'cards')
        .gte('data->stage', 1).lte('data->dueAt', cutoff).neq('data->orphaned', true);
      const { data: vod } = await sb.from('rows').select('data').eq('user_id', s.user_id).eq('tbl', 'vocabOfDay').eq('key', date).maybeSingle();
      state = { dueToday: count ?? 0, vocabDoneToday: Boolean((vod?.data as { action?: string } | undefined)?.action) };
      stateCache.set(key, state);
    }

    for (const r of remindersFor(s, state, now)) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ title: r.title, body: r.body, path: r.path, tag: r.tag }), { TTL: 3 * 3600 });
        const { date } = localNow(now, s.tz);
        await sb.from('push_subscriptions').update(r.kind === 'vocab' ? { last_vocab_date: date } : { last_review_date: date }).eq('endpoint', s.endpoint);
        console.log(`sent ${r.kind}`);
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) {
          await sb.from('push_subscriptions').delete().eq('endpoint', s.endpoint);
          console.log('removed an expired subscription');
        } else {
          console.error(`push failed (${code ?? 'no status'})`);
        }
      }
    }
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
