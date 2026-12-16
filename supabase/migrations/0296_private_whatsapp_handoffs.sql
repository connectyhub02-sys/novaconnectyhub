-- A tap records interest. Only a private inbound message on the intended instance can link channels.
begin;
set local lock_timeout='3s';
set local statement_timeout='12s';

create table public.private_whatsapp_handoffs (
  token_hash text primary key check(length(token_hash)=64),
  code_hash text not null unique check(length(code_hash)=64),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  agent_id uuid not null,
  run_id uuid not null references public.agent_runs(id) on delete cascade,
  instance_id uuid not null references public.whatsapp_instances(id) on delete cascade,
  source_channel text not null check(source_channel in ('instagram_direct','facebook_messenger')),
  source_thread uuid not null references public.conversations(id) on delete cascade,
  source_lead uuid not null,
  created_at timestamptz not null default now(),
  clicked_at timestamptz,
  claimed_at timestamptz
);
alter table public.private_whatsapp_handoffs enable row level security;
revoke all on public.private_whatsapp_handoffs from public,anon,authenticated;
grant insert,select on public.private_whatsapp_handoffs to service_role;

alter table public.lead_private_channels alter column confirmed_by drop not null,
  add column confirmation_source text not null default 'admin',
  add constraint private_confirmation_method check (
    (confirmation_source='admin' and confirmed_by is not null)
    or (confirmation_source='whatsapp_code' and confirmed_by is null));

create function public.open_private_whatsapp(p_hash text) returns jsonb
language plpgsql security invoker set search_path=public,pg_temp as $$
declare
  h public.private_whatsapp_handoffs%rowtype;
  phone text;
begin
  select * into h from public.private_whatsapp_handoffs where token_hash=p_hash
    and claimed_at is null and created_at>now()-interval '24 hours' for update;
  if not found then return null; end if;
  select w.phone_number into phone from public.whatsapp_instances w
    join public.agent_runs r on r.id=h.run_id and r.organization_id=h.organization_id and r.agent_id=h.agent_id
    join public.conversations c on c.id=h.source_thread and c.organization_id=h.organization_id
    where w.id=h.instance_id and w.organization_id=h.organization_id and w.status='connected'
    and w.metadata->>'agent_id'=h.agent_id::text and w.connectyhub_api_client_id is null
    and w.connectyhub_api_visibility is distinct from 'api_customer' and coalesce(w.metadata->>'api_gateway','false')='false'
    and c.lead_id=h.source_lead and c.provider='meta' and c.channel=h.source_channel
    and r.run_status='completed' and r.metadata->>'meta_dispatch_status'='sent'
    and r.metadata->>'social_approval_source'='agent_channel_configuration'
    and r.metadata->>'private_whatsapp_instance'=w.id::text
    and r.metadata->>'providerChatId'=c.provider_chat_id and r.metadata->>'leadId'=c.lead_id::text
    and r.metadata->>'channel'=c.channel and r.metadata->>'conversationId'=c.id::text;
  if phone is null then return null; end if;
  if h.clicked_at is null then
    update public.private_whatsapp_handoffs set clicked_at=now() where token_hash=p_hash;
    insert into public.intelligence_events(scope,organization_id,source_type,source_id,event_type,title,summary,confidence,visibility,tags,payload)
    values('organization',h.organization_id,'client_marketing_tracking',h.source_lead::text,'private_whatsapp.clicked',
      'Abriu o link do WhatsApp','O link foi aberto. Aguardando a mensagem com o código.',1,'organization',array['lead_tracking','private_whatsapp'],
      jsonb_build_object('lead_id',h.source_lead,'conversation_id',h.source_thread,'channel',h.source_channel,'agent_id',h.agent_id));
  end if;
  return jsonb_build_object('phone',phone,'channel',h.source_channel);
end $$;

create function public.claim_private_whatsapp(p_hash text,p_org uuid,p_lead uuid,p_thread uuid) returns boolean
language plpgsql security invoker set search_path=public,pg_temp as $$
declare
  h public.private_whatsapp_handoffs%rowtype;
  g uuid;
  n int;
begin
  select * into h from public.private_whatsapp_handoffs where code_hash=p_hash and organization_id=p_org
    and clicked_at is not null and claimed_at is null and created_at>now()-interval '24 hours' for update;
  if not found or p_lead=h.source_lead then return false; end if;
  perform 1 from public.conversations c join public.whatsapp_instances w on w.id=c.whatsapp_instance_id
    where c.id=p_thread and c.organization_id=p_org and c.lead_id=p_lead and c.channel='whatsapp'
    and c.provider_chat_id is not null and c.provider_chat_id !~* '@(g\.us|broadcast|newsletter)'
    and w.id=h.instance_id and w.organization_id=p_org and w.status='connected'
    and w.metadata->>'agent_id'=h.agent_id::text and w.connectyhub_api_client_id is null
    and w.connectyhub_api_visibility is distinct from 'api_customer' and coalesce(w.metadata->>'api_gateway','false')='false'
    for share;
  if not found then return false; end if;
  perform 1 from public.conversations where id=h.source_thread and lead_id=h.source_lead
    and channel=h.source_channel and provider='meta' and organization_id=p_org for share;
  if not found then return false; end if;
  perform 1 from public.leads where organization_id=p_org and status<>'archived' and metadata->>'merged_into' is null
    and ((id=p_lead and channel='whatsapp' and nullif(phone_number,'') is not null)
      or (id=h.source_lead and channel=h.source_channel)) order by id for update;
  get diagnostics n=row_count;
  if n<>2 then return false; end if;
  update public.private_whatsapp_handoffs set claimed_at=now() where token_hash=h.token_hash;
  -- Existing channels always win. Never replace a conflicting identity.
  select group_id into g from public.lead_private_channels where organization_id=p_org
    and lead_id in (h.source_lead,p_lead) limit 1;
  g:=coalesce(g,gen_random_uuid());
  if exists(select from public.lead_private_channels where organization_id=p_org and
    (lead_id in (h.source_lead,p_lead) or (group_id=g and channel in ('whatsapp',h.source_channel))) and
    (group_id<>g or not ((lead_id=h.source_lead and conversation_id=h.source_thread and channel=h.source_channel)
      or (lead_id=p_lead and conversation_id=p_thread and channel='whatsapp')))) then return false; end if;
  insert into public.lead_private_channels(organization_id,group_id,lead_id,conversation_id,channel,confirmation_source)
    values(p_org,g,h.source_lead,h.source_thread,h.source_channel,'whatsapp_code'),
          (p_org,g,p_lead,p_thread,'whatsapp','whatsapp_code')
    on conflict(conversation_id) do nothing;
  if (select count(*) from public.lead_private_channels where organization_id=p_org and group_id=g
      and lead_id in (h.source_lead,p_lead) and conversation_id in (h.source_thread,p_thread))<>2 then
    raise exception 'conflicting private conversation'; end if;
  insert into public.intelligence_events(scope,organization_id,source_type,source_id,event_type,title,summary,confidence,visibility,tags,payload)
    select 'organization',p_org,'client_marketing_tracking',l::text,'private_whatsapp.confirmed',
      'Conversa vinculada pelo WhatsApp',
      case when h.source_channel='instagram_direct' then 'Instagram Direct' else 'Messenger' end || ' → WhatsApp. Código recebido na conversa privada.',
      1,'organization',array['lead_tracking','private_whatsapp'],jsonb_build_object('lead_id',l,'channel',h.source_channel,'agent_id',h.agent_id)
    from unnest(array[p_lead,h.source_lead]) l;
  return true;
end $$;
revoke all on function public.open_private_whatsapp(text),public.claim_private_whatsapp(text,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.open_private_whatsapp(text),public.claim_private_whatsapp(text,uuid,uuid,uuid) to service_role;
grant update(clicked_at,claimed_at) on public.private_whatsapp_handoffs to service_role;
-- A visitor can be interested without having identified themselves.
alter table public.site_visitors add column whatsapp_clicked_at timestamptz;
create function public.keep_whatsapp_interest() returns trigger
language plpgsql security invoker set search_path=public,pg_temp as $$
begin
  if not new.is_bot and new.whatsapp_clicked_at is not null then new.temperature:='quente'; end if;
  return new;
end $$;
revoke all on function public.keep_whatsapp_interest() from public,anon,authenticated;
create trigger site_visitors_whatsapp_interest before update of temperature,whatsapp_clicked_at on public.site_visitors
  for each row when (new.whatsapp_clicked_at is not null) execute function public.keep_whatsapp_interest();
notify pgrst,'reload schema';
commit;