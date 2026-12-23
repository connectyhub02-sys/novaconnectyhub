-- "Me liga" pelo WhatsApp: pergunta, confirmação e uma única tentativa. Também libera os limites de tempo que a tela já oferecia.
begin;
create table public.voice_call_requests(
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations on delete cascade,
 line_id uuid not null references public.voice_line_controls on delete cascade,
 lead_id uuid not null references public.leads on delete cascade,
 conversation_id uuid not null references public.conversations on delete cascade,
 phone text not null check(phone ~ '^55[0-9]{10,11}$'),
 status text not null default 'asking' check(status in ('asking','asked','confirmed','claimed','declined','failed')),
 asked_at timestamptz, confirmed_at timestamptz,
 created_at timestamptz not null default now()
);
-- Um pedido aberto por conversa. Mensagens repetidas não geram duas perguntas nem duas ligações.
create unique index voice_call_requests_open on public.voice_call_requests(conversation_id) where status in ('asking','asked','confirmed');
create index voice_call_requests_line on public.voice_call_requests(line_id,status,confirmed_at desc);
alter table public.voice_call_requests enable row level security;
revoke all on public.voice_call_requests from public,anon,authenticated;
grant select,insert,update,delete on public.voice_call_requests to service_role;

alter table public.voice_line_controls drop constraint voice_line_controls_max_seconds_check;
alter table public.voice_line_controls add constraint voice_line_controls_max_seconds_check check(max_seconds between 10 and 600);
alter table public.voice_sdr_events drop constraint voice_sdr_events_kind_check;
alter table public.voice_sdr_events add constraint voice_sdr_events_kind_check check(kind in ('incoming','commercial','callback','requested'));
alter table public.voice_sdr_events drop constraint voice_sdr_events_reserved_check;
alter table public.voice_sdr_events add constraint voice_sdr_events_reserved_check check(reserved between 0 and 600);
alter table public.voice_sdr_events drop constraint voice_sdr_events_seconds_check;
alter table public.voice_sdr_events add constraint voice_sdr_events_seconds_check check(seconds between 0 and 601);
notify pgrst,'reload schema';
commit;
