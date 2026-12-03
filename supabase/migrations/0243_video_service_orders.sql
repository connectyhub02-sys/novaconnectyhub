-- Video production is a purchased service, never a grant of SaaS operating rights.
create table public.video_service_settings (
 id boolean primary key default true check(id), enabled boolean not null default false,
 edit_price numeric(12,2) not null default 250 check(edit_price>0),
 clone_price numeric(12,2) not null default 600 check(clone_price>0),
 progressive boolean not null default true, terms text not null default '',
 updated_at timestamptz not null default now()
);
insert into public.video_service_settings(id) values(true);
create table public.video_service_purchases (
 id uuid primary key default gen_random_uuid(), buyer_id uuid not null references auth.users(id),
 organization_id uuid not null references public.organizations(id),
 payment_id uuid not null unique references public.billing_payments(id),
 subscription_id uuid not null references public.organization_subscriptions(id),
 edit_quantity integer not null check(edit_quantity between 0 and 100),
 clone_quantity integer not null check(clone_quantity between 0 and 100),
 cycle_start timestamptz not null, cycle_end timestamptz,
 created_at timestamptz not null default now(), check(edit_quantity+clone_quantity>0)
);
create table public.video_service_jobs (
 id uuid primary key default gen_random_uuid(), purchase_id uuid not null references public.video_service_purchases(id),
 buyer_id uuid not null references auth.users(id), organization_id uuid not null references public.organizations(id),
 kind text not null check(kind in ('edit','clone')),
 state text not null default 'draft' check(state in ('draft','submitted','in_production','review','changes_requested','delivered')),
 title text not null default '', subject text not null default '', instructions text not null default '',
 team_note text not null default '', submitted_at timestamptz, created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(), check(length(title)<=160 and length(subject)<=16000 and length(instructions)<=16000)
);
create table public.video_service_assets (
 id uuid primary key default gen_random_uuid(), job_id uuid not null references public.video_service_jobs(id),
 uploaded_by uuid not null references auth.users(id), role text not null check(role in ('source','reference','preview','final')),
 name text not null, path text not null unique, size_bytes bigint not null check(size_bytes between 1 and 2147483648),
 content_type text not null, state text not null default 'pending' check(state in ('pending','ready','removed')),
 created_at timestamptz not null default now()
);
create table public.video_service_events (
 id uuid primary key default gen_random_uuid(), job_id uuid not null references public.video_service_jobs(id),
 actor_id uuid not null references auth.users(id), event text not null, note text not null default '', created_at timestamptz not null default now()
);
create index video_jobs_buyer on public.video_service_jobs(buyer_id,created_at desc);
create index video_jobs_purchase on public.video_service_jobs(purchase_id,kind,state);
create index video_assets_job on public.video_service_assets(job_id);
create index video_purchases_buyer on public.video_service_purchases(buyer_id,created_at desc);
alter table public.video_service_settings enable row level security;
alter table public.video_service_purchases enable row level security;
alter table public.video_service_jobs enable row level security;
alter table public.video_service_assets enable row level security;
alter table public.video_service_events enable row level security;
revoke all on public.video_service_settings,public.video_service_purchases,public.video_service_jobs,public.video_service_assets,public.video_service_events from anon,authenticated;
grant all on public.video_service_settings,public.video_service_purchases,public.video_service_jobs,public.video_service_assets,public.video_service_events to service_role;
insert into storage.buckets(id,name,public,file_size_limit) values('video-service','video-service',false,2147483648) on conflict(id) do nothing;

insert into public.billing_plans(plan_code,name,status,monthly_price_brl,included_credits,offer_kind,billing_cycle,billing_interval)
values('services','Serviços ConnectyHub','draft',0,0,'product','one_time','month'),
 ('video_one_time','Produção de vídeos — compra única','draft',250,0,'product','one_time','month'),
 ('video_recurring','Produção de vídeos — mensal','draft',250,0,'product','recurring','month') on conflict(plan_code) do nothing;
insert into public.platform_products(product_code,slug,name,agent_tag,status,owner_type,sales_channel_type,billing_cycle,billing_interval,price,fulfillment,metadata)
values('VIDEO_EDIT','edicao-video','Edição de vídeo','video_edit','draft','connectyhub','direct','one_time','month','250','{"mode":"service"}','{"product_kind":"video_service","video_kind":"edit"}'),
 ('VIDEO_CLONE','clone-video','Clone e cenas com IA','video_clone','draft','connectyhub','direct','one_time','month','600','{"mode":"service"}','{"product_kind":"video_service","video_kind":"clone"}') on conflict(product_code) do nothing;

create function public.ensure_video_service_workspace(p_user uuid) returns jsonb language plpgsql security definer set search_path=public as $$
declare o public.organizations; p public.profiles;
begin
 select * into p from public.profiles where id=p_user for update;
 if p.id is null or p.signup_completed_at is null or p.phone_verified_at is null or p.cpf_hash is null then raise exception 'ACCOUNT_COMPLETION_REQUIRED';end if;
 select * into o from public.organizations where owner_id=p_user order by created_at,id limit 1;
 if o.id is not null then return to_jsonb(o);end if;
 insert into public.organizations(name,slug,owner_id,plan_code,status,metadata)
 values('Meus serviços','servicos-'||gen_random_uuid(),p_user,'services','active','{"service_only":true}') returning * into o;
 insert into public.organization_members(organization_id,user_id,role) values(o.id,p_user,'owner');
 return to_jsonb(o);
end $$;

create function public.create_video_service_checkout(p_user uuid,p_org uuid,p_edit integer,p_clone integer,p_mode text,p_request uuid,p_accepted_terms text default null) returns uuid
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
 discount:=case when p_mode='recurring' and cfg.progressive then 5 else 0 end;amount:=round(base*(100-discount)/100,2);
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

-- Entitlements are created only AFTER the existing atomic payment fulfillment.
create function public.fulfill_video_service() returns trigger language plpgsql security definer set search_path=public as $$
declare p public.billing_payments; t jsonb;
begin
 select * into p from public.billing_payments where id=new.payment_id;
 t:=p.payload->'commercial_terms';
 if p.status<>'approved' or coalesce((t->>'video_service')::boolean,false)=false then return new;end if;
 insert into public.video_service_purchases(buyer_id,organization_id,payment_id,subscription_id,edit_quantity,clone_quantity,cycle_start,cycle_end)
 select o.owner_id,p.organization_id,p.id,p.subscription_id,(t->>'video_edit_quantity')::int,(t->>'video_clone_quantity')::int,new.cycle_start,
 case when t->>'billing_cycle'='recurring' then new.cycle_end else null end from public.organizations o where o.id=p.organization_id
 on conflict(payment_id) do nothing;
 return new;
end $$;
create trigger fulfill_video_service after insert on public.billing_payment_fulfillments for each row execute function public.fulfill_video_service();

-- Lock the purchased balance, not just the draft: concurrent tabs cannot overspend it.
create function public.submit_video_job(p_user uuid,p_job uuid) returns jsonb language plpgsql security definer set search_path=public as $$
declare j public.video_service_jobs; p public.video_service_purchases; used integer; available integer;
begin
 select * into j from public.video_service_jobs where id=p_job and buyer_id=p_user;
 if not found then raise exception 'VIDEO_JOB_NOT_FOUND';end if;
 select * into p from public.video_service_purchases where id=j.purchase_id for update;
 select * into j from public.video_service_jobs where id=p_job for update;
 if j.state<>'draft' then return to_jsonb(j);end if;
 if not exists(select 1 from public.billing_payments where id=p.payment_id and status='approved') then raise exception 'VIDEO_PAYMENT_REQUIRED';end if;
 if length(trim(j.title))<3 or length(trim(j.subject))<10 then raise exception 'VIDEO_BRIEF_REQUIRED';end if;
 if not exists(select 1 from public.video_service_assets where job_id=j.id and state='ready' and role in ('source','reference')) then raise exception 'VIDEO_MATERIAL_REQUIRED';end if;
 select count(*) into used from public.video_service_jobs where purchase_id=p.id and kind=j.kind and state<>'draft';
 available:=case j.kind when 'edit' then p.edit_quantity else p.clone_quantity end;
 if used>=available then raise exception 'VIDEO_BALANCE_EXHAUSTED';end if;
 update public.video_service_jobs set state='submitted',submitted_at=now(),updated_at=now() where id=j.id returning * into j;
 insert into public.video_service_events(job_id,actor_id,event) values(j.id,p_user,'submitted');
 return to_jsonb(j);
end $$;
revoke all on function public.ensure_video_service_workspace(uuid),public.create_video_service_checkout(uuid,uuid,integer,integer,text,uuid,text),public.fulfill_video_service(),public.submit_video_job(uuid,uuid) from public,anon,authenticated;
grant execute on function public.ensure_video_service_workspace(uuid),public.create_video_service_checkout(uuid,uuid,integer,integer,text,uuid,text),public.submit_video_job(uuid,uuid) to service_role;

create function public.create_video_job(p_user uuid,p_purchase uuid,p_kind text) returns uuid language plpgsql security definer set search_path=public as $$
declare p public.video_service_purchases; used integer; drafts integer; result uuid;
begin
 select * into p from public.video_service_purchases where id=p_purchase and buyer_id=p_user for update;
 if not found or p_kind not in ('edit','clone') then raise exception 'VIDEO_PURCHASE_REQUIRED';end if;
 if not exists(select 1 from public.billing_payments where id=p.payment_id and status='approved') then raise exception 'VIDEO_PAYMENT_REQUIRED';end if;
 select id into result from public.video_service_jobs where purchase_id=p.id and kind=p_kind and state='draft' order by created_at limit 1;
 if result is not null then return result;end if;
 select count(*) filter(where state<>'draft'),count(*) filter(where state='draft') into used,drafts from public.video_service_jobs where purchase_id=p.id and kind=p_kind;
 if used>=(case p_kind when 'edit' then p.edit_quantity else p.clone_quantity end) or drafts>=20 then raise exception 'VIDEO_BALANCE_EXHAUSTED';end if;
 insert into public.video_service_jobs(purchase_id,buyer_id,organization_id,kind) values(p.id,p_user,p.organization_id,p_kind) returning id into result;return result;
end $$;
create function public.transition_video_job(p_user uuid,p_job uuid,p_state text,p_note text) returns void language plpgsql security definer set search_path=public as $$
declare j public.video_service_jobs; adm boolean;
begin
 select coalesce(is_platform_admin,false) into adm from public.profiles where id=p_user;
 select * into j from public.video_service_jobs where id=p_job for update;
 if j.id is null or (not coalesce(adm,false) and j.buyer_id<>p_user) then raise exception 'VIDEO_JOB_NOT_FOUND';end if;
 if coalesce(adm,false) then
  if j.state='draft' or p_state not in ('in_production','review','delivered') then raise exception 'VIDEO_TRANSITION_INVALID';end if;
 else
  if j.state<>'review' or p_state not in ('changes_requested','delivered') then raise exception 'VIDEO_TRANSITION_INVALID';end if;
 end if;
 if p_state in ('review','delivered') and not exists(select 1 from public.video_service_assets where job_id=j.id and state='ready' and role=case when p_state='delivered' then 'final' else 'preview' end) then raise exception 'VIDEO_DELIVERY_REQUIRED';end if;
 update public.video_service_jobs set state=p_state,updated_at=now(),team_note=case when adm then left(p_note,8000) else team_note end where id=j.id;
 insert into public.video_service_events(job_id,actor_id,event,note) values(j.id,p_user,p_state,left(p_note,8000));
end $$;
create function public.reserve_video_asset(p_user uuid,p_job uuid,p_id uuid,p_path text,p_name text,p_role text,p_size bigint,p_type text) returns void language plpgsql security definer set search_path=public as $$
declare j public.video_service_jobs; adm boolean; total bigint; files integer;
begin
 select coalesce(is_platform_admin,false) into adm from public.profiles where id=p_user;
 select * into j from public.video_service_jobs where id=p_job for update;
 if j.id is null or (not coalesce(adm,false) and (j.buyer_id<>p_user or j.state<>'draft' or p_role not in ('source','reference'))) then raise exception 'VIDEO_UPLOAD_FORBIDDEN';end if;
 if p_path not like j.buyer_id||'/'||j.id||'/'||p_id||'/%' or p_path like '%..%' then raise exception 'VIDEO_UPLOAD_PATH';end if;
 if not exists(select 1 from public.video_service_purchases v join public.billing_payments b on b.id=v.payment_id where v.id=j.purchase_id and b.status='approved') then raise exception 'VIDEO_PAYMENT_REQUIRED';end if;
 select coalesce(sum(size_bytes),0),count(*) into total,files from public.video_service_assets where job_id=j.id and state<>'removed';
 if total+p_size>21474836480 or files>=100 then raise exception 'VIDEO_STORAGE_LIMIT';end if;
 insert into public.video_service_assets(id,job_id,uploaded_by,role,name,path,size_bytes,content_type) values(p_id,j.id,p_user,p_role,p_name,p_path,p_size,p_type);
end $$;
revoke all on function public.create_video_job(uuid,uuid,text),public.transition_video_job(uuid,uuid,text,text),public.reserve_video_asset(uuid,uuid,uuid,text,text,text,bigint,text) from public,anon,authenticated;
grant execute on function public.create_video_job(uuid,uuid,text),public.transition_video_job(uuid,uuid,text,text),public.reserve_video_asset(uuid,uuid,uuid,text,text,text,bigint,text) to service_role;

-- Compute renewals from paid cycles of this video contract; never the SaaS plan.
create function public.price_video_renewal() returns trigger language plpgsql security definer set search_path=public as $$
declare t jsonb; cycles integer; discount integer; amount numeric;
begin
 t:=new.payload->'commercial_terms';
 if coalesce((t->>'video_service')::boolean,false)=false or new.payload->>'checkout_kind'<>'renewal' then return new;end if;
 select count(*) into cycles from public.video_service_purchases v join public.billing_payments p on p.id=v.payment_id where v.subscription_id=new.subscription_id and p.status='approved';
 discount:=case when coalesce((t->>'video_progressive')::boolean,false) then least((cycles+1)*5,15) else 0 end;
 amount:=round((t->>'video_base_brl')::numeric*(100-discount)/100,2);
 t:=t||jsonb_build_object('price_brl',amount,'video_discount_percent',discount,'video_paid_cycle',cycles+1);
 new.amount_brl:=amount;new.payload:=new.payload||jsonb_build_object('commercial_terms',t,'plan_amount_brl',amount,'checkout_total_brl',amount);
 update public.billing_invoices set subtotal_brl=amount,total_brl=amount,metadata=new.payload where id=new.invoice_id;
 update public.billing_invoice_items set unit_price_brl=amount,total_brl=amount,description=(t->>'video_edit_quantity')||' edições + '||(t->>'video_clone_quantity')||' clones — renovação' where invoice_id=new.invoice_id and item_type='plan';
 return new;
end $$;
create trigger price_video_renewal before insert on public.billing_payments for each row execute function public.price_video_renewal();
revoke all on function public.price_video_renewal() from public,anon,authenticated;

create view public.video_service_purchase_balances as
 select p.*,count(j.id) filter(where j.kind='edit' and j.state<>'draft')::integer used_edit,
 count(j.id) filter(where j.kind='clone' and j.state<>'draft')::integer used_clone
 from public.video_service_purchases p left join public.video_service_jobs j on j.purchase_id=p.id group by p.id;
revoke all on public.video_service_purchase_balances from anon,authenticated;
grant select on public.video_service_purchase_balances to service_role;

create function public.cancel_video_renewals(p_user uuid,p_subscription uuid) returns void language plpgsql security definer set search_path=public as $$
declare s public.organization_subscriptions;
begin
 perform 1 from public.organizations where id=(select organization_id from public.organization_subscriptions where id=p_subscription) and owner_id=p_user for update;
 if not found then raise exception 'VIDEO_BUYER_MISMATCH';end if;
 select * into s from public.organization_subscriptions where id=p_subscription for update;
 if s.plan_code<>'video_recurring' or s.subscription_kind<>'product' then raise exception 'VIDEO_CONTRACT_REQUIRED';end if;
 if s.status='canceled' then return;end if;
 if s.provider_subscription_id like 'sub_%' or exists(select 1 from public.billing_payments where subscription_id=s.id and status='in_process')
 or exists(select 1 from public.billing_card_attempts where subscription_id=s.id and state in ('processing','unknown','pending')) then raise exception 'VIDEO_PAYMENT_IN_PROGRESS';end if;
 -- Existing paid production and files remain intact; only future renewals stop.
 update public.organization_subscriptions set status='canceled',next_billing_at=null,metadata=metadata||jsonb_build_object('video_renewals_cancelled_at',now()),updated_at=now() where id=s.id;
 update public.billing_payments set status='canceled',updated_at=now() where subscription_id=s.id and status in ('pending','rejected') and provider_payment_id is null;
end $$;
revoke all on function public.cancel_video_renewals(uuid,uuid) from public,anon,authenticated;
grant execute on function public.cancel_video_renewals(uuid,uuid) to service_role;

notify pgrst, 'reload schema';
