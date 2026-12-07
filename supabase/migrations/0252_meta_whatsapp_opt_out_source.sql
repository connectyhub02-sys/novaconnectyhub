-- The official webhook uses its own source; retain the shared CRM opt-out and triggers.
create or replace function public.opt_out_lead_contact(p_org uuid,p_lead uuid,p_source text) returns boolean
language plpgsql security definer set search_path=public as $$
declare l public.leads;
begin
 if p_source is null or p_source not in ('public_link','whatsapp_agent','meta_whatsapp') then raise exception 'INVALID_SOURCE'; end if;
 select * into l from public.leads where id=p_lead and organization_id=p_org for update;
 if not found then return false; end if;
 update public.leads set metadata=coalesce(metadata,'{}') || jsonb_build_object('whatsapp_opt_out',true,'opt_out',
   (case when jsonb_typeof(metadata->'opt_out')='object' then metadata->'opt_out' else '{}'::jsonb end) || jsonb_build_object('requested_at',coalesce(nullif(metadata#>>'{opt_out,requested_at}',''),now()::text),'source',coalesce(nullif(metadata#>>'{opt_out,source}',''),p_source)))
 where id=p_lead and organization_id=p_org;
 return true;
end $$;
revoke all on function public.opt_out_lead_contact(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.opt_out_lead_contact(uuid,uuid,text) to service_role;
