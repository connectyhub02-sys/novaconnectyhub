-- Presentation/lineage only: no campaign is started and no recipient is requeued.
alter table public.meta_whatsapp_campaigns add column recovery_parent_id uuid references public.meta_whatsapp_campaigns(id);
create index meta_campaign_recovery_parent on public.meta_whatsapp_campaigns(organization_id,recovery_parent_id) where recovery_parent_id is not null;

-- Only the exact fingerprint written by create_meta_campaign_recovery identifies a parent.
update public.meta_whatsapp_campaigns child set recovery_parent_id=parent.id
from public.meta_whatsapp_campaigns parent
where child.organization_id=parent.organization_id and child.id<>parent.id
and child.request_fingerprint='recovery:'||parent.id::text;

create function public.meta_campaign_recovery_lineage() returns trigger
language plpgsql set search_path=public as $$
declare parent meta_whatsapp_campaigns;
begin
 if new.request_fingerprint like 'recovery:%' then
  select * into parent from meta_whatsapp_campaigns where organization_id=new.organization_id
   and 'recovery:'||id::text=new.request_fingerprint;
  if not found or parent.recovery_parent_id is not null then raise exception 'INVALID_RECOVERY_PARENT'; end if;
  new.recovery_parent_id:=parent.id;
 end if;
 if new.recovery_parent_id is not null and not exists(select 1 from meta_whatsapp_campaigns p
   where p.id=new.recovery_parent_id and p.organization_id=new.organization_id and p.recovery_parent_id is null and p.id<>new.id)
 then raise exception 'INVALID_RECOVERY_PARENT'; end if;
 return new;
end $$;
create trigger meta_campaign_recovery_lineage before insert or update of recovery_parent_id,organization_id,request_fingerprint
on public.meta_whatsapp_campaigns for each row execute function public.meta_campaign_recovery_lineage();

-- Unique(campaign_id,phone) + existing unique(recovery_source_id) = one recovery per contact.
-- Also reject recovery-of-recovery and cross-tenant/contact/parent links at the DB boundary.
create function public.meta_campaign_recovery_contact_guard() returns trigger
language plpgsql set search_path=public as $$
begin
 if new.recovery_source_id is not null and not exists(
  select 1 from meta_whatsapp_campaign_recipients source
  join meta_whatsapp_campaigns child on child.id=new.campaign_id and child.organization_id=new.organization_id
  where source.id=new.recovery_source_id and source.organization_id=new.organization_id
  and source.campaign_id=child.recovery_parent_id and source.phone=new.phone and source.recovery_source_id is null
 ) then raise exception 'INVALID_RECOVERY_CONTACT'; end if;
 return new;
end $$;
create trigger meta_campaign_recovery_contact_guard before insert or update of recovery_source_id,campaign_id,organization_id,phone
on public.meta_whatsapp_campaign_recipients for each row execute function public.meta_campaign_recovery_contact_guard();

create or replace function public.meta_campaign_recovery_candidates(p_org uuid,p_campaign uuid)
returns setof public.meta_whatsapp_campaign_recipients language sql security definer set search_path=public stable as $$
 select r.* from meta_whatsapp_campaign_recipients r
 join meta_whatsapp_campaigns c on c.id=r.campaign_id and c.organization_id=r.organization_id
 join meta_whatsapp_messages m on m.id=r.message_id and m.organization_id=r.organization_id
 where r.organization_id=p_org and c.id=p_campaign and c.recovery_parent_id is null and c.status in ('completed','paused')
 and r.status in ('sent','failed') and m.status='failed' and m.direction='outbound'
 and (m.error_code='131048' or (m.error_code='131049' and m.updated_at<=now()-interval '24 hours'))
 and r.recovery_source_id is null
 and not exists(select 1 from meta_whatsapp_campaign_recipients child where child.recovery_source_id=r.id)
 and not exists(select 1 from meta_whatsapp_receipts receipt where receipt.phone_number_id=m.phone_number_id and receipt.provider_message_id=m.provider_message_id and receipt.status in ('delivered','read'));
$$;

-- Latest state from both persisted messages and receipts; a late read/delivery must win.
create function public.meta_campaign_contact_states(p_org uuid,p_campaign uuid)
returns table(id uuid,state text,recovery_source_id uuid) language sql security definer set search_path=public stable as $$
 select r.id,case when m.status='read' or receipt.was_read then 'read'
  when m.status='delivered' or receipt.was_delivered then 'delivered'
  when m.status='failed' then 'failed' else r.status end,r.recovery_source_id
 from meta_whatsapp_campaign_recipients r
 left join meta_whatsapp_messages m on m.id=r.message_id and m.organization_id=r.organization_id
 left join lateral (select bool_or(x.status='read') was_read,bool_or(x.status='delivered') was_delivered
  from meta_whatsapp_receipts x where x.phone_number_id=m.phone_number_id and x.provider_message_id=m.provider_message_id) receipt on true
 where r.organization_id=p_org and r.campaign_id=p_campaign;
$$;

create function public.meta_campaign_attempt_summary(p_org uuid,p_campaign uuid)
returns jsonb language sql security definer set search_path=public stable as $$
 select to_jsonb(c)||jsonb_build_object('total',coalesce(a.total,0),'counts',coalesce(a.counts,'{}'::jsonb))
 from meta_whatsapp_campaigns c left join lateral (
  select sum(n) total,jsonb_object_agg(state,n) counts from (
   select state,count(*) n from meta_campaign_contact_states(p_org,c.id) group by state
  ) counted
 ) a on true where c.organization_id=p_org and c.id=p_campaign;
$$;

create function public.meta_campaign_group_summary(p_org uuid,p_campaign uuid)
returns jsonb language sql security definer set search_path=public stable as $$
 with original as materialized (select * from meta_campaign_contact_states(p_org,p_campaign)),
 recovery as materialized (
  select s.* from meta_whatsapp_campaigns child
  cross join lateral meta_campaign_contact_states(p_org,child.id) s
  where child.organization_id=p_org and child.recovery_parent_id=p_campaign
 ), final as (
  select o.id,case when o.state='read' or r.state='read' then 'read'
   when o.state='delivered' or r.state='delivered' then 'delivered'
   when o.state in ('sent','uncertain','processing') then o.state
   when r.state is not null and r.state not in ('cancelled','skipped') then r.state
   else o.state end state,
   r.id is not null reserved,r.state in ('delivered','read') and o.state not in ('delivered','read') recovered,
   r.state='failed' exhausted
  from original o left join recovery r on r.recovery_source_id=o.id
 ), counted as (select state,count(*) n from final group by state)
 select jsonb_build_object('total',(select count(*) from final),'counts',coalesce((select jsonb_object_agg(state,n) from counted),'{}'::jsonb),
  'recovered',(select count(*) from final where recovered),'recovery_reserved',(select count(*) from final where reserved),
  'recovery_exhausted',(select count(*) from final where exhausted and state not in ('delivered','read')),
  'recovery_eligible',(select count(*) from meta_campaign_recovery_candidates(p_org,p_campaign)));
$$;

create or replace function public.meta_whatsapp_campaign_group_page(p_org uuid,p_query text default '',p_status text default '',p_sender text default '',p_page integer default 1)
returns jsonb language sql security definer set search_path=public stable as $$
 with filtered as materialized (
  select root.* from meta_whatsapp_campaigns root where root.organization_id=p_org and root.recovery_parent_id is null
  and (coalesce(p_sender,'')='' or root.phone_number_id=p_sender)
  and exists(select 1 from meta_whatsapp_campaigns c where c.organization_id=p_org and (c.id=root.id or c.recovery_parent_id=root.id)
   and (coalesce(p_status,'')='' or (p_status='scheduled' and c.status='running' and c.scheduled_at>now())
    or (p_status='running' and c.status='running' and c.scheduled_at<=now() and (c.queue_entered_at is null or c.queue_started_at is not null))
    or (p_status='queued' and c.status='running' and c.scheduled_at<=now() and c.queue_entered_at is not null and c.queue_started_at is null)
    or (p_status not in ('scheduled','running','queued') and c.status=p_status))
   and (coalesce(trim(p_query),'')='' or strpos(lower(c.name||' '||c.template_name),lower(left(trim(p_query),120)))>0))
 ), pagination as (
  select count(*)::integer total,least(greatest(coalesce(p_page,1),1),greatest(1,ceil(count(*)/12.0)::integer)) page from filtered
 ), selected as (
  select c.* from filtered c order by c.created_at desc,c.id desc limit 12 offset ((select page from pagination)-1)*12
 ), summarized as (
  select c.created_at,c.id,meta_campaign_attempt_summary(p_org,c.id)||jsonb_build_object(
   'summary',meta_campaign_group_summary(p_org,c.id),
   'recoveries',coalesce((select jsonb_agg(meta_campaign_attempt_summary(p_org,child.id) order by child.created_at,child.id)
    from meta_whatsapp_campaigns child where child.organization_id=p_org and child.recovery_parent_id=c.id),'[]'::jsonb)) value from selected c
 ) select jsonb_build_object('campaigns',coalesce((select jsonb_agg(value order by created_at desc,id desc) from summarized),'[]'::jsonb),
 'total',total,'page',page,'pageSize',12) from pagination;
$$;
revoke all on function public.meta_campaign_recovery_lineage(),public.meta_campaign_recovery_contact_guard(),public.meta_campaign_contact_states(uuid,uuid),public.meta_campaign_attempt_summary(uuid,uuid),public.meta_campaign_group_summary(uuid,uuid) from public,anon,authenticated;
grant execute on function public.meta_campaign_contact_states(uuid,uuid),public.meta_campaign_attempt_summary(uuid,uuid),public.meta_campaign_group_summary(uuid,uuid) to service_role;
revoke all on function public.meta_whatsapp_campaign_group_page(uuid,text,text,text,integer) from public,anon,authenticated;
grant execute on function public.meta_whatsapp_campaign_group_page(uuid,text,text,text,integer) to service_role;
