-- Only the explicitly provisioned internal desktop may use operations.
alter table public.max_internal_identity add column operations_enabled boolean not null default false;

create table public.max_operation_receipts(
 id uuid primary key default gen_random_uuid(),
 device uuid not null references public.max_internal_identity(id),
 actor uuid not null references public.profiles(id),
 created_at timestamptz not null default now(),
 action text not null check(action in ('grant','edit_rule','edit_prompt')),
 target uuid not null,
 label text not null,
 proposal jsonb not null,
 result jsonb,
 applied_at timestamptz
);
alter table public.max_operation_receipts enable row level security;
revoke all on public.max_operation_receipts from public, anon, authenticated, service_role;

create function public.max_internal_operation(p_device uuid, p_stamp bigint, p_input jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog, public as $max$
declare
 actor_id_ uuid;
 op text:=p_input->>'action';
 q text:=trim(coalesce(p_input->>'query',''));
 terms text[];
 off_ int:=greatest(0,least(100000,coalesce((p_input->>'offset')::int,0)));
 today timestamptz:=date_trunc('day',now(),'America/Sao_Paulo');
 org uuid:=(p_input->>'organizationId')::uuid;
 target_id uuid;
 label_ text;
 amount numeric;
 agent public.agent_registry%rowtype;
 rule public.platform_product_compliance_rules%rowtype;
 entry public.max_operation_receipts%rowtype;
 proposal_ jsonb;
 output_ jsonb;
 tx uuid;
begin
 select d.actor_id into actor_id_ from public.max_internal_identity d
 join public.profiles p on p.id=d.actor_id and p.is_platform_admin
 where d.id=p_device and d.operations_enabled and d.last_stamp=p_stamp and d.revoked_at is null
 and d.expires_at>now() and abs(extract(epoch from clock_timestamp())*1000-p_stamp)<60000
 for update of d;
 if not found then raise exception 'invalid binding'; end if;
 -- Purge abandoned proposals on the next successful poll. Keep receipts, not copies of prompt text.
 update public.max_operation_receipts set proposal='{}'::jsonb
   where device=p_device and result is null and created_at<now()-interval '2 minutes' and proposal<>'{}'::jsonb;
 if length(q)>100 then raise exception 'invalid filter'; end if;
 if org is not null and op in ('overview','finance','marketing','resources','agents','prompt','edit_prompt','logs')
    and not exists(select 1 from public.organizations where id=org and status<>'archived') then
   return jsonb_build_object('error','Empresa inexistente ou arquivada.');
 end if;
 if op in ('clients','balance') then
   q:=translate(lower(q),'áàâãéêíóôõúç','aaaaeeiooouc');
   q:=replace(q,'grupo vision brasil','vision business group');
   terms:=array(select t from regexp_split_to_table(q,'[^a-z0-9]+') t where length(t)>1
     and t not in ('da','de','do','dos','das','empresa','cliente','saldo','creditos','ia'));
   if (op='balance' or q<>'') and cardinality(terms)=0 and org is null then return jsonb_build_object('error','Informe empresa ou titular.'); end if;
   with matches as (
     select o.id,o.name,o.status,o.plan_code,coalesce(o.billing_organization_id,o.id) as payer,p.full_name
     from public.organizations o left join public.profiles p on p.id=o.owner_id
     where o.status<>'archived' and o.plan_code is distinct from 'internal' and o.slug is distinct from 'connectyhub-internal'
       and (org is null or o.id=org)
       and not exists(select from unnest(terms) t where strpos(translate(lower(concat_ws(' ',o.name,p.company_name,p.full_name)),'áàâãéêíóôõúç','aaaaeeiooouc'),t)=0)
   ), chunk as (
     select *,count(*) over() n from matches order by name,id limit 20 offset off_
   )
   select jsonb_build_object('total',(select count(*) from matches),'offset',off_,
    'items',coalesce(jsonb_agg(jsonb_build_object('organizationId',c.id,'company',c.name,'owner',c.full_name,
      'status',c.status,'plan',c.plan_code) ||
     case when op='balance' and c.n=1 then jsonb_build_object(
      'billingOrganizationId',c.payer,'ai',case when w.id is not null then jsonb_build_object('balance',w.balance_credits,'reserved',w.reserved_credits,
        'available',w.balance_credits-w.reserved_credits,'status',w.status) end,
      'consultations',case when i.organization_id is not null then jsonb_build_object('balance',i.balance_credits,
        'reserved',i.reserved_credits,'available',i.balance_credits-i.reserved_credits) end)
     else '{}'::jsonb end order by c.name,c.id),'[]'::jsonb))
   into output_ from chunk c left join public.credit_wallets w on w.organization_id=c.payer
    left join public.intelligence_wallets i on i.organization_id=c.id;
   return output_;
 elsif op='overview' then
   return jsonb_build_object('since',today,'until',now(),'timezone','America/Sao_Paulo','organizationId',org,
     'companies',(select coalesce(jsonb_object_agg(status,n),'{}') from
       (select status,count(*) n from public.organizations where (org is null or id=org)
       and status<>'archived' and plan_code is distinct from 'internal' and slug is distinct from 'connectyhub-internal' group by status) g),
     'messages',(select jsonb_build_object('conversationsWithInbound',count(distinct conversation_id) filter(where direction='inbound'),
       'inbound',count(*) filter(where direction='inbound'),'outbound',count(*) filter(where direction='outbound'))
       from public.conversation_messages where occurred_at between today and now() and (org is null or organization_id=org)),
     'agents',(select jsonb_build_object('runs',count(*),'failed',count(*) filter(where run_status='failed'),
       'waitingApproval',count(*) filter(where run_status='needs_approval')) from public.agent_runs
       where started_at between today and now() and (org is null or organization_id=org)),
     'platformPayments',(select jsonb_build_object('approved',count(*),'grossBRL',coalesce(sum(amount_brl),0))
       from public.billing_payments where paid_at between today and now() and status='approved' and (org is null or organization_id=org)),
     'integrationFailures',(select count(*) from public.integration_action_logs where created_at between today and now()
       and status::text in ('error','failed') and (org is null or organization_id=org)));
 elsif op='logs' then
   return (select coalesce(jsonb_agg(x order by x.at desc),'[]') from (
    select * from (
     select started_at as at,'agent' as source,organization_id,id::text as reference,run_status::text as status,
       case when error_message ilike '%timeout%' then 'timeout' when error_message ilike '%credit%' then 'credits'
        when error_message ilike '%quota%' then 'quota' else 'agent_run' end as event
     from public.agent_runs where started_at>now()-interval '7 days' and run_status='failed'
       and (org is null or organization_id=org)
     union all
     select created_at,'integration',organization_id,provider_id::text,status::text,left(action::text,80)
     from public.integration_action_logs where created_at>now()-interval '7 days' and status::text not in ('success','completed')
       and (org is null or organization_id=org)
     union all
     select created_at,'audit',null,target_table::text,'recorded',left(event_type,80)
     from public.maintenance_audit_logs where org is null and created_at>now()-interval '7 days'
    ) events where q='' or strpos(lower(concat_ws(' ',source,event,status,reference)),lower(q))>0
    order by at desc limit 20 offset off_) x);
 elsif op in ('agents','prompt') then
   return (select coalesce(jsonb_agg(x),'[]') from (
      select id as "agentId",name,persona_name,scope,organization_id,sector_name,status,updated_at as version,
       case when op='prompt' then prompt end as prompt
      from public.agent_registry where status<>'archived'
       and ((org is null and scope='platform' and organization_id is null) or (org is not null and scope='organization' and organization_id=org))
       and (op='agents' or id=(p_input->>'agentId')::uuid)
       and (q='' or strpos(lower(concat_ws(' ',name,persona_name)),lower(q))>0)
       order by name,id limit 20 offset off_) x);
 elsif op='marketing' then
   return jsonb_build_object('social',(select coalesce(jsonb_agg(x),'[]') from
     (select organization_id,target,status,count(*) as deliveries,max(updated_at) as latest from public.social_deliveries
      where (org is null or organization_id=org) and updated_at>now()-interval '30 days'
      group by organization_id,target,status order by latest desc limit 20 offset off_) x),
    'content',(select coalesce(jsonb_agg(x),'[]') from
      (select id,organization_id,content_type,title,status,scheduled_for,published_at from public.content_pipeline_items
       where (org is null or organization_id=org) order by updated_at desc limit 12 offset off_) x),
    'whatsapp',(select coalesce(jsonb_agg(x),'[]') from
      (select id,organization_id,name,status,last_run_at,last_error is not null as has_error from public.whatsapp_traffic_campaigns
       where (org is null or organization_id=org) order by updated_at desc limit 12 offset off_) x),
    'ads',(select coalesce(jsonb_agg(x),'[]') from
      (select id,organization_id,status,updated_at from public.meta_campaign_executions
       where (org is null or organization_id=org) order by updated_at desc limit 12 offset off_) x));
 elsif op='finance' then
   return jsonb_build_object('since',date_trunc('month',now(),'America/Sao_Paulo'),'until',now(),'organizationId',org,
     'approvedPlatformPaymentsBRL',(select coalesce(sum(amount_brl),0) from public.billing_payments
       where paid_at between date_trunc('month',now(),'America/Sao_Paulo') and now() and status='approved' and (org is null or organization_id=org)),
     'subscriptions',(select coalesce(jsonb_object_agg(status,n),'{}') from
       (select status,count(*) n from public.organization_subscriptions where (org is null or organization_id=org)
        and subscription_kind='plan' group by status) g),
     'ordersCreatedByPaymentStatus',(select coalesce(jsonb_agg(x),'[]') from (select payment_status,count(*) orders
       from public.sales_catalog_orders where created_at between date_trunc('month',now(),'America/Sao_Paulo') and now()
       and (org is null or organization_id=org) group by payment_status) x),
     'aiUsage',(select jsonb_build_object('events',count(*),'credits',sum(connecty_charge_credits))
       from public.usage_events where occurred_at between date_trunc('month',now(),'America/Sao_Paulo') and now() and (org is null or organization_id=org)));
 elsif op='resources' then
   if q='' then return jsonb_build_object('available',to_jsonb(array['whatsapp','integrations','plans','products','contracts','voices','leads','sectors','automations','followups','attendance','bookings','meetings','videos','social','social_library','calendar','campaigns','deployments','intelligence','invoices','payments','credit_movements','subscriptions','usage','orders','webhooks','messages','official','ai_projects','voice_projects','api_clients','approvals','traffic','history','visitors','links','catalog','billing_settings','mcp','google','voice_usage','traffic_drafts','billing_cycles','private_channels','whatsapp_threads','instances'])); end if;
   return (select coalesce(jsonb_agg(x),'[]') from (
     select * from (
       select 'whatsapp' as resource,organization_id,id::text as id,display_name as name,status::text,updated_at from public.whatsapp_instances
       union all select 'integrations',organization_id,id::text,provider_id::text,status::text,updated_at from public.organization_integrations
       union all select 'plans',null,id::text,name,status::text,updated_at from public.billing_plans
       union all select 'products',null,id::text,name,status::text,updated_at from public.platform_products
       union all select 'contracts',organization_id,id::text,name,base_plan_code,created_at from public.organization_custom_contracts
       union all select 'voices',organization_id,id::text,name,status::text,updated_at from public.voice_clones
       union all select 'leads',organization_id,id::text,channel::text,status::text,updated_at from public.leads
       union all select 'sectors',null,id::text,name,status::text,updated_at from public.platform_whatsapp_sectors
       union all select 'automations',null,id::text,name,status::text,updated_at from public.platform_automation_flows
       union all select 'followups',organization_id,organization_id::text,timezone,follow_up_enabled::text,updated_at from public.automation_policies
       union all select 'attendance',organization_id,id::text,channel::text,status::text,updated_at from public.conversations
       union all select 'bookings',organization_id,id::text,starts_at::text,status::text,updated_at from public.customer_agenda_bookings
       union all select 'meetings',null,id::text,starts_at::text,status::text,starts_at from public.custom_software_meeting_slots
       union all select 'videos',organization_id,id::text,title,state::text,updated_at from public.video_service_jobs
       union all select 'social',organization_id,id::text,provider::text,status::text,updated_at from public.social_connections
       union all select 'social_library',organization_id,media_id::text,mode::text,state::text,selected_at from public.social_media_retention
       union all select 'calendar',organization_id,id::text,scheduled_for::text,state::text,updated_at from public.social_posts
       union all select 'campaigns',organization_id,id::text,owner_type::text,revision::text,updated_at from public.commercial_campaigns
       union all select 'deployments',p.organization_id,d.id::text,p.name,d.stage::text,d.updated_at from public.infra_deployments d join public.infra_projects p on p.id=d.project_id
       union all select 'intelligence',organization_id,id::text,service_code,status::text,created_at from public.intelligence_batches
       union all select 'invoices',organization_id,id::text,total_brl::text,status::text,updated_at from public.billing_invoices
       union all select 'payments',organization_id,id::text,amount_brl::text,status::text,updated_at from public.billing_payments
       union all select 'credit_movements',organization_id,id::text,amount_credits::text,transaction_type::text,created_at from public.credit_transactions
       union all select 'subscriptions',organization_id,id::text,plan_code,status::text,updated_at from public.organization_subscriptions
       union all select 'usage',organization_id,id::text,feature_code,status::text,created_at from public.usage_events
       union all select 'orders',organization_id,id::text,payment_status::text,status::text,updated_at from public.sales_catalog_orders
       union all select 'webhooks',organization_id,id::text,event_type,processing_status::text,created_at from public.whatsapp_webhook_events
       union all select 'messages',organization_id,id::text,message_type::text,status::text,updated_at from public.whatsapp_outbound_deliveries
       union all select 'official',organization_id,organization_id::text,label,status::text,connected_at from public.meta_whatsapp_connections
       union all select 'ai_projects',organization_id,id::text,name,status::text,created_at from public.ai_projects
       union all select 'voice_projects',organization_id,id::text,name,status::text,created_at from public.voice_projects
       union all select 'api_clients',organization_id,id::text,name,status::text,updated_at from public.connectyhub_api_clients
       union all select 'approvals',organization_id,id::text,trigger_source::text,run_status::text,started_at from public.agent_runs where run_status='needs_approval'
       union all select 'traffic',organization_id,id::text,platform::text,status::text,created_at from public.traffic_ai_analyses
       union all select 'history',a.organization_id,v.id::text,a.name,v.version_number::text,v.created_at from public.agent_prompt_versions v join public.agent_registry a on a.id=v.agent_id
       union all select 'visitors',organization_id,id::text,device_type::text,temperature::text,last_seen_at from public.site_visitors where not is_bot
       union all select 'links',organization_id,id::text,label,click_count::text,created_at from public.whatsapp_outbound_links
       union all select 'catalog',organization_id,id::text,title,status::text,updated_at from public.sales_catalog_skus
       union all select 'billing_settings',null,id::text,setting_key,checkout_mode::text,updated_at from public.platform_billing_settings
       union all select 'mcp',null,id::text,'ConnectyHub',enabled::text,updated_at from public.connectyhub_mcp_settings
       union all select 'google',organization_id,service::text,service::text,automatic::text,updated_at from public.google_service_connections
       union all select 'voice_usage',organization_id,id::text,model_id,status::text,updated_at from public.voice_generations
       union all select 'traffic_drafts',organization_id,id::text,title,status::text,updated_at from public.traffic_ai_execution_drafts
       union all select 'billing_cycles',organization_id,id::text,used_credits::text,status::text,updated_at from public.billing_cycles
       union all select 'private_channels',organization_id,conversation_id::text,channel::text,confirmation_source::text,confirmed_at from public.lead_private_channels
       union all select 'whatsapp_threads',organization_id,null,'WhatsApp',status::text,last_message_at from public.meta_whatsapp_threads
       union all select 'instances',organization_id,id::text,name,environment::text,null from public.infra_projects
     ) g where (org is null or organization_id=org) and resource=q
     order by updated_at desc nulls last,id limit 20 offset off_) x);
 elsif op='compliance' then
   return (select coalesce(jsonb_agg(x),'[]') from (select id,name,country_code,action,is_enabled,keywords,intent_keywords,blocked_message,updated_at
     from public.platform_product_compliance_rules where q='' or strpos(lower(name),lower(q))>0 order by name,id limit 10 offset off_) x);
 elsif op='operations' then
   return (select coalesce(jsonb_agg(x),'[]') from (select id,created_at,action,label,applied_at,result
     from public.max_operation_receipts where device=p_device and actor=actor_id_ order by created_at desc limit 20 offset off_) x);
 end if;
 if op in ('grant','edit_rule','edit_prompt') then
   if op='grant' then
     amount:=(p_input->>'amount')::numeric;
     if amount is null or amount<=0 or amount>999999999999 or scale(amount)>6 or length(trim(coalesce(p_input->>'reason',''))) not between 3 and 240 then
       return jsonb_build_object('error','Informe valor positivo e motivo.');
     end if;
     select o.id,concat_ws(' / ',o.name,p.full_name) into target_id,label_ from public.organizations o
       left join public.profiles p on p.id=o.owner_id join public.credit_wallets w on w.organization_id=o.id
       where o.id=org and o.status<>'archived' and w.status='active' and coalesce(o.billing_organization_id,o.id)=o.id;
     if not found then return jsonb_build_object('error','Empresa ou carteira indisponível.'); end if;
     proposal_:=jsonb_build_object('creditsAI',amount,'reason',trim(p_input->>'reason'));
   elsif op='edit_prompt' then
     select * into agent from public.agent_registry where id=(p_input->>'agentId')::uuid and status<>'archived'
       and ((org is null and scope='platform' and organization_id is null) or (org is not null and scope='organization' and organization_id=org));
     if not found or agent.updated_at is distinct from (p_input->>'version')::timestamptz or agent.updated_at is null then
       return jsonb_build_object('error','Agente indisponível ou alterado. Consulte o prompt de novo.'); end if;
     if jsonb_typeof(p_input->'prompt') is distinct from 'string' or length(trim(p_input->>'prompt')) not between 1 and 8000 then
       return jsonb_build_object('error','Tamanho de prompt inválido.'); end if;
     target_id:=agent.id;
     label_:=concat_ws(' / ',coalesce((select name from public.organizations where id=org),'ConnectyHub'),agent.name);
     proposal_:=jsonb_build_object('version',agent.updated_at,'organizationId',org,'prompt',trim(p_input->>'prompt'));
   else
     select * into rule from public.platform_product_compliance_rules where id=(p_input->>'ruleId')::uuid;
     if not found then return jsonb_build_object('error','Regra indisponível.'); end if;
     target_id:=rule.id;
     label_:=rule.name;
     if not (p_input ?| array['enabled','blockedMessage','policy']) or
       (p_input?'enabled' and jsonb_typeof(p_input->'enabled')<>'boolean') or
       (p_input?'blockedMessage' and (jsonb_typeof(p_input->'blockedMessage')<>'string' or length(trim(p_input->>'blockedMessage')) not between 1 and 500)) or
       (p_input?'policy' and coalesce(p_input->>'policy','') not in ('block_all','block_checkout','warn'))
     then return jsonb_build_object('error','Informe uma alteração válida de regra.'); end if;
     proposal_:=jsonb_build_object('version',rule.updated_at,'enabled',coalesce((p_input->>'enabled')::boolean,rule.is_enabled),
       'policy',coalesce(p_input->>'policy',rule.action),'blockedMessage',coalesce(trim(p_input->>'blockedMessage'),rule.blocked_message));
   end if;
   insert into public.max_operation_receipts(device,actor,action,target,label,proposal)
     values(p_device,actor_id_,op,target_id,label_,proposal_) returning * into entry;
   return jsonb_build_object('preview',true,'id',entry.id,'label',label_,'target',target_id,'change',proposal_);
 elsif op in ('confirm','receipt') then
   select * into entry from public.max_operation_receipts where id=(p_input->>'receiptId')::uuid
    and device=p_device and actor=actor_id_ for update;
   if not found then return jsonb_build_object('error','Pedido desconhecido.'); end if;
   if entry.result is not null then return entry.result; end if;
   if entry.created_at<now()-interval '2 minutes' then return jsonb_build_object('error','Pedido expirado.'); end if;
   if op='receipt' then return jsonb_build_object('pending',true); end if;
   if entry.action='grant' then
     perform 1 from public.organizations o left join public.profiles p on p.id=o.owner_id
      join public.credit_wallets w on w.organization_id=o.id
      where o.id=entry.target and o.status<>'archived' and w.status='active' and coalesce(o.billing_organization_id,o.id)=o.id and concat_ws(' / ',o.name,p.full_name)=entry.label for update of o,w;
     if not found then return jsonb_build_object('error','Cadastro alterado. Consulte novamente.'); end if;
     tx:=public.grant_credit_wallet(entry.target,(entry.proposal->>'creditsAI')::numeric,entry.proposal->>'reason',
      'max-grant:'||entry.id,jsonb_build_object('actor_id',actor_id_,'source','max_internal','receipt',entry.id),'grant');
     output_:=jsonb_build_object('transactionId',tx,'balance',(select balance_credits from public.credit_wallets where organization_id=entry.target));
   elsif entry.action='edit_prompt' then
     select * into agent from public.agent_registry where id=entry.target and status<>'archived'
       and updated_at=(entry.proposal->>'version')::timestamptz
       and organization_id is not distinct from (entry.proposal->>'organizationId')::uuid for update;
     if not found then return jsonb_build_object('error','Agente alterado. Consulte novamente.'); end if;
     insert into public.agent_prompt_versions(agent_id,version_number,prompt,change_note,created_by)
       values(agent.id,coalesce((select max(version_number) from public.agent_prompt_versions where agent_id=agent.id),0)+1,
        entry.proposal->>'prompt','Max interno - alteração confirmada',actor_id_);
     update public.agent_registry set prompt=entry.proposal->>'prompt',updated_at=clock_timestamp(),
       status=case when status='paused' then status else 'needs_review' end,
       metadata=coalesce(metadata,'{}')||jsonb_build_object('prompt_control',jsonb_build_object(
         'last_updated_at',now(),'last_updated_by',actor_id_,'previous_length',length(agent.prompt),'current_length',length(entry.proposal->>'prompt')))
         ||jsonb_build_object('prompt_builder_config',
           (case when jsonb_typeof(metadata->'prompt_builder_config')='object' then metadata->'prompt_builder_config' else '{}'::jsonb end)||'{"mode":"manual"}'::jsonb)
       where id=entry.target;
     insert into public.maintenance_audit_logs(actor_id,event_type,target_table,target_id,metadata)
       values(actor_id_,'agent.prompt_updated','agent_registry',entry.target,jsonb_build_object('source','max_internal',
       'receipt',entry.id,'previousLength',length(agent.prompt),'currentLength',length(entry.proposal->>'prompt')));
     output_:=jsonb_build_object('agentId',agent.id,'length',length(entry.proposal->>'prompt'));
   else
     update public.platform_product_compliance_rules set is_enabled=(entry.proposal->>'enabled')::boolean,
      action=entry.proposal->>'policy',blocked_message=entry.proposal->>'blockedMessage',updated_by=actor_id_,updated_at=clock_timestamp()
      where id=entry.target and name=entry.label and updated_at=(entry.proposal->>'version')::timestamptz returning * into rule;
     if not found then return jsonb_build_object('error','Regra alterada. Consulte novamente.'); end if;
     output_:=jsonb_build_object('rule',rule.id,'enabled',rule.is_enabled,'policy',rule.action,'updatedAt',rule.updated_at);
   end if;
   output_:=output_||jsonb_build_object('applied',true,'receiptId',entry.id,'label',entry.label,'action',entry.action);
   update public.max_operation_receipts set result=output_,applied_at=now(),proposal=proposal-'prompt' where id=entry.id;
   return output_;
 end if;
 raise exception 'unknown operation';
end;
$max$;
revoke all on function public.max_internal_operation(uuid,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.max_internal_operation(uuid,bigint,jsonb) to service_role;
notify pgrst, 'reload schema';
