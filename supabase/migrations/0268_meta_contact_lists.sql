-- Reusable audiences are private to an organization. Campaigns keep immutable copies.
create table public.meta_whatsapp_contact_lists (
 id uuid primary key,
 organization_id uuid not null references public.organizations(id),
 name text not null check(length(btrim(name)) between 1 and 120),
 contacts jsonb not null check(jsonb_typeof(contacts)='array' and jsonb_array_length(contacts) between 1 and 10000),
 report jsonb not null default '[]' check(jsonb_typeof(report)='array' and jsonb_array_length(report)<=10000),
 contact_count integer generated always as (jsonb_array_length(contacts)) stored,
 revision integer not null default 1 check(revision>0),
 created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 archived_at timestamptz,
 unique(organization_id,id)
);
create index meta_contact_lists_org_updated on public.meta_whatsapp_contact_lists(organization_id,updated_at desc) where archived_at is null;
alter table public.meta_whatsapp_contact_lists enable row level security;
revoke all on public.meta_whatsapp_contact_lists from public,anon,authenticated;
grant all on public.meta_whatsapp_contact_lists to service_role;
alter table public.meta_whatsapp_campaigns add column contact_list_id uuid,add column contact_list_revision integer,add column contact_list_name text;
alter table public.meta_whatsapp_campaigns add foreign key(organization_id,contact_list_id) references public.meta_whatsapp_contact_lists(organization_id,id);
create index meta_campaign_list_history on public.meta_whatsapp_campaigns(organization_id,contact_list_id,created_at desc) where contact_list_id is not null;

create function public.save_meta_contact_list(p_org uuid,p_actor uuid,p_id uuid,p_revision integer,p_name text,p_contacts jsonb,p_report jsonb) returns uuid
language plpgsql security definer set search_path=public as $$
declare old meta_whatsapp_contact_lists;
begin
 if p_revision is null or p_revision<0 then raise exception 'INVALID_REVISION';end if;
 if length(btrim(p_name)) not between 1 and 120 or p_name is null or p_contacts is null or jsonb_typeof(p_contacts)<>'array' or jsonb_array_length(p_contacts) not between 1 and 10000 then raise exception 'INVALID_LIST';end if;
 if exists(select 1 from jsonb_array_elements(p_contacts) v where jsonb_typeof(v)<>'object' or coalesce(v->>'phone','') !~ '^[1-9][0-9]{7,14}$' or jsonb_typeof(v->'name') is distinct from 'string' or length(v->>'name')>120 or (v->>'name') ~ '[[:cntrl:]]') then raise exception 'INVALID_CONTACT';end if;
 if (select count(distinct v->>'phone') from jsonb_array_elements(p_contacts) v)<>jsonb_array_length(p_contacts) then raise exception 'DUPLICATE_CONTACT';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_id::text,0));
 select * into old from meta_whatsapp_contact_lists where id=p_id for update;
 if found then
  if old.organization_id<>p_org or old.archived_at is not null then raise exception 'LIST_NOT_FOUND';end if;
  if p_revision=0 and old.revision=1 and old.name=btrim(p_name) and old.contacts=p_contacts and old.report=p_report then return p_id;end if;
  if old.revision<>p_revision then raise exception 'LIST_CHANGED';end if;
  update meta_whatsapp_contact_lists set name=btrim(p_name),contacts=p_contacts,report=p_report,revision=revision+1,updated_at=now() where id=p_id and organization_id=p_org;
 else
  if p_revision<>0 then raise exception 'LIST_NOT_FOUND';end if;
  insert into meta_whatsapp_contact_lists(id,organization_id,name,contacts,report,created_by) values(p_id,p_org,btrim(p_name),p_contacts,p_report,p_actor);
 end if;
 return p_id;
end $$;

create function public.create_meta_campaign_from_list(p_org uuid,p_actor uuid,p_key uuid,p_sender text,p_name text,p_template jsonb,p_parameters jsonb,p_consent text,p_scheduled timestamptz,p_list uuid,p_revision integer) returns uuid
language plpgsql security definer set search_path=public as $$
declare audience meta_whatsapp_contact_lists; campaign uuid; old meta_whatsapp_campaigns;
begin
 if p_revision is null or p_revision<1 then raise exception 'INVALID_REVISION';end if;
 select * into audience from meta_whatsapp_contact_lists where id=p_list and organization_id=p_org and archived_at is null for share;
 if not found then raise exception 'LIST_NOT_FOUND';end if;
 if audience.revision<>p_revision then raise exception 'LIST_CHANGED';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_org::text||p_key::text,0));
 select * into old from meta_whatsapp_campaigns where organization_id=p_org and request_key=p_key;
 if found and (old.contact_list_id is distinct from p_list or old.contact_list_revision is distinct from p_revision) then raise exception 'CAMPAIGN_KEY_CONFLICT';end if;
 campaign:=create_meta_whatsapp_campaign_with_contacts(p_org,p_actor,p_key,p_sender,p_name,p_template,p_parameters,p_consent,audience.contacts,p_scheduled);
 update meta_whatsapp_campaigns set contact_list_id=p_list,contact_list_revision=p_revision,contact_list_name=audience.name where id=campaign and organization_id=p_org;
 return campaign;
end $$;
revoke all on function public.save_meta_contact_list(uuid,uuid,uuid,integer,text,jsonb,jsonb),public.create_meta_campaign_from_list(uuid,uuid,uuid,text,text,jsonb,jsonb,text,timestamptz,uuid,integer) from public,anon,authenticated;
grant execute on function public.save_meta_contact_list(uuid,uuid,uuid,integer,text,jsonb,jsonb),public.create_meta_campaign_from_list(uuid,uuid,uuid,text,text,jsonb,jsonb,text,timestamptz,uuid,integer) to service_role;
