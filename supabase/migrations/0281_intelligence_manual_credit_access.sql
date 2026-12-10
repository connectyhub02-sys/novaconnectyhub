-- Manual consultation grants are general-purpose wallet credits.
-- Purchased packages retain their contracted service set. No balances change.
create or replace function public.intelligence_allowed_services(p_org uuid) returns text[]
language sql stable security definer set search_path=public as $$
 select array(select r.service_code from intelligence_service_rates r where exists(
  select 1 from intelligence_ledger l left join billing_payments p on p.id::text=l.metadata->>'payment_id' and p.organization_id=l.wallet_organization_id
  where l.wallet_organization_id=p_org and l.amount_credits>0 and (
   (l.entry_type='grant' and l.metadata->>'source'='admin_manual_grant' ) or
   (l.entry_type='purchase' and p.status='approved' and
    ((not (p.payload->'commercial_terms' ? 'intelligence_service_codes') and r.legacy_grant_eligible)
      or p.payload#>'{commercial_terms,intelligence_service_codes}' ? r.service_code))
  )
  ));
$$;
