-- Campaigns created by the panel can also open Messenger, Instagram Direct or a phone call.
-- Only widens the accepted values; no row is changed.
alter table public.meta_ad_campaign_records drop constraint if exists meta_ad_campaign_records_destination_check;
alter table public.meta_ad_campaign_records add constraint meta_ad_campaign_records_destination_check
  check (destination is null or destination in ('WEBSITE', 'WHATSAPP', 'LEAD_FORM', 'MESSENGER', 'INSTAGRAM_DIRECT', 'PHONE_CALL'));
