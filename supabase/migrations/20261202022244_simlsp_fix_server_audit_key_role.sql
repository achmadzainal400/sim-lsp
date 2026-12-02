-- The RPC is already restricted to the server role by EXECUTE privileges.
-- Do not additionally require a legacy JWT role claim: current Supabase
-- server secret keys are non-JWT credentials and do not guarantee that claim.
create or replace function public.simlsp_write_system_audit(
  p_actor_id uuid,
  p_action text,
  p_entity_type text,
  p_entity_id text default '',
  p_entity_label text default '',
  p_reason text default '',
  p_before jsonb default '{}'::jsonb,
  p_after jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_profile public.simlsp_profiles%rowtype;
begin
  select * into v_profile
    from public.simlsp_profiles p
   where p.id = p_actor_id;
  if not found then
    raise exception 'Akun pelaku tidak ditemukan.' using errcode = 'P0002';
  end if;

  insert into public.simlsp_audit_events
    (actor_id, actor_username, actor_name, actor_role, action, entity_type,
     entity_id, entity_label, reason, before_data, after_data)
  values
    (p_actor_id, v_profile.username, v_profile.display_name,
     case when v_profile.is_system_owner then 'Pemilik Sistem' when v_profile.role = 'sarpras_admin' then 'Sarpras/Admin' else 'Warga Madrasah' end,
     left(coalesce(p_action, ''), 100), left(coalesce(p_entity_type, ''), 80),
     left(coalesce(p_entity_id, ''), 160), left(coalesce(p_entity_label, ''), 240),
     left(coalesce(p_reason, ''), 800),
     coalesce(p_before, '{}'::jsonb) - array['password','token','secret','authorization','refresh_token','ciphertext','iv'],
     coalesce(p_after, '{}'::jsonb) - array['password','token','secret','authorization','refresh_token','ciphertext','iv']);
end;
$function$;

revoke all on function public.simlsp_write_system_audit(uuid, text, text, text, text, text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.simlsp_write_system_audit(uuid, text, text, text, text, text, jsonb, jsonb) to service_role;
