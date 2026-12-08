-- 在 Supabase Dashboard -> SQL Editor 貼上執行一次即可完成雲端同步資料表設定
create table if not exists public.user_sync_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_sync_state enable row level security;

grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.user_sync_state to authenticated;

create policy "Users manage own sync state"
  on public.user_sync_state
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
