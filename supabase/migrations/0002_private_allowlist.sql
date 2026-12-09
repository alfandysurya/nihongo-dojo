-- Private app: only emails in public.allowed_emails can create an account (email code or Google).
-- After running this, add your email (keep it out of the repo):
--   insert into public.allowed_emails (email) values ('you@example.com');

create table if not exists public.allowed_emails (email text primary key);
alter table public.allowed_emails enable row level security; -- no policies: clients can't read or write it

create or replace function public.enforce_email_allowlist()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.allowed_emails a where lower(a.email) = lower(new.email)) then
    raise exception 'Email not allowed: this app is private';
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_email_allowlist on auth.users;
create trigger enforce_email_allowlist
  before insert on auth.users
  for each row execute function public.enforce_email_allowlist();
