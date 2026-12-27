begin;
-- A WhatsApp channel stays on a profile, like a network, so it is a destination of its own and not one more group.
alter table public.social_deliveries drop constraint if exists social_deliveries_target_check;
alter table public.social_deliveries add constraint social_deliveries_target_check check (target in ('facebook','instagram','facebook_story','instagram_story','youtube','tiktok','whatsapp_status','whatsapp_groups','whatsapp_channel','threads','x','linkedin'));
commit;
