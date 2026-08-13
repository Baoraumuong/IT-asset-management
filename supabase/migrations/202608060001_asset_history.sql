create table if not exists public.asset_history (
  history_id uuid primary key default gen_random_uuid(),
  action text not null,
  actor_id uuid references public.users(user_id) on delete set null,
  target_user_id uuid references public.users(user_id) on delete set null,
  asset_id uuid references public.assets(asset_id) on delete set null,
  request_id uuid references public.asset_requests(request_id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);

create index if not exists asset_history_actor_id_idx
  on public.asset_history(actor_id);

create index if not exists asset_history_target_user_id_idx
  on public.asset_history(target_user_id);

create index if not exists asset_history_asset_id_idx
  on public.asset_history(asset_id);

create index if not exists asset_history_created_at_idx
  on public.asset_history(created_at desc);

alter table public.asset_history enable row level security;

create policy "Users can read their related asset history"
  on public.asset_history
  for select
  using (actor_id = auth.uid() or target_user_id = auth.uid() or public.is_staff());

create policy "Authenticated users can append asset history"
  on public.asset_history
  for insert
  with check (actor_id = auth.uid());
