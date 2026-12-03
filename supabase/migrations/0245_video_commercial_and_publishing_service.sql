begin;
alter table public.video_service_settings add column publishing_price numeric(12,2) not null default 99 check(publishing_price>0), add column publishing_enabled boolean not null default false, add column publishing_terms text not null default '';
insert into public.billing_plans(plan_code,name,status,monthly_price_brl,included_credits,offer_kind,billing_cycle,billing_interval)
values('social_publishing','Publicação nas redes sociais','draft',99,0,'product','recurring','month') on conflict(plan_code) do nothing;
insert into public.platform_products(product_code,slug,name,agent_tag,status,owner_type,sales_channel_type,billing_cycle,billing_interval,price,fulfillment,metadata)
values('SOCIAL_PUBLISHING','publicacao-redes-sociais','Publicação nas redes sociais','social_publishing','draft','connectyhub','direct','recurring','month','99','{"mode":"service"}','{"product_kind":"social_publishing"}') on conflict(product_code) do nothing;

create function public.has_social_publishing_service(p_org uuid) returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.organizations o
 join public.organization_subscriptions s on s.organization_id=o.id and s.plan_code='social_publishing' and s.subscription_kind='product'
 join public.billing_payments p on p.subscription_id=s.id and p.status='approved'
 join public.billing_payment_fulfillments f on f.payment_id=p.id
 where o.id=p_org and o.status='active' and s.status in ('active','canceled','past_due')
 and (p.payload#>>'{commercial_terms,social_publishing}')='true' and f.cycle_start<=now() and f.cycle_end>now());
$$;
revoke all on function public.has_social_publishing_service(uuid) from public,anon,authenticated;
grant execute on function public.has_social_publishing_service(uuid) to service_role;
create function public.my_social_publishing_service() returns boolean language sql stable security definer set search_path=public as $$
 select coalesce(public.has_social_publishing_service((select o.id from public.organizations o join public.organization_members m on m.organization_id=o.id where m.user_id=auth.uid() order by o.created_at,o.id limit 1)),false);
$$;
revoke all on function public.my_social_publishing_service() from public,anon;
grant execute on function public.my_social_publishing_service() to authenticated,service_role;
create or replace function public.create_video_service_checkout(p_user uuid,p_org uuid,p_edit integer,p_clone integer,p_mode text,p_request uuid,p_accepted_terms text default null) returns uuid
language plpgsql security definer set search_path=public as $$
declare cfg public.video_service_settings; plan public.billing_plans; s public.organization_subscriptions;
 inv uuid:=gen_random_uuid(); pay uuid:=gen_random_uuid(); terms jsonb; m jsonb; amount numeric; base numeric; discount integer;
begin
 perform 1 from public.organizations where id=p_org and owner_id=p_user and status not in ('blocked','suspended','archived','paused') for update;
 if not found then raise exception 'VIDEO_BUYER_MISMATCH';end if;
 if p_edit is null or p_clone is null or p_edit<0 or p_clone<0 or p_edit+p_clone not between 1 and 100 or p_mode not in ('one_time','recurring') or p_request is null then raise exception 'VIDEO_INVALID_SELECTION';end if;
 select * into s from public.organization_subscriptions where organization_id=p_org and metadata->>'video_request_id'=p_request::text;
 if found then
   if (s.metadata#>>'{commercial_terms,video_edit_quantity}')::int<>p_edit or (s.metadata#>>'{commercial_terms,video_clone_quantity}')::int<>p_clone or s.metadata#>>'{commercial_terms,billing_cycle}'<>p_mode then raise exception 'VIDEO_REQUEST_CHANGED';end if;
   if s.metadata#>>'{commercial_terms,video_terms}' is distinct from p_accepted_terms then raise exception 'VIDEO_TERMS_CHANGED';end if;
   return s.id;
 end if;
 select * into cfg from public.video_service_settings where id=true for share;
 if not cfg.enabled or length(trim(cfg.terms))<20 then raise exception 'VIDEO_OFFER_UNAVAILABLE';end if;
 if cfg.terms is distinct from p_accepted_terms then raise exception 'VIDEO_TERMS_CHANGED';end if;
 select * into plan from public.billing_plans where plan_code='video_'||p_mode;
 base:=cfg.edit_price*p_edit+cfg.clone_price*p_clone;
 discount:=case when p_mode='recurring' and cfg.progressive then 5 when p_mode='one_time' and p_edit+p_clone>=8 then 8 when p_mode='one_time' and p_edit+p_clone>=4 then 5 else 0 end;amount:=round(base*(100-discount)/100,2);
 terms:=jsonb_build_object('billing_cycle',p_mode,'billing_interval','month','price_brl',amount,'included_credits',0,'video_service',true,
 'video_edit_quantity',p_edit,'video_clone_quantity',p_clone,'video_base_brl',base,'video_edit_price',cfg.edit_price,'video_clone_price',cfg.clone_price,
 'video_discount_percent',discount,'video_progressive',cfg.progressive,'video_paid_cycle',1,'video_terms',cfg.terms);
 insert into public.organization_subscriptions(organization_id,plan_id,plan_code,status,billing_provider,payer_email,subscription_kind,metadata)
 values(p_org,plan.id,plan.plan_code,'pending','asaas',(select email from auth.users where id=p_user),'product',jsonb_build_object('commercial_terms',terms,'video_request_id',p_request)) returning * into s;
 m:=jsonb_build_object('commercial_terms',terms,'purchase_kind','product','target_plan_code',plan.plan_code,'checkout_kind','initial','video_request_id',p_request,
 'external_reference','connectyhub_subscription:'||p_org||':'||s.id||':'||inv||':'||pay,'cycle_start_at',now(),'cycle_end_at',now()+interval '1 month',
 'checkout_url','/contratar/videos/pagamento/'||s.id,'checkout_total_brl',amount,'plan_amount_brl',amount);
 insert into public.billing_invoices(id,organization_id,subscription_id,status,subtotal_brl,total_brl,provider,metadata) values(inv,p_org,s.id,'open',amount,amount,'asaas',m);
 insert into public.billing_invoice_items(invoice_id,organization_id,item_type,description,quantity,unit_price_brl,total_brl,metadata)
 values(inv,p_org,'plan',p_edit||' edições + '||p_clone||' clones',1,amount,amount,jsonb_build_object('recurrence',p_mode));
 insert into public.billing_payments(id,organization_id,subscription_id,invoice_id,status,provider,amount_brl,payload) values(pay,p_org,s.id,inv,'pending','asaas',amount,m);
 return s.id;
end $$;

create or replace function public.create_publishing_service_checkout(p_user uuid,p_org uuid,p_request uuid,p_accepted_terms text) returns uuid
language plpgsql security definer set search_path=public as $$
declare cfg public.video_service_settings; plan public.billing_plans; s public.organization_subscriptions;
 inv uuid:=gen_random_uuid(); pay uuid:=gen_random_uuid(); terms jsonb; m jsonb; amount numeric; base numeric; discount integer;
begin
 perform 1 from public.organizations where id=p_org and owner_id=p_user and status not in ('blocked','suspended','archived','paused') for update;
 if not found then raise exception 'VIDEO_BUYER_MISMATCH';end if;
 if p_request is null then raise exception 'INVALID_REQUEST';end if;
 select * into s from public.organization_subscriptions where organization_id=p_org and metadata->>'publishing_request_id'=p_request::text;
 if found then
   if s.metadata#>>'{commercial_terms,publishing_terms}' is distinct from p_accepted_terms then raise exception 'VIDEO_TERMS_CHANGED';end if;
   return s.id;
 end if;
 select * into cfg from public.video_service_settings where id=true for share;
 if not cfg.publishing_enabled or length(trim(cfg.publishing_terms))<20 then raise exception 'VIDEO_OFFER_UNAVAILABLE';end if;
 if cfg.publishing_terms is distinct from p_accepted_terms then raise exception 'VIDEO_TERMS_CHANGED';end if;
 if public.has_social_publishing_service(p_org) then raise exception 'PUBLISHING_ALREADY_ACTIVE';end if;
 if exists(select 1 from public.organization_subscriptions where organization_id=p_org and plan_code='social_publishing' and status in ('pending','past_due','active')) then raise exception 'PUBLISHING_EXISTING_CHECKOUT';end if;
 select * into plan from public.billing_plans where plan_code='social_publishing';
 amount:=cfg.publishing_price;
 terms:=jsonb_build_object('billing_cycle','recurring','billing_interval','month','price_brl',amount,'included_credits',0,'social_publishing',true,'publishing_terms',cfg.publishing_terms);
 insert into public.organization_subscriptions(organization_id,plan_id,plan_code,status,billing_provider,payer_email,subscription_kind,metadata)
 values(p_org,plan.id,plan.plan_code,'pending','asaas',(select email from auth.users where id=p_user),'product',jsonb_build_object('commercial_terms',terms,'publishing_request_id',p_request)) returning * into s;
 m:=jsonb_build_object('commercial_terms',terms,'purchase_kind','product','target_plan_code',plan.plan_code,'checkout_kind','initial','publishing_request_id',p_request,
 'external_reference','connectyhub_subscription:'||p_org||':'||s.id||':'||inv||':'||pay,'cycle_start_at',now(),'cycle_end_at',now()+interval '1 month',
 'checkout_url','/dashboard/meus-produtos/checkout/'||s.id,'checkout_total_brl',amount,'plan_amount_brl',amount);
 insert into public.billing_invoices(id,organization_id,subscription_id,status,subtotal_brl,total_brl,provider,metadata) values(inv,p_org,s.id,'open',amount,amount,'asaas',m);
 insert into public.billing_invoice_items(invoice_id,organization_id,item_type,description,quantity,unit_price_brl,total_brl,metadata)
 values(inv,p_org,'plan','Publicação e agendamento nas redes sociais',1,amount,amount,jsonb_build_object('recurrence','recurring'));
 insert into public.billing_payments(id,organization_id,subscription_id,invoice_id,status,provider,amount_brl,payload) values(pay,p_org,s.id,inv,'pending','asaas',amount,m);
 return s.id;
end $$;


revoke all on function public.create_publishing_service_checkout(uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.create_publishing_service_checkout(uuid,uuid,uuid,text) to service_role;
-- A provider-issued charge must be reconciled before stopping the contract.
create or replace function public.cancel_video_renewals(p_user uuid,p_subscription uuid) returns void language plpgsql security definer set search_path=public as $$
declare s public.organization_subscriptions;
begin
 perform 1 from public.organizations where id=(select organization_id from public.organization_subscriptions where id=p_subscription) and owner_id=p_user for update;
 if not found then raise exception 'VIDEO_BUYER_MISMATCH';end if;
 select * into s from public.organization_subscriptions where id=p_subscription for update;
 if s.plan_code not in ('video_recurring','social_publishing') or s.subscription_kind<>'product' then raise exception 'VIDEO_CONTRACT_REQUIRED';end if;
 if s.status='canceled' then return;end if;
 if s.provider_subscription_id like 'sub_%' or exists(select 1 from public.billing_payments where subscription_id=s.id and status='in_process')
 or exists(select 1 from public.billing_payments where subscription_id=s.id and status in ('pending','rejected') and provider_payment_id is not null)
 or exists(select 1 from public.billing_card_attempts where subscription_id=s.id and state in ('processing','unknown','pending')) then raise exception 'VIDEO_PAYMENT_IN_PROGRESS';end if;
 -- Existing paid production and files remain intact; only future renewals stop.
 update public.organization_subscriptions set status='canceled',next_billing_at=null,metadata=metadata||jsonb_build_object('video_renewals_cancelled_at',now()),updated_at=now() where id=s.id;
 update public.billing_payments set status='canceled',updated_at=now() where subscription_id=s.id and status in ('pending','rejected') and provider_payment_id is null;
end $$;
create or replace function public.price_video_renewal() returns trigger language plpgsql security definer set search_path=public as $$
declare t jsonb; cycles integer; discount integer; amount numeric;
begin
 t:=new.payload->'commercial_terms';
 if coalesce((t->>'video_service')::boolean,false)=false or new.payload->>'checkout_kind'<>'renewal' then return new;end if;
 select coalesce((p.payload#>>'{commercial_terms,video_paid_cycle}')::integer,1) into cycles from public.video_service_purchases v join public.billing_payments p on p.id=v.payment_id where v.subscription_id=new.subscription_id and p.status='approved' and v.cycle_end >= coalesce((new.payload->>'cycle_start_at')::timestamptz,now()) order by v.cycle_end desc limit 1;
 cycles:=coalesce(cycles,0);
 discount:=case when coalesce((t->>'video_progressive')::boolean,false) then least((cycles+1)*5,15) else 0 end;
 amount:=round((t->>'video_base_brl')::numeric*(100-discount)/100,2);
 t:=t||jsonb_build_object('price_brl',amount,'video_discount_percent',discount,'video_paid_cycle',cycles+1);
 new.amount_brl:=amount;new.payload:=new.payload||jsonb_build_object('commercial_terms',t,'plan_amount_brl',amount,'checkout_total_brl',amount);
 update public.billing_invoices set subtotal_brl=amount,total_brl=amount,metadata=new.payload where id=new.invoice_id;
 update public.billing_invoice_items set unit_price_brl=amount,total_brl=amount,description=(t->>'video_edit_quantity')||' edições + '||(t->>'video_clone_quantity')||' clones — renovação' where invoice_id=new.invoice_id and item_type='plan';
 return new;
end $$;

commit;
