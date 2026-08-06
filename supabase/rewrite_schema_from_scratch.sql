-- Rebuild the IT asset management schema from scratch.
-- WARNING: This script drops existing public ITAM tables and all data in them.
-- Run it in the Supabase SQL editor only when you intentionally want a clean schema.

begin;

drop table if exists public.asset_requests cascade;
drop table if exists public.checkout_licenses cascade;
drop table if exists public.checkout_assets cascade;
drop table if exists public.software_licenses cascade;
drop table if exists public.assets cascade;
drop table if exists public.users cascade;

create extension if not exists pgcrypto;

create table public.users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  user_name text not null,
  role text not null default 'user' check (role in ('user', 'admin', 'manager')),
  created_at timestamptz not null default now()
);

create table public.assets (
  asset_id uuid primary key default gen_random_uuid(),
  asset_name text not null,
  category text not null,
  serial text,
  status text not null default 'ready to deploy' check (
    status in ('deployed', 'ready to deploy', 'out for repair', 'out for diagnostics')
  ),
  expiration_date date,
  purchase_cost numeric(12, 2),
  total_count integer not null default 1 check (total_count >= 0),
  created_at timestamptz not null default now()
);

create table public.software_licenses (
  license_id uuid primary key default gen_random_uuid(),
  software_name text not null,
  product_key text,
  expiration_date date,
  total_count integer not null default 1 check (total_count >= 0),
  created_at timestamptz not null default now()
);

create table public.checkout_assets (
  checkout_id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references public.assets(asset_id) on delete cascade,
  checked_out_to uuid not null references public.users(user_id) on delete cascade,
  checkout_ts timestamptz not null default now(),
  note text,
  created_at timestamptz not null default now(),
  constraint checkout_assets_one_active_per_asset unique (asset_id)
);

create table public.checkout_licenses (
  checkout_id uuid primary key default gen_random_uuid(),
  license_id uuid not null references public.software_licenses(license_id) on delete cascade,
  checked_out_to uuid not null references public.users(user_id) on delete cascade,
  checkout_ts timestamptz not null default now(),
  note text,
  created_at timestamptz not null default now()
);

create table public.asset_requests (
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
  estimated_cost numeric(12, 2),
  admin_note text,
  manager_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index assets_category_idx on public.assets(category);
create index assets_status_idx on public.assets(status);
create index checkout_assets_checked_out_to_idx on public.checkout_assets(checked_out_to);
create index checkout_licenses_checked_out_to_idx on public.checkout_licenses(checked_out_to);
create index asset_requests_requester_id_idx on public.asset_requests(requester_id);
create index asset_requests_status_idx on public.asset_requests(status);
create index asset_requests_type_idx on public.asset_requests(request_type);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger asset_requests_touch_updated_at
before update on public.asset_requests
for each row
execute function public.touch_updated_at();

create or replace function public.current_app_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (
      select lower(role)
      from public.users
      where user_id = auth.uid()
    ),
    'user'
  );
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_app_role() in ('admin', 'manager');
$$;

create or replace function public.is_manager()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_app_role() = 'manager';
$$;

alter table public.users enable row level security;
alter table public.assets enable row level security;
alter table public.software_licenses enable row level security;
alter table public.checkout_assets enable row level security;
alter table public.checkout_licenses enable row level security;
alter table public.asset_requests enable row level security;

create policy "Users can read their own profile"
  on public.users
  for select
  using (user_id = auth.uid() or public.is_staff());

create policy "Users can create their own profile"
  on public.users
  for insert
  with check (user_id = auth.uid() and role = 'user');

create policy "Managers can update user roles"
  on public.users
  for update
  using (public.is_manager())
  with check (public.is_manager());

create policy "Authenticated users can read assets"
  on public.assets
  for select
  to authenticated
  using (true);

create policy "Staff can create assets"
  on public.assets
  for insert
  with check (public.is_staff());

create policy "Staff can update assets"
  on public.assets
  for update
  using (public.is_staff())
  with check (public.is_staff());

create policy "Managers can delete assets"
  on public.assets
  for delete
  using (public.is_manager());

create policy "Authenticated users can read software licenses"
  on public.software_licenses
  for select
  to authenticated
  using (true);

create policy "Staff can manage software licenses"
  on public.software_licenses
  for all
  using (public.is_staff())
  with check (public.is_staff());

create policy "Users can read their asset checkouts"
  on public.checkout_assets
  for select
  using (checked_out_to = auth.uid() or public.is_staff());

create policy "Staff can manage asset checkouts"
  on public.checkout_assets
  for all
  using (public.is_staff())
  with check (public.is_staff());

create policy "Users can read their license checkouts"
  on public.checkout_licenses
  for select
  using (checked_out_to = auth.uid() or public.is_staff());

create policy "Staff can manage license checkouts"
  on public.checkout_licenses
  for all
  using (public.is_staff())
  with check (public.is_staff());

create policy "Users can read their requests"
  on public.asset_requests
  for select
  using (requester_id = auth.uid() or public.is_staff());

create policy "Users can create their requests"
  on public.asset_requests
  for insert
  with check (requester_id = auth.uid());

create policy "Staff can update requests"
  on public.asset_requests
  for update
  using (public.is_staff())
  with check (public.is_staff());

create policy "Managers can delete requests"
  on public.asset_requests
  for delete
  using (public.is_manager());

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (user_id, user_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1), 'User'),
    'user'
  )
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
after insert on auth.users
for each row
execute function public.handle_new_auth_user();

insert into public.assets (asset_name, category, serial, status, purchase_cost, total_count)
values
  ('Dell Latitude 5420', 'Laptop', 'DL-5420-001', 'ready to deploy', 940.00, 1),
  ('Logitech MeetUp', 'Conference', 'LM-ROOM-102', 'ready to deploy', 720.00, 1),
  ('Adobe Creative Cloud Seat', 'Software', null, 'ready to deploy', 660.00, 1);

update public.assets
set expiration_date = current_date + interval '1 year'
where category = 'Software';

insert into public.software_licenses (software_name, product_key, expiration_date, total_count)
values
  ('Microsoft 365 Business Standard', null, current_date + interval '1 year', 25),
  ('Figma Professional', null, current_date + interval '1 year', 10);

commit;
