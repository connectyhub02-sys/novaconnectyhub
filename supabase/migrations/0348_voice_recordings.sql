-- Gravação das ligações: opção por linha, desligada por padrão. O áudio fica criptografado no armazenamento e sai do ar em 90 dias.
begin;
alter table public.voice_line_controls add column record boolean not null default false;
-- id é o mesmo de voice_sdr_events. Os vínculos viram nulos, sem apagar a linha: ela guarda o endereço do arquivo,
-- e a rotina precisa dele para apagar o áudio quando o contato, a linha ou a empresa deixam de existir.
create table public.voice_call_recordings(
 id uuid primary key,
 organization_id uuid references public.organizations(id) on delete set null,
 line_id uuid references public.voice_line_controls(line_id) on delete set null,
 lead_id uuid references public.leads(id) on delete set null,
 provider_conversation_id text not null unique,
 status text not null default 'pending' check(status in ('pending','refused','ready','discarded','failed','expired')),
 object_key text, transcript jsonb, summary text,
 tries integer not null default 0,
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '90 days'
);
create index voice_call_recordings_work on public.voice_call_recordings(created_at) where status in ('pending','refused');
create index voice_call_recordings_expiry on public.voice_call_recordings(expires_at) where status='ready';
create index voice_call_recordings_lead on public.voice_call_recordings(organization_id,lead_id,created_at desc);
alter table public.voice_call_recordings enable row level security;
revoke all on public.voice_call_recordings from public,anon,authenticated;
grant select,insert,update,delete on public.voice_call_recordings to service_role;
notify pgrst,'reload schema';
commit;
