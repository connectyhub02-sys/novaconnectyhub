-- Page and search the entire tenant history; aggregate recipients only for this page.
create index if not exists meta_campaigns_org_created_page on public.meta_whatsapp_campaigns(organization_id,created_at desc,id desc);
create function public.meta_whatsapp_campaign_page(p_org uuid,p_query text default '',p_status text default '',p_sender text default '',p_page integer default 1)
returns jsonb language sql security definer set search_path=public stable as $$
 with filtered as materialized (
  select c.* from meta_whatsapp_campaigns c where c.organization_id=p_org
  and (coalesce(p_sender,'')='' or c.phone_number_id=p_sender)
  and (coalesce(p_status,'')='' or (p_status='scheduled' and c.status='running' and c.scheduled_at>now())
    or (p_status='running' and c.status='running' and c.scheduled_at<=now()) or (p_status not in ('scheduled','running') and c.status=p_status))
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
