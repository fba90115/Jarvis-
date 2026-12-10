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

-- View-only sharing. A person can make one secret link for their diary and
-- delete it again. Anyone holding the link can read the diary through
-- shared_diary(), which hands back food, exercise, water, weights and targets
-- only: no email, no profile, no way to write.
create table if not exists public.share_links (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  token text not null unique check (token ~ '^[A-Za-z0-9_-]{32,64}$'),
  created_at timestamptz not null default now()
);

alter table public.share_links enable row level security;

revoke all on public.share_links from anon, authenticated;
grant select, insert, delete on public.share_links to authenticated;

create policy "read own link" on public.share_links
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "make own link" on public.share_links
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "remove own link" on public.share_links
  for delete to authenticated using ((select auth.uid()) = user_id);

create or replace function public.shared_diary(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'days', coalesce(d.state -> 'days', '{}'::jsonb),
    'weights', coalesce(d.state -> 'weights', '[]'::jsonb),
    'goals', d.state -> 'goals',
    'updatedAt', d.updated_at)
  from public.share_links s
  join public.user_data d on d.user_id = s.user_id
  where p_token ~ '^[A-Za-z0-9_-]{32,64}$' and s.token = p_token;
$$;

revoke all on function public.shared_diary(text) from public;
grant execute on function public.shared_diary(text) to anon, authenticated;
