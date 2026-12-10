-- One durable head per Meta BUSINESS. Drafts never reserve the queue.
alter table meta_whatsapp_campaigns add column queue_account_key text;
alter table meta_whatsapp_campaigns add column queue_entered_at timestamptz;
alter table meta_whatsapp_campaigns add column queue_started_at timestamptz;
create index meta_campaign_queue_lookup on meta_whatsapp_campaigns(queue_account_key,scheduled_at,queue_entered_at) where status in ('running','paused');
update meta_whatsapp_campaigns set queue_entered_at=created_at where status in ('running','paused');

create function meta_campaign_queue_head(p_account text) returns uuid
language sql stable security definer set search_path=public as $$
 select c.id from meta_whatsapp_campaigns c
 where c.queue_account_key=p_account and c.status in ('running','paused') and c.queue_entered_at is not null
 and (c.queue_started_at is not null or c.scheduled_at<=now())
 and exists(select 1 from meta_whatsapp_campaign_recipients r where r.campaign_id=c.id and r.organization_id=c.organization_id and r.status in ('pending','processing'))
 order by (c.queue_started_at is null),c.queue_started_at,c.scheduled_at,c.queue_entered_at,c.id limit 1;
$$;
create function assign_meta_campaign_account(p_org uuid,p_phones text[],p_account text) returns void
language plpgsql security definer set search_path=public as $$
begin
 if p_account is null or p_account !~ '^business:[0-9]+$' then raise exception 'UNKNOWN_BUSINESS'; end if;
 perform pg_advisory_xact_lock(hashtextextended('meta-campaign-queue',0));
 update meta_whatsapp_campaigns c set queue_account_key=p_account
 where c.organization_id=p_org and c.phone_number_id=any(p_phones)
 and exists(select 1 from meta_whatsapp_connections n where n.organization_id=p_org and n.phone_number_id=c.phone_number_id)
 and c.queue_account_key is distinct from p_account;
end $$;
create function meta_campaign_queue_preview(p_org uuid,p_account text,p_current uuid default null) returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare head_id uuid; c meta_whatsapp_campaigns; remaining integer;
begin
 head_id:=meta_campaign_queue_head(p_account);
 if head_id is null or head_id=p_current then return jsonb_build_object('busy',false); end if;
 select * into c from meta_whatsapp_campaigns where id=head_id;
 select count(*) into remaining from meta_whatsapp_campaign_recipients where campaign_id=head_id and status in ('pending','processing');
 return jsonb_build_object('busy',true,'campaignId',case when c.organization_id=p_org then c.id else null end,'name',case when c.organization_id=p_org then c.name else 'Outra campanha desta conta' end,'remaining',remaining,'paused',c.status='paused');
end $$;
create function enqueue_meta_campaign(p_org uuid,p_id uuid,p_expected text,p_account text,p_can_send boolean,p_allow_queue boolean) returns jsonb
language plpgsql security definer set search_path=public as $$
declare c meta_whatsapp_campaigns; head_id uuid; waits boolean;
begin
 perform pg_advisory_xact_lock(hashtextextended('meta-campaign-queue',0));
 select * into c from meta_whatsapp_campaigns where id=p_id and organization_id=p_org for update;
 if not found or c.status<>p_expected or c.status not in ('draft','paused') then raise exception 'CAMPAIGN_CHANGED'; end if;
 if p_account is null or p_account !~ '^business:[0-9]+$' or c.queue_account_key is distinct from p_account then raise exception 'UNKNOWN_BUSINESS'; end if;
 head_id:=meta_campaign_queue_head(p_account);
 waits:=not p_can_send or (head_id is not null and head_id<>p_id);
 if waits and not p_allow_queue and c.scheduled_at<=now() then raise exception 'QUEUE_REQUIRED'; end if;
 update meta_whatsapp_campaigns set status='running',queue_entered_at=coalesce(queue_entered_at,now()),
 queue_started_at=case when (head_id is null or head_id=p_id) and scheduled_at<=now() then coalesce(queue_started_at,now()) else null end,
 auto_resume=false,auto_retry_attempts=0,pause_code=null,pause_reason=null,pause_details=null,paused_at=null,retry_after=null,updated_at=now()
 where id=p_id;
 return jsonb_build_object('status','running','queued',waits or c.scheduled_at>now(),'scheduledAt',c.scheduled_at);
end $$;
create or replace function claim_meta_whatsapp_campaign_batch(p_limit integer default 20) returns setof meta_whatsapp_campaign_recipients
language plpgsql security definer set search_path=public as $$
begin
 perform pg_advisory_xact_lock(hashtextextended('meta-campaign-queue',0));
 -- A crashed sender is never blindly retried after reserving an external message.
 update meta_whatsapp_campaign_recipients r set status=case when m.status in ('accepted','sent','delivered','read') then 'sent' when m.status='failed' then 'failed' else 'uncertain' end,message_id=m.id,detail='Recuperado após interrupção',updated_at=now()
 from meta_whatsapp_messages m where r.status='processing' and r.updated_at<now()-interval '10 minutes' and m.organization_id=r.organization_id and m.request_key=r.request_key;
 update meta_whatsapp_campaign_recipients r set status='pending',updated_at=now() where r.status='processing' and r.updated_at<now()-interval '10 minutes' and not exists(select 1 from meta_whatsapp_messages m where m.organization_id=r.organization_id and m.request_key=r.request_key);
 update meta_whatsapp_campaign_recipients r set status='cancelled',updated_at=now() from meta_whatsapp_campaigns c where c.id=r.campaign_id and c.organization_id=r.organization_id and c.status='cancelled' and r.status='pending';

 update meta_whatsapp_campaigns c set queue_started_at=now()
 where c.status='running' and c.queue_account_key like 'business:%' and c.queue_started_at is null and c.scheduled_at<=now()
 and c.id=meta_campaign_queue_head(c.queue_account_key)
 and not exists(select 1 from meta_whatsapp_campaign_recipients r join meta_whatsapp_campaigns other on other.id=r.campaign_id where other.queue_account_key=c.queue_account_key and other.id<>c.id and r.status='processing');
 return query with candidates as (
 select r.id from meta_whatsapp_campaign_recipients r join meta_whatsapp_campaigns c on c.id=r.campaign_id and c.organization_id=r.organization_id
 where r.status='pending' and c.status='running' and c.scheduled_at<=now() and c.queue_account_key like 'business:%'
 and c.id=meta_campaign_queue_head(c.queue_account_key)
 and not exists(select 1 from meta_whatsapp_campaign_recipients inflight join meta_whatsapp_campaigns other on other.id=inflight.campaign_id where other.queue_account_key=c.queue_account_key and other.id<>c.id and inflight.status='processing')
 order by c.queue_started_at,c.scheduled_at,r.updated_at,r.id limit least(greatest(p_limit,1),30) for update of r skip locked
 ) update meta_whatsapp_campaign_recipients r set status='processing',updated_at=now() from candidates q where r.id=q.id returning r.*;
end $$;
revoke all on function meta_campaign_queue_head(text),assign_meta_campaign_account(uuid,text[],text),meta_campaign_queue_preview(uuid,text,uuid),enqueue_meta_campaign(uuid,uuid,text,text,boolean,boolean) from public,anon,authenticated;
grant execute on function meta_campaign_queue_head(text),assign_meta_campaign_account(uuid,text[],text),meta_campaign_queue_preview(uuid,text,uuid),enqueue_meta_campaign(uuid,uuid,text,text,boolean,boolean) to service_role;

create or replace function public.meta_whatsapp_campaign_page(p_org uuid,p_query text default '',p_status text default '',p_sender text default '',p_page integer default 1)
returns jsonb language sql security definer set search_path=public stable as $$
 with filtered as materialized (
  select c.* from meta_whatsapp_campaigns c where c.organization_id=p_org
  and (coalesce(p_sender,'')='' or c.phone_number_id=p_sender)
  and (coalesce(p_status,'')='' or (p_status='scheduled' and c.status='running' and c.scheduled_at>now())
    or (p_status='running' and c.status='running' and c.scheduled_at<=now() and (c.queue_entered_at is null or c.queue_started_at is not null)) or (p_status='queued' and c.status='running' and c.scheduled_at<=now() and c.queue_entered_at is not null and c.queue_started_at is null) or (p_status not in ('scheduled','running','queued') and c.status=p_status))
  and (coalesce(trim(p_query),'')='' or strpos(lower(c.name||' '||c.template_name),lower(left(trim(p_query),120)))>0)
 ), pagination as (
  select count(*)::integer total,least(greatest(coalesce(p_page,1),1),greatest(1,ceil(count(*)/12.0)::integer)) page from filtered
 ), selected as (
  select c.* from filtered c order by c.created_at desc,c.id desc limit 12 offset ((select page from pagination)-1)*12
 ), summarized as (
  select c.created_at,c.id,to_jsonb(c)||jsonb_build_object('total',coalesce(a.total,0),'counts',coalesce(a.counts,'{}'::jsonb)) value
  from selected c left join lateral (
   select sum(n) total,jsonb_object_agg(s,n) counts from (
    select case when m.status in ('delivered','read','failed') then m.status else r.status end s,count(*) n
    from meta_whatsapp_campaign_recipients r left join meta_whatsapp_messages m on m.id=r.message_id and m.organization_id=r.organization_id
    where r.campaign_id=c.id and r.organization_id=p_org group by 1
   ) counted
  ) a on true
 ) select jsonb_build_object('campaigns',coalesce((select jsonb_agg(value order by created_at desc,id desc) from summarized),'[]'::jsonb),
 'total',total,'page',page,'pageSize',12) from pagination;
$$;
revoke all on function public.meta_whatsapp_campaign_page(uuid,text,text,text,integer) from public,anon,authenticated;
grant execute on function public.meta_whatsapp_campaign_page(uuid,text,text,text,integer) to service_role;

-- Recheck ownership immediately before each send, including after account remapping.
create function meta_campaign_has_turn(p_org uuid,p_id uuid) returns boolean
language sql stable security definer set search_path=public as $$
 select exists(select 1 from meta_whatsapp_campaigns c where c.id=p_id and c.organization_id=p_org and c.status='running'
 and c.queue_account_key like 'business:%' and c.scheduled_at<=now() and c.id=meta_campaign_queue_head(c.queue_account_key)
 and not exists(select 1 from meta_whatsapp_campaign_recipients r join meta_whatsapp_campaigns other on other.id=r.campaign_id where other.queue_account_key=c.queue_account_key and other.id<>c.id and r.status='processing'));
$$;
revoke all on function meta_campaign_has_turn(uuid,uuid) from public,anon,authenticated;
grant execute on function meta_campaign_has_turn(uuid,uuid) to service_role;
