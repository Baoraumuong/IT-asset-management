create table if not exists public.asset_requests (
  request_id uuid primary key default gen_random_uuid(),
  request_type text not null check (
    request_type in ('new_resource', 'check_in', 'replace_broken', 'purchase')
  ),
  status text not null default 'pending_admin' check (
    status in (
      'pending_admin',
      'pending_manager',
      'approved',
      'rejected',
      'fulfilled',
      'completed'
    )
  ),
  requester_id uuid references public.users(user_id) on delete set null,
  asset_id uuid references public.assets(asset_id) on delete set null,
  requested_asset_name text,
  category text,
  reason text,
  estimated_cost numeric,
  admin_note text,
  manager_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists asset_requests_requester_id_idx
  on public.asset_requests(requester_id);

create index if not exists asset_requests_status_idx
  on public.asset_requests(status);

alter table public.asset_requests enable row level security;

create policy "Users can view their own asset requests"
  on public.asset_requests
  for select
  using (requester_id = auth.uid());

create policy "Users can create their own asset requests"
  on public.asset_requests
  for insert
  with check (requester_id = auth.uid());

create policy "Staff can manage asset requests"
  on public.asset_requests
  for all
  using (
    exists (
      select 1
      from public.users
      where users.user_id = auth.uid()
        and lower(users.role) in ('admin', 'manager')
    )
  )
  with check (
    exists (
      select 1
      from public.users
      where users.user_id = auth.uid()
        and lower(users.role) in ('admin', 'manager')
    )
  );
