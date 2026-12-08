-- Keep the notification intent atomic with the credit, using the existing sender/outbox.
alter table public.account_billing_notice_outbox drop constraint account_billing_notice_outbox_event_type_check;
alter table public.account_billing_notice_outbox add constraint account_billing_notice_outbox_event_type_check
  check(event_type in ('credit_topup_enabled','credit_topup_disabled','credit_topup_action_required','payment_canceled','payment_refunded','consultation_credits_granted','payment_approved'));

create or replace function public.queue_intelligence_credit_notice() returns trigger
language plpgsql security definer set search_path=public as $$
declare payment uuid; kind text; notice_key text;
begin
  if new.amount_credits<=0 then return new; end if;
  if new.entry_type='grant' and new.metadata->>'source'='admin_manual_grant' then
    kind:='consultation_credits_granted';
    notice_key:='intelligence:grant:'||new.id;
  elsif new.entry_type='purchase' and new.metadata->>'payment_id' is not null then
    select id into payment from billing_payments where id=(new.metadata->>'payment_id')::uuid
      and organization_id=new.wallet_organization_id and status='approved'
      and payload#>>'{commercial_terms,intelligence_service}'='true';
    if payment is null then return new; end if;
    kind:='payment_approved';
    -- Same key as checkout/webhook/reconciliation: never a second payment notice.
    notice_key:='billing:payment:'||payment||':payment_approved';
  else return new;
  end if;
  if exists(select 1 from billing_notification_events where dedupe_key=notice_key) then return new; end if;
  insert into account_billing_notice_outbox(organization_id,payment_id,event_type,dedupe_key,metadata)
    values(new.wallet_organization_id,payment,kind,notice_key,jsonb_build_object('consultation_ledger_id',new.id))
    on conflict(dedupe_key) do nothing;
  return new;
end $$;
revoke all on function public.queue_intelligence_credit_notice() from public,anon,authenticated;
create trigger queue_intelligence_credit_notice after insert on public.intelligence_ledger
for each row when (new.entry_type in ('grant','purchase')) execute function public.queue_intelligence_credit_notice();
