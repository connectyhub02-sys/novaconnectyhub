-- Manual consultation grants are atomic, audited and independent from AI billing.
create or replace function public.admin_grant_intelligence_credits(p_org uuid,p_actor uuid,p_amount numeric,p_request uuid,p_reason text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare previous intelligence_ledger; ledger_id uuid; result jsonb; ref text;
begin
 if not exists(select 1 from profiles where id=p_actor and is_platform_admin=true) then raise exception 'INTELLIGENCE_ADMIN_REQUIRED';end if;
 if p_request is null or p_amount is null or p_amount::text in ('NaN','Infinity','-Infinity') or p_amount<=0 or p_amount>1000000000 or p_amount<>round(p_amount,6) or p_reason is null or length(trim(p_reason))<3 or length(trim(p_reason))>1000 then raise exception 'INTELLIGENCE_INVALID_GRANT';end if;
 if not exists(select 1 from organizations where id=p_org and status is distinct from 'archived') then raise exception 'INTELLIGENCE_ORGANIZATION_REQUIRED';end if;
 ref:='admin-consultation:'||p_request::text;
 perform pg_advisory_xact_lock(hashtextextended(ref,0));
 select * into previous from intelligence_ledger where external_reference=ref;
 if found then
  if previous.wallet_organization_id<>p_org or previous.amount_credits<>p_amount or previous.metadata->>'actorId'<>p_actor::text or previous.metadata->>'reason'<>trim(p_reason) then raise exception 'INTELLIGENCE_IDEMPOTENCY_CONFLICT';end if;
  return jsonb_build_object('ledgerId',previous.id,'amountCredits',previous.amount_credits,'balanceAfterCredits',previous.balance_after_credits,'replayed',true);
 end if;
 ledger_id:=grant_intelligence_credits(p_org,p_amount,'grant',ref,jsonb_build_object('actorId',p_actor,'reason',trim(p_reason),'source','admin_manual_grant'));
 -- Existing suspension, paid tier and discounts remain unchanged.
 insert into intelligence_entitlements(organization_id,status,metadata) values(p_org,'active',jsonb_build_object('source','admin_manual_grant')) on conflict(organization_id) do nothing;
 select jsonb_build_object('ledgerId',id,'amountCredits',amount_credits,'balanceAfterCredits',balance_after_credits,'replayed',false) into result from intelligence_ledger where id=ledger_id;
 insert into maintenance_audit_logs(actor_id,event_type,target_table,target_id,metadata) values(p_actor,'intelligence.credits_granted','intelligence_wallets',p_org,result||jsonb_build_object('organizationId',p_org,'reason',trim(p_reason),'requestId',p_request));
 return result;
end $$;
revoke all on function public.admin_grant_intelligence_credits(uuid,uuid,numeric,uuid,text) from public,anon,authenticated;
grant execute on function public.admin_grant_intelligence_credits(uuid,uuid,numeric,uuid,text) to service_role;
