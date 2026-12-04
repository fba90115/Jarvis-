-- Jarvis Fuel: one row per account, holding that person's whole diary as JSON.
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
