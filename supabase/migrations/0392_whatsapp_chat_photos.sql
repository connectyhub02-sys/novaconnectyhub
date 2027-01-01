begin;
-- Photos of groups and channels, kept in our own storage because WhatsApp's links expire in days.
alter table public.whatsapp_channel_targets
 add column if not exists photo_url text,
 add column if not exists photo_key text,
 add column if not exists photo_checked_at timestamptz;
commit;
