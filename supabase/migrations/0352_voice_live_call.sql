-- Ligação em curso, só enquanto ela existe: o motor apaga ao desligar. A conversa só entra quando a gravação está ligada.
begin;
alter table public.voice_line_controls add column live_call jsonb;
notify pgrst,'reload schema';
commit;
