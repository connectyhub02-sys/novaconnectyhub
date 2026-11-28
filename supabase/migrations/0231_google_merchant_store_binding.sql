-- One managed Merchant account must never serve two ConnectyHub organizations.
-- Consent and remote alias verification are enforced again in the server handlers.
create unique index google_merchant_managed_account_unique
  on public.google_service_connections(account_path)
  where service = 'merchant' and config->>'merchantMode' = 'platform' and account_path is not null;
