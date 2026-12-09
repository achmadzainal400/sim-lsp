-- Submit a small report batch atomically through the existing per-report
-- validation. A failure on any report rolls back the complete RPC transaction.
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
begin
  if pg_catalog.jsonb_typeof(p_reports) is distinct from 'array' then
    raise exception 'Data laporan harus berupa daftar.' using errcode = '22023';
  end if;

  report_count := pg_catalog.jsonb_array_length(p_reports);
  if report_count < 1 or report_count > 3 then
    raise exception 'Kirim antara satu dan tiga objek laporan.' using errcode = '22023';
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
