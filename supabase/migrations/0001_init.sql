-- Nihongo Dojo sync backend: one generic rows table, LWW push, generations.
create table if not exists public.account (
  user_id uuid primary key references auth.users (id) on delete cascade,
  generation int not null default 0
);

create table if not exists public.rows (
  user_id uuid not null references auth.users (id) on delete cascade,
  tbl text not null,
  key text not null,
  data jsonb not null,
  updated_at bigint not null,
  generation int not null default 0,
  seq bigserial,
  primary key (user_id, tbl, key)
);
create index if not exists rows_user_seq on public.rows (user_id, seq);

alter table public.account enable row level security;
alter table public.rows enable row level security;

create policy account_select on public.account for select using (user_id = auth.uid());
create policy account_insert on public.account for insert with check (user_id = auth.uid());
create policy account_update on public.account for update using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy rows_select on public.rows for select using (user_id = auth.uid());
create policy rows_insert on public.rows for insert with check (user_id = auth.uid());
create policy rows_update on public.rows for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy rows_delete on public.rows for delete using (user_id = auth.uid());

-- push_rows(rows): each element {tbl, key, data, updated_at, generation}.
-- LWW by updated_at; first write wins for vocabOfDay (unless the stored action is empty), achievements and freezes.
-- Rows from an older generation are rejected. Returns {rejected: [{tbl,key,data,updated_at}], server_ms, generation}.
create or replace function public.push_rows(rows jsonb)
returns json
language plpgsql
security invoker
as $$
declare
  uid uuid := auth.uid();
  acct_gen int;
  elem jsonb;
  ex public.rows%rowtype;
  rejected jsonb := '[]'::jsonb;
  g int;
  t text;
  k text;
  u bigint;
  accept boolean;
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  insert into public.account (user_id) values (uid) on conflict (user_id) do nothing;
  select a.generation into acct_gen from public.account a where a.user_id = uid;

  for elem in select * from jsonb_array_elements(coalesce(push_rows.rows, '[]'::jsonb)) loop
    t := elem ->> 'tbl';
    k := elem ->> 'key';
    u := (elem ->> 'updated_at')::bigint;
    g := coalesce((elem ->> 'generation')::int, 0);

    select * into ex from public.rows r where r.user_id = uid and r.tbl = t and r.key = k;

    if g < acct_gen then
      if found then
        rejected := rejected || jsonb_build_object('tbl', ex.tbl, 'key', ex.key, 'data', ex.data, 'updated_at', ex.updated_at);
      end if;
      continue;
    end if;

    if not found then
      accept := true;
    elsif t in ('achievements', 'freezes') then
      accept := false;
    elsif t = 'vocabOfDay' then
      accept := coalesce(ex.data ->> 'action', '') = '' and coalesce(elem -> 'data' ->> 'action', '') <> '';
    else
      accept := u >= ex.updated_at;
    end if;

    if accept then
      insert into public.rows (user_id, tbl, key, data, updated_at, generation)
      values (uid, t, k, elem -> 'data', u, g)
      on conflict (user_id, tbl, key) do update
        set data = excluded.data,
            updated_at = excluded.updated_at,
            generation = excluded.generation,
            seq = nextval(pg_get_serial_sequence('public.rows', 'seq'));
    else
      rejected := rejected || jsonb_build_object('tbl', ex.tbl, 'key', ex.key, 'data', ex.data, 'updated_at', ex.updated_at);
    end if;
  end loop;

  return json_build_object(
    'rejected', rejected,
    'server_ms', (extract(epoch from clock_timestamp()) * 1000)::bigint,
    'generation', acct_gen
  );
end;
$$;

-- start_generation(): raises the account generation and deletes the account's server rows (reset / import backup).
create or replace function public.start_generation()
returns int
language plpgsql
security invoker
as $$
declare
  uid uuid := auth.uid();
  gen int;
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  insert into public.account (user_id, generation) values (uid, 1)
    on conflict (user_id) do update set generation = public.account.generation + 1
    returning generation into gen;
  delete from public.rows where user_id = uid;
  return gen;
end;
$$;

-- prune_answers(): drop this user's answers older than 90 days. Call about once a day.
create or replace function public.prune_answers()
returns int
language plpgsql
security invoker
as $$
declare
  n int;
begin
  delete from public.rows
   where user_id = auth.uid()
     and tbl = 'answers'
     and coalesce((data ->> 'at')::bigint, updated_at) < (extract(epoch from now()) * 1000)::bigint - 90::bigint * 86400000;
  get diagnostics n = row_count;
  return n;
end;
$$;

grant execute on function public.push_rows(jsonb) to authenticated;
grant execute on function public.start_generation() to authenticated;
grant execute on function public.prune_answers() to authenticated;
