-- Linha ocupada: quem ligou (ou pediu ligação) fica aguardando, e é chamado por mensagem quando a linha libera.
begin;
alter table public.voice_call_requests add column is_return boolean not null default false;
alter table public.voice_call_requests drop constraint voice_call_requests_status_check;
alter table public.voice_call_requests add constraint voice_call_requests_status_check
 check (status in ('waiting','asking','asked','confirmed','claimed','declined','failed'));
drop index public.voice_call_requests_open;
create unique index voice_call_requests_open on public.voice_call_requests(conversation_id) where status in ('waiting','asking','asked','confirmed');
notify pgrst,'reload schema';
commit;
