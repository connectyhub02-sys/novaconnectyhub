-- Existing companies keep the current booking form. A new agenda starts with WhatsApp.
-- No reservation, resource or WhatsApp configuration is rewritten.
alter table public.customer_agenda_settings
  add column if not exists store_booking_channel text not null default 'direct'
    check (store_booking_channel in ('direct','whatsapp')),
  add column if not exists store_table_button boolean not null default false;
alter table public.customer_agenda_settings alter column store_booking_channel set default 'whatsapp';
