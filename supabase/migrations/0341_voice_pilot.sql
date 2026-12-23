-- Internal rollout only. No triggers on the production channels or wallets.
begin;
create table public.pilot_google_links (
  organization_id uuid not null references public.organizations on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  product text not null check(product in ('contacts','drive','meet')),
  account text not null, refresh_encrypted text not null, linked_at timestamptz not null default now(),
  primary key (organization_id,user_id,product)
);
create table public.pilot_oauth_states (
  state uuid primary key, organization_id uuid not null references public.organizations on delete cascade,
  user_id uuid not null references auth.users on delete cascade, product text not null check(product in ('contacts','drive','meet')),
  expires_at timestamptz not null default now()+interval '10 minutes'
);
create table public.pilot_lead_links (
  organization_id uuid not null references public.organizations on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  account text not null, product text not null check(product in ('contacts','drive','meet')),
  external_id text not null, lead_id uuid not null references public.leads on delete cascade,
  details jsonb not null default '{}', updated_at timestamptz not null default now(),
  primary key(organization_id,user_id,account,product,external_id,lead_id)
);
create unique index pilot_people_unique on public.pilot_lead_links(organization_id,account,external_id) where product='contacts';
create table public.pilot_operations (
  organization_id uuid not null references public.organizations on delete cascade,
  instance_id uuid not null references public.whatsapp_instances on delete cascade,
  revision integer not null default 0, state jsonb not null default '{}',
  updated_at timestamptz not null default now(),
  primary key(organization_id,instance_id)
);
alter table public.pilot_google_links enable row level security;
alter table public.pilot_oauth_states enable row level security;
alter table public.pilot_lead_links enable row level security;
alter table public.pilot_operations enable row level security;
revoke all on public.pilot_google_links,public.pilot_oauth_states,public.pilot_lead_links,public.pilot_operations from public,anon,authenticated;
grant select,insert,update,delete on public.pilot_google_links,public.pilot_oauth_states,public.pilot_lead_links,public.pilot_operations to service_role;
-- One transaction per confirmed selection. Never overwrite an existing CRM record.
create function public.pilot_contact(p_org uuid,p_user uuid,p_account text,p_person text,p_name text,p_phone text,p_aliases text[],p_email text)
returns text language plpgsql security invoker set search_path=public as $$
declare target uuid;
begin
  if not exists(select 1 from public.organizations where id=p_org and slug='connectyhub-platform-whatsapp' and plan_code='internal' and status='active')
  or not exists(select 1 from public.pilot_google_links where organization_id=p_org and user_id=p_user and account=p_account and product='contacts')
  or p_person !~ '^people/[a-zA-Z0-9_-]+$' or p_phone is null or p_phone !~ '^55[0-9]{10,11}$' or not(p_phone=any(p_aliases)) then
    raise exception 'pilot_access';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_org::text,42));
  select lead_id into target from public.pilot_lead_links where organization_id=p_org and account=p_account and product='contacts' and external_id=p_person;
  if target is not null then
    update public.pilot_lead_links set updated_at=now(),details=jsonb_build_object('name',p_name,'email',p_email,'phone',p_phone)
      where organization_id=p_org and account=p_account and product='contacts' and external_id=p_person;
    return 'refreshed';
  end if;
  if exists(select 1 from public.leads where organization_id=p_org and (regexp_replace(phone_number,'[^0-9]','','g')=any(p_aliases)
     or (length(p_email)>0 and lower(metadata->>'email')=lower(p_email)))) then return 'review'; end if;
  insert into public.leads(organization_id,display_name,phone_number,channel,source,metadata)
    values(p_org,p_name,p_phone,'google_contacts','google_contacts',jsonb_build_object('email',p_email,'marketing_consent',false,'pilot',true))
    returning id into target;
  insert into public.pilot_lead_links(organization_id,user_id,account,product,external_id,lead_id,details)
    values(p_org,p_user,p_account,'contacts',p_person,target,jsonb_build_object('name',p_name,'phone',p_phone,'email',p_email));
  return 'created';
end $$;
revoke all on function public.pilot_contact(uuid,uuid,text,text,text,text,text[],text) from public,anon,authenticated;
grant execute on function public.pilot_contact(uuid,uuid,text,text,text,text,text[],text) to service_role;
commit;
