-- Measurement only. Never change the terms of existing subscriptions.
create or replace function public.measure_plan_pilot()
returns jsonb language sql stable security invoker set search_path = public as $$
with roots as materialized (
  select id, name, plan_code, created_at,
    case when o.plan_code='trial' then (select cycle_start from billing_cycles bc join billing_plans bp
      on bp.id=bc.plan_id where bc.organization_id=o.id and bp.plan_code='trial' order by cycle_end desc limit 1) end trial_start
  from organizations o
  where coalesce(billing_organization_id,id)=id and status in ('active','trial')
    and plan_code in ('trial','starter','pro','scale')
    and accepted_custom_contract_terms(id) is null
    and (resolve_organization_contract_access(id)->>'allowed')::boolean
), companies as materialized (
  select r.id payer,o.id org from organizations o join roots r on r.id=coalesce(o.billing_organization_id,o.id)
  where o.status <> 'archived'
), profiles as (
  select organization_id org,provider network,selected_account_id external_id
  from social_connections where status='connected' and provider not in ('whatsapp','x')
    and accounts @> jsonb_build_array(jsonb_build_object('id',selected_account_id))
  union all
  select i.organization_id,t.network,t.external_id from organization_integrations i
  cross join lateral (values
    ('facebook',coalesce(nullif(i.metadata->>'selected_facebook_page_id',''),i.metadata->>'facebook_page_id')),
    ('instagram',coalesce(nullif(i.metadata->>'selected_instagram_business_id',''),i.metadata->>'instagram_business_id'))
  ) as t(network,external_id)
  where provider_id='meta-ads' and status='connected'
), pieces as (
  select p.organization_id org,p.id,coalesce(p.scheduled_for,p.approved_at,p.created_at) as at_time,
    bool_or(d.status='published') done, bool_or(d.status in ('queued','processing','uncertain')) pending,
    count(*) filter(where d.status='published') delivered
  from social_posts p join social_deliveries d on d.post_id=p.id and d.organization_id=p.organization_id
  where d.target not in ('whatsapp_groups','whatsapp_status')
  group by p.id,p.organization_id,p.scheduled_for,p.approved_at,p.created_at
  union all
  select organization_id,id,coalesce(scheduled_for,published_at,created_at),
    status='published' or completed.n>0,
    status in ('scheduled','researching') or coalesce(metadata->>'publish_uncertain','')='true',
    greatest(completed.n,(status='published')::int)
  from content_pipeline_items
  cross join lateral (select count(*) n from jsonb_array_elements(
    case when jsonb_typeof(metadata->'deliveries')='array' then metadata->'deliveries' else '[]'::jsonb end
  ) d where d->>'phase'='published') completed
  where scope='organization' and content_type='meta_organic_post'
    and metadata @> '{"meta_organic":true}'
), usage as (
  select r.id, count(*) filter(where p.done) published,
    count(*) filter(where not p.done and p.pending) reserved, sum(p.delivered) deliveries
  from pieces p join companies c on c.org=p.org join roots r on c.payer=r.id
  where case when r.plan_code='trial' then p.at_time>=coalesce(r.trial_start,r.created_at) and p.at_time<coalesce(r.trial_start,r.created_at)+interval '7 days'
    else date_trunc('month',p.at_time at time zone 'America/Sao_Paulo')=date_trunc('month',now() at time zone 'America/Sao_Paulo') end
  group by r.id
)
select coalesce(jsonb_agg(jsonb_build_object(
  'name',r.name,'code',r.plan_code,
  'companies',(select count(*) from companies where payer=r.id),
  'users',(select count(distinct m.user_id) from companies c join organization_members m on m.organization_id=c.org where c.payer=r.id),
  'agents',(select count(*) from companies c join agent_registry a on a.organization_id=c.org
    where c.payer=r.id and a.scope='organization' and a.status<>'archived' and a.metadata->>'client_created'='true'),
  'whatsapp',(select count(*) from companies c join whatsapp_instances w on w.organization_id=c.org where c.payer=r.id and w.status<>'archived'),
  'profiles',(select count(distinct (p.network,p.external_id)) from companies c join profiles p using(org)
    where c.payer=r.id and nullif(p.external_id,'') is not null),
  'posts',coalesce(u.published+u.reserved,0),'published',coalesce(u.published,0),
  'reserved',coalesce(u.reserved,0),'deliveries',coalesce(u.deliveries,0)
) order by r.name,r.id),'[]'::jsonb) from roots r left join usage u using(id)
$$;
revoke all on function public.measure_plan_pilot() from public, anon, authenticated;
grant execute on function public.measure_plan_pilot() to service_role;
