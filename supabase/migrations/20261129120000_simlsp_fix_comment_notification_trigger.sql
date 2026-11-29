-- Read trigger fields from JSON so an older or mismatched row type cannot
-- abort inserting a comment when the optional author column is unavailable.
create or replace function simlsp_private.notify_merged_report_comment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_row jsonb;
  v_report_id text;
  v_comment_id text;
  v_comment_text text;
  v_parent_id text;
  v_report_code text;
  v_user_id uuid;
  v_reports jsonb;
  v_author_name text;
begin
  v_row := pg_catalog.to_jsonb(new);
  v_report_id := nullif(v_row ->> 'report_id', '');
  v_comment_id := nullif(v_row ->> 'id', '');
  if v_report_id is null or v_comment_id is null then
    return new;
  end if;

  v_comment_text := coalesce(v_row ->> 'text', '');
  v_author_name := coalesce(nullif(v_row ->> 'by', ''), 'Pengguna');
  select link.parent_report_id into v_parent_id
    from public.simlsp_report_merge_links link where link.child_report_id = v_report_id;
  v_parent_id := coalesce(v_parent_id, v_report_id);
  select case when jsonb_typeof(state.data -> 'reports') = 'array' then state.data -> 'reports' else '[]'::jsonb end
    into v_reports from public.simlsp_shared_data state where state.id = 1;
  select coalesce(item.value ->> 'code', v_parent_id) into v_report_code
    from pg_catalog.jsonb_array_elements(coalesce(v_reports, '[]'::jsonb)) item(value)
   where item.value ->> 'id' = v_parent_id limit 1;
  v_report_code := coalesce(v_report_code, v_parent_id);

  for v_user_id in
    select distinct recipient_id::uuid from (
      select member.value ->> 'creatorProfileId' as recipient_id
        from pg_catalog.jsonb_array_elements(coalesce(v_reports, '[]'::jsonb)) member(value)
       where (member.value ->> 'id' = v_parent_id or exists (
         select 1 from public.simlsp_report_merge_links link
          where link.parent_report_id = v_parent_id and link.child_report_id = member.value ->> 'id'
       ))
      union all
      select executor.value as recipient_id
        from pg_catalog.jsonb_array_elements(coalesce(v_reports, '[]'::jsonb)) member(value)
        cross join lateral pg_catalog.jsonb_array_elements_text(case
          when jsonb_typeof(coalesce(member.value -> 'executorIds', member.value -> 'executor_ids')) = 'array'
          then coalesce(member.value -> 'executorIds', member.value -> 'executor_ids') else '[]'::jsonb end) executor(value)
       where (member.value ->> 'id' = v_parent_id or exists (
         select 1 from public.simlsp_report_merge_links link
          where link.parent_report_id = v_parent_id and link.child_report_id = member.value ->> 'id'
       ))
      union all
      select profile.id::text as recipient_id from public.simlsp_profiles profile where profile.role = 'sarpras_admin'
    ) recipients
    where recipient_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  loop
    perform simlsp_private.enqueue_notification(
      v_user_id, 'comment', 'Komentar baru · ' || v_report_code,
      v_author_name || ': ' || left(v_comment_text, 320), 'comment:' || v_comment_id, v_parent_id, v_report_code
    );
  end loop;
  return new;
exception when others then
  -- Notification delivery must not roll back a comment that was already added.
  raise warning 'SIM-LSP comment notification skipped: %', sqlerrm;
  return new;
end;
$function$;
revoke all on function simlsp_private.notify_merged_report_comment() from public, anon, authenticated, service_role;
drop trigger if exists simlsp_notify_merged_report_comment on public.simlsp_report_comments;
create trigger simlsp_notify_merged_report_comment
  after insert on public.simlsp_report_comments
  for each row execute function simlsp_private.notify_merged_report_comment();
