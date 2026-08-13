begin;

create extension if not exists pgcrypto;

do $$
begin
  if to_regclass('public.software_licenses') is null then
    return;
  end if;

  create temporary table migrated_license_assets (
    checkout_id uuid,
    license_id uuid,
    asset_id uuid,
    checked_out_to uuid
  ) on commit drop;

  if to_regclass('public.checkout_licenses') is not null then
    insert into migrated_license_assets (checkout_id, license_id, asset_id, checked_out_to)
    select
      cl.checkout_id,
      cl.license_id,
      gen_random_uuid(),
      cl.checked_out_to
    from public.checkout_licenses cl;

    insert into public.assets (
      asset_id,
      asset_name,
      category,
      serial,
      status,
      expiration_date,
      purchase_cost,
      total_count,
      created_at
    )
    select
      mla.asset_id,
      sl.software_name,
      'Software',
      sl.product_key,
      'deployed',
      sl.expiration_date,
      null,
      1,
      sl.created_at
    from migrated_license_assets mla
    join public.software_licenses sl
      on sl.license_id = mla.license_id;

    insert into public.checkout_assets (
      asset_id,
      checked_out_to,
      checkout_ts,
      note,
      created_at
    )
    select
      mla.asset_id,
      cl.checked_out_to,
      cl.checkout_ts,
      cl.note,
      cl.created_at
    from migrated_license_assets mla
    join public.checkout_licenses cl
      on cl.checkout_id = mla.checkout_id;

    insert into public.assets (
      asset_name,
      category,
      serial,
      status,
      expiration_date,
      purchase_cost,
      total_count,
      created_at
    )
    select
      sl.software_name,
      'Software',
      sl.product_key,
      'ready to deploy',
      sl.expiration_date,
      null,
      greatest(
        sl.total_count - coalesce(count(cl.checkout_id), 0)::integer,
        0
      ),
      sl.created_at
    from public.software_licenses sl
    left join public.checkout_licenses cl
      on cl.license_id = sl.license_id
    group by sl.license_id, sl.software_name, sl.product_key, sl.expiration_date, sl.total_count, sl.created_at
    having greatest(
      sl.total_count - coalesce(count(cl.checkout_id), 0)::integer,
      0
    ) > 0;
  else
    insert into public.assets (
      asset_name,
      category,
      serial,
      status,
      expiration_date,
      purchase_cost,
      total_count,
      created_at
    )
    select
      sl.software_name,
      'Software',
      sl.product_key,
      'ready to deploy',
      sl.expiration_date,
      null,
      sl.total_count,
      sl.created_at
    from public.software_licenses sl
    where sl.total_count > 0;
  end if;
end $$;

drop table if exists public.checkout_licenses cascade;
drop table if exists public.software_licenses cascade;

commit;
