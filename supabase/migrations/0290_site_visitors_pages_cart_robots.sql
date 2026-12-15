-- Site visitors, round 2: count store page views (public_page_view), stop treating an empty cart
-- snapshot as cart activity, and set robots apart (cloud/hosting networks, automated browsers and
-- crawler user agents) so they stay out of the cold-lead counts.

alter table public.site_visitors
  add column if not exists is_bot boolean not null default false,
  add column if not exists bot_reason text,
  add column if not exists network_org text;

create index if not exists site_visitors_org_people_idx
  on public.site_visitors (organization_id, is_bot, last_seen_at desc);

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
  v_page boolean := coalesce((p->>'page_view')::boolean, v_event in ('page_view', 'pageview'));
  v_push boolean := coalesce((p->>'push_granted')::boolean, false);
  v_gps boolean := coalesce((p->>'location_shared')::boolean, false);
  v_cart boolean := coalesce((p->>'cart_activity')::boolean, false);
  v_lead uuid := nullif(p->>'lead_id', '')::uuid;
  v_bot boolean := coalesce((p->>'is_bot')::boolean, false);
begin
  if v_org is null or v_visitor is null then
    return;
  end if;
  insert into public.site_visitors as s (
    organization_id, visitor_cookie_id, lead_id, user_id, last_session_cookie_id, page_views, events_count,
    landing_page, last_page_path, referrer, utm_source, utm_medium, utm_campaign, device_type, browser, os,
    ip_address, city, region, country, push_granted, location_shared, cart_activity, temperature,
    is_bot, bot_reason, network_org
  ) values (
    v_org, v_visitor, v_lead, nullif(p->>'user_id', '')::uuid, v_session, case when v_page then 1 else 0 end, 1,
    nullif(p->>'page_path', ''), nullif(p->>'page_path', ''), nullif(p->>'referrer', ''),
    nullif(p->>'utm_source', ''), nullif(p->>'utm_medium', ''), nullif(p->>'utm_campaign', ''),
    nullif(p->>'device_type', ''), nullif(p->>'browser', ''), nullif(p->>'os', ''),
    nullif(p->>'ip_address', ''), nullif(p->>'city', ''), nullif(p->>'region', ''), nullif(p->>'country', ''),
    v_push, v_gps, v_cart,
    case when v_lead is not null then 'quente' when v_bot then 'frio' when v_push or v_gps or v_cart then 'morno' else 'frio' end,
    v_bot, nullif(p->>'bot_reason', ''), nullif(p->>'network_org', '')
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
    is_bot = s.is_bot or excluded.is_bot,
    bot_reason = coalesce(s.bot_reason, excluded.bot_reason),
    network_org = coalesce(excluded.network_org, s.network_org),
    temperature = case
      when coalesce(excluded.lead_id, s.lead_id) is not null then 'quente'
      when s.is_bot or excluded.is_bot then 'frio'
      when s.push_granted or excluded.push_granted or s.location_shared or excluded.location_shared
        or s.cart_activity or excluded.cart_activity or s.sessions_count >= 3 then 'morno'
      else 'frio' end,
    updated_at = now();
end;
$$;

revoke all on function public.touch_site_visitor(jsonb) from public, anon, authenticated;
grant execute on function public.touch_site_visitor(jsonb) to service_role;
