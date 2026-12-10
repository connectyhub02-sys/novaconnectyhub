-- Operational evidence only. No credentials, customer data, activation or sales changes.
alter table public.intelligence_supplier_policies add column if not exists connection_check jsonb;
comment on column public.intelligence_supplier_policies.connection_check is
 'Last admin supplier homologation check: status, sanitized reason, checkedAt. Does not authorize spending.';
