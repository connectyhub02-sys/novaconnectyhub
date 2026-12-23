begin;
-- Sem contato autorizado = linha em produção: qualquer contato, sem contagem, validade nem teto diário. Vale o tempo de cada ligação.
alter table public.voice_line_controls alter column authorized_phone drop not null;
notify pgrst,'reload schema';
commit;
