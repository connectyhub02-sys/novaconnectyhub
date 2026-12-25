-- Compromissos do Max no painel. O relógio continua no computador; aqui ficam a cópia visível e os pedidos feitos pela tela.
begin;
create table public.max_agenda_items(
 device uuid not null,
 id text not null check(char_length(id) between 2 and 60),
 at timestamptz not null,
 kind text not null check(kind in('call','video','expect','remind','routine')),
 contact text not null default '' check(char_length(contact)<=160),
 goal text not null default '' check(char_length(goal)<=500),
 repeat text not null default 'none' check(char_length(repeat)<=40),
 status text not null check(char_length(status)<=20),
 result text check(char_length(result)<=600),
 updated_at timestamptz not null default now(),
 primary key(device,id)
);
create index max_agenda_items_at on public.max_agenda_items(at desc);
create table public.max_agenda_orders(
 id uuid primary key default gen_random_uuid(),
 device uuid not null,
 action text not null check(action in('add','reschedule','cancel','run','pause','resume')),
 item_id text check(char_length(item_id)<=60),
 payload jsonb not null default '{}' check(jsonb_typeof(payload)='object'),
 state text not null default 'waiting' check(state in('waiting','done','refused')),
 error text check(char_length(error)<=400),
 created_by uuid references public.profiles(id) on delete set null,
 created_at timestamptz not null default now(),
 finished_at timestamptz
);
create index max_agenda_orders_waiting on public.max_agenda_orders(device,created_at) where state='waiting';
alter table public.max_agenda_items enable row level security;
alter table public.max_agenda_orders enable row level security;
revoke all on public.max_agenda_items,public.max_agenda_orders from public,anon,authenticated;
grant select,insert,update on public.max_agenda_items,public.max_agenda_orders to service_role;
notify pgrst,'reload schema';
commit;
