-- Ligação com recado: a sede manda a clone Eliane ligar para um número e diz sobre o que falar.
begin;
alter table public.voice_call_requests add column guidance text check(char_length(guidance) between 10 and 1500);
alter table public.voice_call_requests add column ordered_by uuid references public.profiles(id) on delete set null;
alter table public.voice_call_requests add column event_id uuid;
alter table public.voice_sdr_events drop constraint voice_sdr_events_kind_check;
alter table public.voice_sdr_events add constraint voice_sdr_events_kind_check check(kind in ('incoming','commercial','callback','requested','guided'));
notify pgrst,'reload schema';
commit;
