create table public.meta_whatsapp_template_extras (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 waba_id text not null, name text not null, language text not null,
 template_id text, request_key uuid not null, request_hash text not null,
 state text not null check(state in ('preparing','submitted','uncertain','failed')),
 actions jsonb not null default '{}', survey jsonb, definition text, provider_definition text,
 created_at timestamptz not null default now(),
 unique(organization_id,waba_id,name,language)
);
create table public.meta_whatsapp_interaction_responses (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 phone_number_id text not null, phone text not null,
 message_id uuid not null references public.meta_whatsapp_messages(id) on delete cascade,
 source_message_id uuid not null references public.meta_whatsapp_messages(id) on delete cascade,
 campaign_id uuid references public.meta_whatsapp_campaigns(id) on delete set null,
 kind text not null check(kind in ('survey','list')),
 title text not null, answers jsonb not null,
 occurred_at timestamptz not null,
 unique(organization_id,phone_number_id,message_id)
);
create index meta_whatsapp_responses_org_date on public.meta_whatsapp_interaction_responses(organization_id,occurred_at desc,id);
alter table public.meta_whatsapp_template_extras enable row level security;
alter table public.meta_whatsapp_interaction_responses enable row level security;
revoke all on public.meta_whatsapp_template_extras,public.meta_whatsapp_interaction_responses from public,anon,authenticated;
grant all on public.meta_whatsapp_template_extras,public.meta_whatsapp_interaction_responses to service_role;

-- Reuse the existing /w/ link resolver and click archive for the official channel.
alter table public.whatsapp_outbound_links alter column delivery_id drop not null;
alter table public.whatsapp_outbound_links add column official_message_id uuid references public.meta_whatsapp_messages(id) on delete cascade;
alter table public.whatsapp_outbound_links add column template_extra_id uuid references public.meta_whatsapp_template_extras(id) on delete cascade;
alter table public.whatsapp_outbound_links add constraint outbound_link_one_owner check(num_nonnulls(delivery_id,official_message_id,template_extra_id)=1);
create index outbound_link_official_message on public.whatsapp_outbound_links(official_message_id) where official_message_id is not null;

create or replace function public.record_whatsapp_outbound_click(p_link uuid) returns text
language plpgsql security definer set search_path=public as $$
declare link public.whatsapp_outbound_links; contact_lead uuid;
begin
 update public.whatsapp_outbound_links set click_count=click_count+1,last_clicked_at=now() where id=p_link returning * into link;
 if not found then return null; end if;
 contact_lead := link.lead_id;
 if contact_lead is null and link.official_message_id is not null then
  select c.lead_id into contact_lead from meta_whatsapp_messages m join meta_whatsapp_contacts c on c.organization_id=m.organization_id and c.phone=m.phone
   where m.id=link.official_message_id and m.organization_id=link.organization_id;
 end if;
 insert into public.intelligence_events(scope,organization_id,source_type,source_id,event_type,title,summary,visibility,tags,payload)
 values('organization',link.organization_id,'whatsapp_outbound_link',link.id,'tracked_link.clicked','Clique em link enviado pelo WhatsApp',link.label,'organization',array['lead_tracking','whatsapp_outbound'],
   jsonb_build_object('lead_id',contact_lead,'outbound_delivery_id',link.delivery_id,'official_message_id',link.official_message_id,'tracking_link_id',link.id,'label',link.label));
 return link.target_url;
end $$;
revoke all on function public.record_whatsapp_outbound_click(uuid) from public,anon,authenticated;
grant execute on function public.record_whatsapp_outbound_click(uuid) to service_role;
