drop policy if exists "Staff can manage assets" on public.assets;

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
