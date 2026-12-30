-- Credits spent per day and resource by every company that shares the contract's balance.
create function public.account_usage_daily(p_org uuid, p_days int default 30, p_now timestamptz default now())
returns jsonb language sql stable security definer set search_path=public as $$
  with billing as (
    select coalesce(billing_organization_id,id) id from public.organizations where id=p_org
  ), companies as (
    select o.id from public.organizations o join billing b on o.id=b.id or o.billing_organization_id=b.id
  ), rows as (
    select (e.occurred_at at time zone 'America/Sao_Paulo')::date as day, e.feature_code,
      sum(coalesce(e.connecty_charge_credits,0)) credits, count(*) events
    from public.usage_events e
    where e.organization_id in (select id from companies) and e.status='completed' and e.occurred_at<=p_now
      and e.occurred_at >= ((p_now at time zone 'America/Sao_Paulo')::date - (least(greatest(p_days,1),90)-1)) at time zone 'America/Sao_Paulo'
    group by 1,2
  )
  select coalesce(jsonb_agg(jsonb_build_object('day',day,'featureCode',feature_code,'credits',credits,'events',events) order by day),'[]'::jsonb) from rows;
$$;
revoke all on function public.account_usage_daily(uuid,int,timestamptz) from public,anon,authenticated;
grant execute on function public.account_usage_daily(uuid,int,timestamptz) to service_role;
