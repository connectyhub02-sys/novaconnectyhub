-- Ligações de voz das empresas clientes: cada ligação terminada é cobrada uma única vez, pelo tempo falado.
begin;
alter table public.voice_sdr_events
 add column metered_at timestamptz,
 add column charged_credits numeric(18,6),
 add column usage_event_id uuid references public.usage_events(id) on delete set null;
-- O que aconteceu antes da cobrança existir nunca é cobrado.
update public.voice_sdr_events set metered_at=now(),charged_credits=0;
create index voice_sdr_events_unmetered on public.voice_sdr_events(created_at) where metered_at is null;
notify pgrst,'reload schema';
commit;
