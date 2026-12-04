-- Fitness Pro: one row per account, holding that person's whole diary as JSON.
-- Row level security means a signed-in user can only ever touch their own row.

create table if not exists public.user_data (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  state jsonb not null,
  updated_at timestamptz not null default now(),
  constraint user_data_size check (octet_length(state::text) < 5000000)
);

alter table public.user_data enable row level security;

revoke all on public.user_data from anon;
grant select, insert, update, delete on public.user_data to authenticated;

create policy "read own data" on public.user_data
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "insert own data" on public.user_data
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "update own data" on public.user_data
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "delete own data" on public.user_data
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Lets a signed-in user delete their own account. Their row above goes with it.
create or replace function public.delete_account()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from auth.users where id = (select auth.uid());
$$;

revoke all on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;

-- Photo estimates. Only the photo-estimate function (service role) reads or
-- writes these tables; signed-in users and anonymous visitors get no access.
create table if not exists public.photo_access (
  email text primary key check (email = lower(email)),
  added_at timestamptz not null default now()
);
create table if not exists public.photo_usage (
  user_id uuid not null references auth.users on delete cascade,
  day date not null,
  n integer not null default 0,
  primary key (user_id, day)
);
alter table public.photo_access enable row level security;
alter table public.photo_usage enable row level security;
revoke all on public.photo_access, public.photo_usage from anon, authenticated;
