-- Consumption discounts require a paid recurring period. One-time packs can
-- instead offer more credits for their price, without an expiring subscription.
alter table public.billing_plans add constraint intelligence_recurring_discount_check check (
 offer_kind<>'product' or plan_code not like 'intelligence_%' or billing_cycle<>'one_time'
 or coalesce((metadata->>'intelligence_discount_percent')::numeric,0)=0
);
-- Keep the smallest tariff positive after a maximum 90% package discount.
alter table public.intelligence_service_rates add constraint intelligence_minimum_discounted_rate check(credits>=0.00001);
