-- Study reminders: one row per device that turned on notifications.
-- The hourly GitHub Actions job (.github/workflows/reminders.yml) reads this with the service role key.
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  p256dh text not null,
  auth text not null,
  tz text not null default 'UTC',          -- IANA time zone of the device, e.g. Asia/Jakarta
  vocab_hour int check (vocab_hour between 0 and 23),   -- null = no word-of-the-day reminder
  review_hour int check (review_hour between 0 and 23), -- null = no review reminder
  last_vocab_date text,                    -- local YYYY-MM-DD of the last word-of-the-day reminder
  last_review_date text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
create policy push_select on public.push_subscriptions for select using (user_id = auth.uid());
create policy push_insert on public.push_subscriptions for insert with check (user_id = auth.uid());
create policy push_update on public.push_subscriptions for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy push_delete on public.push_subscriptions for delete using (user_id = auth.uid());
