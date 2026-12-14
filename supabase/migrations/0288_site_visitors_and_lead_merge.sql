-- Cold leads: every browser that lands on a company's site or store gets a visitor file, even
-- without leaving a contact. It warms up as it gives more (push, location, cart) and becomes
-- a hot lead when it is tied to a conversation or contact.
create table if not exists public.site_visitors (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  visitor_cookie_id text not null,
  lead_id uuid references public.leads(id) on delete set null,
  user_id uuid,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  last_session_cookie_id text,
  sessions_count integer not null default 1,
  page_views integer not null default 0,
  events_count integer not null default 0,
  landing_page text,
  last_page_path text,
  referrer text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  device_type text,
  browser text,
  os text,
  ip_address text,
  city text,
  region text,
  country text,
  push_granted boolean not null default false,
  location_shared boolean not null default false,
  cart_activity boolean not null default false,
  temperature text not null default 'frio' check (temperature in ('frio', 'morno', 'quente')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, visitor_cookie_id)
);

create index if not exists site_visitors_org_last_seen_idx on public.site_visitors (organization_id, last_seen_at desc);
create index if not exists site_visitors_lead_idx on public.site_visitors (lead_id) where lead_id is not null;

alter table public.site_visitors enable row level security;
drop policy if exists "site visitors visible by organization" on public.site_visitors;
create policy "site visitors visible by organization"
on public.site_visitors for select
using (public.is_platform_admin() or public.is_organization_member(organization_id));
revoke all on public.site_visitors from anon;

create or replace function public.touch_site_visitor(p jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := (p->>'organization_id')::uuid;
  v_visitor text := nullif(p->>'visitor_cookie_id', '');
  v_event text := coalesce(p->>'event_type', '');
  v_session text := nullif(p->>'session_cookie_id', '');
  v_page boolean := v_event in ('page_view', 'pageview');
  v_push boolean := coalesce((p->>'push_granted')::boolean, false);
  v_gps boolean := coalesce((p->>'location_shared')::boolean, false);
  v_cart boolean := coalesce((p->>'cart_activity')::boolean, false);
  v_lead uuid := nullif(p->>'lead_id', '')::uuid;
begin
  if v_org is null or v_visitor is null then
    return;
  end if;
  insert into public.site_visitors as s (
    organization_id, visitor_cookie_id, lead_id, user_id, last_session_cookie_id, page_views, events_count,
    landing_page, last_page_path, referrer, utm_source, utm_medium, utm_campaign, device_type, browser, os,
    ip_address, city, region, country, push_granted, location_shared, cart_activity, temperature
  ) values (
    v_org, v_visitor, v_lead, nullif(p->>'user_id', '')::uuid, v_session, case when v_page then 1 else 0 end, 1,
    nullif(p->>'page_path', ''), nullif(p->>'page_path', ''), nullif(p->>'referrer', ''),
    nullif(p->>'utm_source', ''), nullif(p->>'utm_medium', ''), nullif(p->>'utm_campaign', ''),
    nullif(p->>'device_type', ''), nullif(p->>'browser', ''), nullif(p->>'os', ''),
    nullif(p->>'ip_address', ''), nullif(p->>'city', ''), nullif(p->>'region', ''), nullif(p->>'country', ''),
    v_push, v_gps, v_cart,
    case when v_lead is not null then 'quente' when v_push or v_gps or v_cart then 'morno' else 'frio' end
  )
  on conflict (organization_id, visitor_cookie_id) do update set
    lead_id = coalesce(excluded.lead_id, s.lead_id),
    user_id = coalesce(excluded.user_id, s.user_id),
    last_seen_at = now(),
    sessions_count = s.sessions_count + case when excluded.last_session_cookie_id is not null
      and excluded.last_session_cookie_id is distinct from s.last_session_cookie_id then 1 else 0 end,
    last_session_cookie_id = coalesce(excluded.last_session_cookie_id, s.last_session_cookie_id),
    page_views = s.page_views + excluded.page_views,
    events_count = s.events_count + 1,
    last_page_path = coalesce(excluded.last_page_path, s.last_page_path),
    referrer = coalesce(s.referrer, excluded.referrer),
    utm_source = coalesce(s.utm_source, excluded.utm_source),
    utm_medium = coalesce(s.utm_medium, excluded.utm_medium),
    utm_campaign = coalesce(s.utm_campaign, excluded.utm_campaign),
    device_type = coalesce(excluded.device_type, s.device_type),
    browser = coalesce(excluded.browser, s.browser),
    os = coalesce(excluded.os, s.os),
    ip_address = coalesce(excluded.ip_address, s.ip_address),
    city = coalesce(excluded.city, s.city),
    region = coalesce(excluded.region, s.region),
    country = coalesce(excluded.country, s.country),
    push_granted = s.push_granted or excluded.push_granted,
    location_shared = s.location_shared or excluded.location_shared,
    cart_activity = s.cart_activity or excluded.cart_activity,
    temperature = case
      when coalesce(excluded.lead_id, s.lead_id) is not null then 'quente'
      when s.push_granted or excluded.push_granted or s.location_shared or excluded.location_shared
        or s.cart_activity or excluded.cart_activity or s.sessions_count >= 3 then 'morno'
      else 'frio' end,
    updated_at = now();
end;
$$;

revoke all on function public.touch_site_visitor(jsonb) from public, anon, authenticated;
grant execute on function public.touch_site_visitor(jsonb) to service_role;

-- One person, one file: when it is proven that two lead files of the same company are the same
-- person (the browser that came from an Instagram link sent the WhatsApp message), everything of
-- p_drop moves to p_keep. Rows that would collide with what p_keep already has stay behind, and
-- p_drop is marked as merged instead of deleted, so nothing is lost.
create or replace function public.merge_leads_into(p_org uuid, p_keep uuid, p_drop uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  fk record;
  moved integer;
  total integer := 0;
  kept integer := 0;
  row_ctid tid;
  keep_meta jsonb;
  drop_row public.leads%rowtype;
begin
  if p_keep = p_drop then
    return jsonb_build_object('merged', false, 'reason', 'same_lead');
  end if;
  select * into drop_row from public.leads where id = p_drop and organization_id = p_org for update;
  select metadata into keep_meta from public.leads where id = p_keep and organization_id = p_org for update;
  if drop_row.id is null or keep_meta is null and not exists (select 1 from public.leads where id = p_keep and organization_id = p_org) then
    return jsonb_build_object('merged', false, 'reason', 'lead_not_found');
  end if;

  for fk in
    select c.conrelid::regclass::text as tbl, a.attname as col
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f' and c.confrelid = 'public.leads'::regclass and array_length(c.conkey, 1) = 1
  loop
    begin
      execute format('update %s set %I = $1 where %I = $2', fk.tbl, fk.col, fk.col) using p_keep, p_drop;
      get diagnostics moved = row_count;
      total := total + moved;
    exception when unique_violation or exclusion_violation then
      -- Move row by row; a row that duplicates one p_keep already has stays with p_drop.
      for row_ctid in execute format('select ctid from %s where %I = $1', fk.tbl, fk.col) using p_drop loop
        begin
          execute format('update %s set %I = $1 where ctid = $2', fk.tbl, fk.col) using p_keep, row_ctid;
          total := total + 1;
        exception when unique_violation or exclusion_violation then
          kept := kept + 1;
        end;
      end loop;
    end;
  end loop;

  update public.leads set
    phone_number = coalesce(phone_number, drop_row.phone_number),
    display_name = coalesce(display_name, drop_row.display_name),
    score = greatest(coalesce(score, 0), coalesce(drop_row.score, 0)),
    metadata = coalesce(drop_row.metadata, '{}'::jsonb) || coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
      'merged_leads', coalesce(metadata->'merged_leads', '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
        'lead_id', p_drop, 'channel', drop_row.channel, 'display_name', drop_row.display_name,
        'source', drop_row.source, 'created_at', drop_row.created_at, 'merged_at', now()))),
    updated_at = now()
  where id = p_keep and organization_id = p_org;

  update public.leads set
    status = 'archived',
    metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object('merged_into', p_keep, 'merged_at', now()),
    updated_at = now()
  where id = p_drop and organization_id = p_org;

  return jsonb_build_object('merged', true, 'moved_rows', total, 'kept_rows', kept);
end;
$$;

revoke all on function public.merge_leads_into(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.merge_leads_into(uuid, uuid, uuid) to service_role;
