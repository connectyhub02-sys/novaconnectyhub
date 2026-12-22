-- Public buildings of the ConnectyHub city. The panel and the installed app read the same list.
create table public.universe_sites (
  key text primary key check (key ~ '^[a-z0-9-]{2,40}$'),
  name text not null check (char_length(name) between 2 and 60),
  activity text not null default '' check (char_length(activity) <= 60),
  color text not null default '#94defe' check (color ~ '^#[0-9a-f]{6}$'),
  -- Position of the building in the city plan. Null keeps the partner's own architecture.
  lot_x numeric, lot_z numeric,
  published boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check ((lot_x is null) = (lot_z is null)), unique (lot_x, lot_z)
);
alter table public.universe_sites enable row level security;
revoke all on public.universe_sites from anon, authenticated;
grant select, insert, update, delete on public.universe_sites to service_role;
insert into public.universe_sites(key, name, activity, color, published) values
  ('gather', 'Gather', 'Turismo e ingressos', '#e498ff', true),
  ('vision', 'Grupo Vision Brasil', 'Automóveis de luxo', '#ffce81', true),
  ('hora', 'Hora Space', 'Aluguel de espaços', '#72ecd2', true);

-- What each sector of one company is really doing now. Counts only: no customer data leaves here.
create function public.office_activity(p_org uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  with t as (select date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo' as day)
  select jsonb_build_object(
    'agents', coalesce((select jsonb_object_agg(agent_id, jsonb_build_object('today', done, 'busy', busy)) from (
        select r.agent_id, count(*) filter (where r.started_at >= t.day and r.run_status::text = 'completed') done,
          bool_or((r.run_status::text = 'running' and r.finished_at is null and r.started_at > now() - interval '5 minutes')
            or (r.run_status::text = 'completed' and r.finished_at > now() - interval '90 seconds')) busy
        from agent_runs r, t where r.organization_id = p_org and r.agent_id is not null
          and r.started_at >= least(t.day, now() - interval '10 minutes') group by r.agent_id) a), '{}'::jsonb),
    'sales', (select jsonb_build_object(
        'ready', exists(select 1 from sales_catalog_skus where organization_id = p_org) or count(o.id) > 0,
        'busy', coalesce(bool_or(o.created_at > now() - interval '3 minutes'), false),
        'today', count(*) filter (where o.created_at >= t.day),
        'paid', count(*) filter (where o.created_at >= t.day and o.payment_status::text = 'confirmed'))
      from t left join sales_catalog_orders o on o.organization_id = p_org),
    'social', (select jsonb_build_object(
        'ready', exists(select 1 from social_connections where organization_id = p_org),
        'reconnect', (select count(*) from social_connections where organization_id = p_org and status = 'reconnect'),
        'busy', coalesce(bool_or(d.updated_at > now() - interval '3 minutes' and d.status in ('processing', 'published')), false),
        'drawing', exists(select 1 from ai_requests where organization_id = p_org and idempotency_key like 'studio:%'
          and status = 'processing' and created_at > now() - interval '3 minutes'),
        'today', count(*) filter (where d.status = 'published' and d.updated_at >= t.day),
        'scheduled', (select count(*) from social_posts where organization_id = p_org and state = 'approved' and scheduled_for > now()))
      from t left join social_deliveries d on d.organization_id = p_org and d.updated_at >= least(t.day, now() - interval '10 minutes')
      group by t.day),
    'ads', jsonb_build_object(
        'ready', exists(select 1 from integration_assets where organization_id = p_org and asset_type in ('meta_ad_account', 'google_ads_customer')),
        'busy', exists(select 1 from meta_creative_jobs where organization_id = p_org and status = 'running' and updated_at > now() - interval '5 minutes')
          or exists(select 1 from meta_trend_jobs where organization_id = p_org and status in ('preparing', 'processing') and updated_at > now() - interval '5 minutes')
          or exists(select 1 from meta_campaign_executions where organization_id = p_org and updated_at > now() - interval '3 minutes'),
        'alerts', (select count(*) from meta_ad_alerts where organization_id = p_org and resolved_at is null and read_at is null),
        'campaigns', (select count(*) from meta_ad_campaign_records where organization_id = p_org and published_at is not null and (end_at is null or end_at > now()))),
    'automation', (select jsonb_build_object(
        'ready', exists(select 1 from automation_policies where organization_id = p_org and (follow_up_enabled or returns_enabled))
          or (exists(select 1 from organizations where id = p_org and plan_code = 'internal')
            and exists(select 1 from platform_automation_flows where status::text = 'active')),
        'busy', coalesce(bool_or((d.status in ('processing', 'sending') and d.updated_at > now() - interval '5 minutes') or d.sent_at > now() - interval '3 minutes'), false),
        'today', count(*) filter (where d.sent_at >= t.day),
        'waiting', count(*) filter (where d.status = 'pending'))
      from t left join automation_dispatches d on d.organization_id = p_org
        and (d.status = 'pending' or d.updated_at >= least(t.day, now() - interval '10 minutes')) group by t.day),
    'tools', (select jsonb_build_object('busy', coalesce(bool_or(at > now() - interval '2 minutes'), false), 'today', count(*) filter (where at >= t.day))
      from t left join (
        select created_at at from voice_generations where organization_id = p_org and status in ('reserved', 'processing', 'completed') and created_at > now() - interval '25 hours'
        union all select created_at from intelligence_requests where organization_id = p_org and status not in ('failed', 'uncertain') and created_at > now() - interval '25 hours'
      ) x on true)
  );
$$;
revoke all on function public.office_activity(uuid) from public, anon, authenticated;
grant execute on function public.office_activity(uuid) to service_role;
