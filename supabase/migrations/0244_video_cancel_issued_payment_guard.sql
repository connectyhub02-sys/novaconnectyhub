-- A provider-issued charge must be reconciled before stopping the contract.
create or replace function public.cancel_video_renewals(p_user uuid,p_subscription uuid) returns void language plpgsql security definer set search_path=public as $$
declare s public.organization_subscriptions;
begin
 perform 1 from public.organizations where id=(select organization_id from public.organization_subscriptions where id=p_subscription) and owner_id=p_user for update;
 if not found then raise exception 'VIDEO_BUYER_MISMATCH';end if;
 select * into s from public.organization_subscriptions where id=p_subscription for update;
 if s.plan_code<>'video_recurring' or s.subscription_kind<>'product' then raise exception 'VIDEO_CONTRACT_REQUIRED';end if;
 if s.status='canceled' then return;end if;
 if s.provider_subscription_id like 'sub_%' or exists(select 1 from public.billing_payments where subscription_id=s.id and status='in_process')
 or exists(select 1 from public.billing_payments where subscription_id=s.id and status in ('pending','rejected') and provider_payment_id is not null)
 or exists(select 1 from public.billing_card_attempts where subscription_id=s.id and state in ('processing','unknown','pending')) then raise exception 'VIDEO_PAYMENT_IN_PROGRESS';end if;
 -- Existing paid production and files remain intact; only future renewals stop.
 update public.organization_subscriptions set status='canceled',next_billing_at=null,metadata=metadata||jsonb_build_object('video_renewals_cancelled_at',now()),updated_at=now() where id=s.id;
 update public.billing_payments set status='canceled',updated_at=now() where subscription_id=s.id and status in ('pending','rejected') and provider_payment_id is null;
end $$;
