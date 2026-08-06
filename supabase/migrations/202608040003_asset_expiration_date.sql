alter table public.assets
  add column if not exists expiration_date date;

update public.assets
set expiration_date = current_date + interval '1 year'
where category = 'Software'
  and expiration_date is null;
