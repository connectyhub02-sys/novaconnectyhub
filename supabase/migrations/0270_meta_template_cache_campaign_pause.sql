-- Shared, credential-scoped template cache. Only the service can access it.
create table public.meta_whatsapp_template_cache (
 organization_id uuid not null references public.organizations(id) on delete cascade,
 waba_id text not null,
 credential_hash text not null,
 templates jsonb,
 expires_at timestamptz,
 blocked_until timestamptz,
 lease_id uuid,
 lease_until timestamptz,
 primary key (organization_id,waba_id,credential_hash)
);
alter table public.meta_whatsapp_template_cache enable row level security;
revoke all on public.meta_whatsapp_template_cache from public,anon,authenticated;
grant all on public.meta_whatsapp_template_cache to service_role;

create function public.claim_meta_template_cache(p_org uuid,p_waba text,p_credential text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare c meta_whatsapp_template_cache; lease uuid;
begin
 insert into meta_whatsapp_template_cache(organization_id,waba_id,credential_hash)
 values(p_org,p_waba,p_credential) on conflict do nothing;
 select * into c from meta_whatsapp_template_cache where organization_id=p_org and waba_id=p_waba and credential_hash=p_credential for update;
 if c.blocked_until>now() then return jsonb_build_object('state','blocked','retryAt',c.blocked_until); end if;
 if c.expires_at>now() and c.templates is not null then return jsonb_build_object('state','fresh','templates',c.templates); end if;
 if c.lease_until>now() then return jsonb_build_object('state','busy'); end if;
 lease:=gen_random_uuid();
 update meta_whatsapp_template_cache set lease_id=lease,lease_until=now()+interval '10 minutes'
 where organization_id=p_org and waba_id=p_waba and credential_hash=p_credential;
 return jsonb_build_object('state','refresh','lease',lease);
end $$;

create function public.finish_meta_template_cache(p_org uuid,p_waba text,p_credential text,p_lease uuid,p_templates jsonb,p_cooldown integer default 0)
returns boolean language plpgsql security definer set search_path=public as $$
declare changed integer;
begin
 if p_templates is not null and jsonb_typeof(p_templates)<>'array' then raise exception 'Invalid template list'; end if;
 update meta_whatsapp_template_cache set templates=p_templates,
 expires_at=case when p_templates is not null then now()+interval '2 minutes' else null end,
 blocked_until=case when p_cooldown>0 then now()+make_interval(secs=>least(86400,p_cooldown)) else null end,
 lease_id=null,lease_until=null
 where organization_id=p_org and waba_id=p_waba and credential_hash=p_credential and lease_id=p_lease;
 get diagnostics changed=row_count;
 return changed=1;
end $$;
revoke all on function public.claim_meta_template_cache(uuid,text,text),public.finish_meta_template_cache(uuid,text,text,uuid,jsonb,integer) from public,anon,authenticated;
grant execute on function public.claim_meta_template_cache(uuid,text,text),public.finish_meta_template_cache(uuid,text,text,uuid,jsonb,integer) to service_role;

alter table public.meta_whatsapp_campaigns add column pause_code text,
 add column pause_reason text, add column paused_at timestamptz, add column retry_after timestamptz;

-- Explicit maintenance operation; never called automatically when starting a campaign.
-- Preserve request keys, never recover failures with any message reservation.
create function public.recover_meta_campaign_lookup_rejections(p_org uuid,p_campaign uuid)
returns integer language plpgsql security definer set search_path=public as $$
declare c meta_whatsapp_campaigns; recovered integer;
begin
 select * into c from meta_whatsapp_campaigns where id=p_campaign and organization_id=p_org for update;
 if not found or c.status<>'paused' then raise exception 'Campaign must be paused in this organization'; end if;
 if exists(select 1 from meta_whatsapp_campaign_recipients where campaign_id=p_campaign and organization_id=p_org and status='processing') then raise exception 'Campaign still has in-flight recipients'; end if;
 update meta_whatsapp_campaign_recipients r set status='pending',detail='Recuperado após limite de consultas Meta (80008); aguardando retomada.',updated_at=now()
 where r.organization_id=p_org and r.campaign_id=p_campaign and r.status='skipped' and r.message_id is null
 and r.detail like 'Meta recusou a operação (80008).%'
 and not exists(select 1 from meta_whatsapp_messages m where m.organization_id=p_org and m.request_key=r.request_key);
 get diagnostics recovered=row_count;
 if recovered>0 then
  update meta_whatsapp_campaigns set pause_code='80008',pause_reason='A Meta limitou temporariamente as consultas da conta. Os contatos não enviados foram preservados e estão prontos para uma retomada confirmada.',paused_at=coalesce(paused_at,updated_at),updated_at=now() where id=p_campaign and organization_id=p_org;
  insert into maintenance_audit_logs(event_type,target_table,target_id,metadata)
  values('meta.campaign.lookup_recovered','meta_whatsapp_campaigns',p_campaign,jsonb_build_object('organization_id',p_org,'recovered',recovered,'request_keys_preserved',true,'campaign_remains_paused',true));
 end if;
 return recovered;
end $$;
revoke all on function public.recover_meta_campaign_lookup_rejections(uuid,uuid) from public,anon,authenticated;
grant execute on function public.recover_meta_campaign_lookup_rejections(uuid,uuid) to service_role;
