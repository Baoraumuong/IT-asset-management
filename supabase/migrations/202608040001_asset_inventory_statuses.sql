update public.assets
set status = case status
  when 'available' then 'ready to deploy'
  when 'checked_out' then 'deployed'
  when 'broken' then 'out for repair'
  when 'retired' then 'out for diagnostics'
  when 'pending_purchase' then 'out for diagnostics'
  else 'out for diagnostics'
end;

alter table public.assets
  alter column status set default 'ready to deploy';

alter table public.assets
  drop constraint if exists assets_status_check;

alter table public.assets
  add constraint assets_status_check
  check (status in ('deployed', 'ready to deploy', 'out for repair', 'out for diagnostics'));
