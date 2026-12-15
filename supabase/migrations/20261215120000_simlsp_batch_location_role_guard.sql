-- Restrict one-object/many-location report batches to Admin/Sarpras and
-- system owners. Keep multi-object batches at one location available to warga.
create or replace function public.simlsp_submit_report_batch(p_reports jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  report_item jsonb;
  final_revision integer;
  report_count integer;
  first_item jsonb;
  unique_location_count integer;
  unique_object_count integer;
  actor_can_use_multi_location boolean := false;
begin
  if pg_catalog.jsonb_typeof(p_reports) is distinct from 'array' then
    raise exception 'Data laporan harus berupa daftar.' using errcode = '22023';
  end if;

  report_count := pg_catalog.jsonb_array_length(p_reports);
  if report_count < 1 or report_count > 5 then
    raise exception 'Kirim antara satu dan lima tiket laporan.' using errcode = '22023';
  end if;

  if exists (
    select 1
      from pg_catalog.jsonb_array_elements(p_reports) as item(value)
     where pg_catalog.jsonb_typeof(item.value) is distinct from 'object'
  ) then
    raise exception 'Setiap laporan harus berupa objek yang valid.' using errcode = '22023';
  end if;

  first_item := p_reports -> 0;
  if exists (
    select 1
      from pg_catalog.jsonb_array_elements(p_reports) as item(value)
     where (item.value ->> 'category') is distinct from (first_item ->> 'category')
        or (item.value ->> 'unit') is distinct from (first_item ->> 'unit')
        or coalesce(item.value ->> 'urgency', 'NORMAL')
             is distinct from coalesce(first_item ->> 'urgency', 'NORMAL')
  ) then
    raise exception 'Jenis, unit, dan prioritas harus sama dalam satu batch.' using errcode = '22023';
  end if;

  select count(distinct pg_catalog.lower(pg_catalog.btrim(item.value ->> 'location'))),
         count(distinct pg_catalog.lower(pg_catalog.btrim(item.value ->> 'object')))
    into unique_location_count, unique_object_count
    from pg_catalog.jsonb_array_elements(p_reports) as item(value);

  if unique_location_count > 1 then
    select exists (
      select 1
        from public.simlsp_profiles as profile
       where profile.id = auth.uid()
         and (profile.role = 'sarpras_admin' or profile.is_system_owner is true)
    ) into actor_can_use_multi_location;

    if not actor_can_use_multi_location then
      raise exception 'Multi-lokasi hanya tersedia untuk Admin/Sarpras. Warga hanya boleh satu lokasi per laporan.'
        using errcode = '42501';
    end if;
  end if;

  if report_count > 1 and not (
    (unique_location_count = 1 and report_count <= 3)
    or (unique_object_count = 1 and unique_location_count = report_count)
  ) then
    raise exception 'Pilih beberapa objek di satu lokasi atau satu objek di beberapa lokasi.' using errcode = '22023';
  end if;

  for report_item in select value from pg_catalog.jsonb_array_elements(p_reports)
  loop
    final_revision := public.simlsp_submit_report(report_item);
  end loop;

  return final_revision;
end;
$function$;

revoke all on function public.simlsp_submit_report_batch(jsonb) from public, anon;
grant execute on function public.simlsp_submit_report_batch(jsonb) to authenticated, service_role;
