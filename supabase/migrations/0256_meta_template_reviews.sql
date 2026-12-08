create table public.meta_whatsapp_template_reviews (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
 waba_id text not null, phone_number_id text not null, template_id text not null check(template_id ~ '^[0-9]{5,30}$'),
 name text not null, language text not null, status text not null default 'PENDING' check(status in ('PENDING','APPROVED','REJECTED','STOPPED')),
 reason text, notice_state text not null default 'waiting' check(notice_state in ('waiting','queued','skipped')),
 next_check_at timestamptz default now(), attempts integer not null default 0,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(organization_id,waba_id,template_id)
);
create index meta_template_reviews_due on public.meta_whatsapp_template_reviews(next_check_at) where next_check_at is not null;
alter table public.meta_whatsapp_template_reviews enable row level security;
revoke all on public.meta_whatsapp_template_reviews from public,anon,authenticated;
grant all on public.meta_whatsapp_template_reviews to service_role;

-- Queue exactly once using the existing account-notice delivery/opt-out machinery.
create function public.queue_meta_template_review_notice(p_review uuid,p_phone text,p_message text) returns boolean
language plpgsql security definer set search_path=public as $$
declare r meta_whatsapp_template_reviews;
begin
 select * into r from meta_whatsapp_template_reviews where id=p_review for update;
 if not found or r.notice_state<>'waiting' or r.status not in ('APPROVED','REJECTED') then return false; end if;
 if p_phone !~ '^[1-9][0-9]{9,14}$' or p_phone is null or p_message is null or length(p_message) not between 1 and 3000 then raise exception 'INVALID_NOTICE'; end if;
 insert into billing_notification_events(organization_id,event_type,dedupe_key,channel,status,recipient_phone,message_preview,next_attempt_at,metadata)
 values(r.organization_id,'meta_template_'||lower(r.status),'meta_template_review:'||r.id,'whatsapp','pending',p_phone,left(p_message,480),now(),
 jsonb_build_object('source','meta_template_review','template_review_id',r.id,'template_id',r.template_id,'message_body',p_message))
 on conflict(dedupe_key) where dedupe_key is not null do nothing;
 update meta_whatsapp_template_reviews set notice_state='queued',next_check_at=null,updated_at=now() where id=r.id;
 return true;
end $$;
revoke all on function public.queue_meta_template_review_notice(uuid,text,text) from public,anon,authenticated;
grant execute on function public.queue_meta_template_review_notice(uuid,text,text) to service_role;
