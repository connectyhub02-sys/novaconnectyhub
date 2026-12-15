-- Traffic guard: every request that reaches the VPS proxy (Caddy) is counted per IP and minute,
-- classified (person, known crawler, cloud server, automation tool, attack) and, when it attacks,
-- blocked at the firewall. The firewall itself is synced on the host from edge_ip_blocks.
-- Only the platform (service role and platform admins) reads or writes these tables.

create table if not exists public.edge_traffic_minutes (
  bucket timestamptz not null,
  ip text not null,
  kind text not null check (kind in ('pessoa', 'robo_conhecido', 'servidor', 'automacao', 'ataque')),
  requests integer not null default 0,
  attack_hits integer not null default 0,
  errors integer not null default 0,
  login_posts integer not null default 0,
  hosts text[] not null default '{}',
  sample_paths text[] not null default '{}',
  country text,
  city text,
  network_org text,
  user_agent text,
  primary key (bucket, ip)
);
create index if not exists edge_traffic_minutes_ip_idx on public.edge_traffic_minutes (ip, bucket desc);

create table if not exists public.edge_ips (
  ip text primary key,
  kind text not null,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  requests_total bigint not null default 0,
  attack_hits_total bigint not null default 0,
  country text,
  city text,
  network_org text,
  user_agent text,
  last_paths text[] not null default '{}',
  last_attack_paths text[] not null default '{}'
);
create index if not exists edge_ips_last_seen_idx on public.edge_ips (last_seen_at desc);

create table if not exists public.edge_ip_blocks (
  id uuid primary key default gen_random_uuid(),
  ip text not null,
  reason text not null,
  source text not null default 'automatico' check (source in ('automatico', 'manual')),
  created_at timestamptz not null default now(),
  created_by uuid,
  expires_at timestamptz,
  lifted_at timestamptz,
  lifted_by uuid
);
create index if not exists edge_ip_blocks_active_idx on public.edge_ip_blocks (ip) where lifted_at is null;

create table if not exists public.edge_ip_allowlist (
  ip text primary key,
  label text not null,
  created_at timestamptz not null default now(),
  created_by uuid
);

-- Collector cursor (where it stopped in the log file) and the host firewall's last report.
create table if not exists public.edge_guard_state (
  id integer primary key default 1 check (id = 1),
  log_file_id text,
  log_offset bigint not null default 0,
  collected_at timestamptz,
  firewall_synced_at timestamptz,
  firewall_blocked_count integer,
  firewall_dropped_packets bigint,
  firewall_flood_dropped_packets bigint
);
insert into public.edge_guard_state (id) values (1) on conflict do nothing;

-- The server itself, loopback and Docker networks are never blocked.
insert into public.edge_ip_allowlist (ip, label) values
  ('127.0.0.1', 'O próprio servidor'),
  ('::1', 'O próprio servidor'),
  ('13.140.34.227', 'IP público da VPS'),
  ('172.16.0.0/12', 'Redes internas do Docker')
on conflict do nothing;

-- Adds one minute of counts to the IP's profile (called by the collector).
create or replace function public.record_edge_traffic(p jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  item jsonb;
begin
  for item in select * from jsonb_array_elements(coalesce(p, '[]'::jsonb)) loop
    insert into public.edge_traffic_minutes as m (bucket, ip, kind, requests, attack_hits, errors, login_posts, hosts, sample_paths, country, city, network_org, user_agent)
    values ((item->>'bucket')::timestamptz, item->>'ip', item->>'kind', (item->>'requests')::int, (item->>'attack_hits')::int,
      (item->>'errors')::int, (item->>'login_posts')::int,
      array(select jsonb_array_elements_text(coalesce(item->'hosts', '[]'))),
      array(select jsonb_array_elements_text(coalesce(item->'sample_paths', '[]'))),
      item->>'country', item->>'city', item->>'network_org', item->>'user_agent')
    on conflict (bucket, ip) do update set
      kind = case when m.kind = 'ataque' or excluded.kind = 'ataque' then 'ataque' else excluded.kind end,
      requests = m.requests + excluded.requests,
      attack_hits = m.attack_hits + excluded.attack_hits,
      errors = m.errors + excluded.errors,
      login_posts = m.login_posts + excluded.login_posts,
      hosts = (select array_agg(distinct h) from unnest(m.hosts || excluded.hosts) h),
      sample_paths = (select array_agg(s) from (select distinct s from unnest(m.sample_paths || excluded.sample_paths) s limit 8) x),
      user_agent = coalesce(m.user_agent, excluded.user_agent);

    insert into public.edge_ips as e (ip, kind, first_seen_at, last_seen_at, requests_total, attack_hits_total, country, city, network_org, user_agent, last_paths, last_attack_paths)
    values (item->>'ip', item->>'kind', (item->>'bucket')::timestamptz, (item->>'last_at')::timestamptz, (item->>'requests')::int, (item->>'attack_hits')::int,
      item->>'country', item->>'city', item->>'network_org', item->>'user_agent',
      array(select jsonb_array_elements_text(coalesce(item->'sample_paths', '[]'))),
      array(select jsonb_array_elements_text(coalesce(item->'attack_paths', '[]'))))
    on conflict (ip) do update set
      kind = case when e.kind = 'ataque' or excluded.kind = 'ataque' then 'ataque' else excluded.kind end,
      last_seen_at = greatest(e.last_seen_at, excluded.last_seen_at),
      requests_total = e.requests_total + excluded.requests_total,
      attack_hits_total = e.attack_hits_total + excluded.attack_hits_total,
      country = coalesce(excluded.country, e.country),
      city = coalesce(excluded.city, e.city),
      network_org = coalesce(excluded.network_org, e.network_org),
      user_agent = coalesce(excluded.user_agent, e.user_agent),
      last_paths = (select coalesce(array_agg(s), '{}') from (select distinct s from unnest(excluded.last_paths || e.last_paths) s limit 10) x),
      last_attack_paths = case when cardinality(excluded.last_attack_paths) > 0
        then (select coalesce(array_agg(s), '{}') from (select distinct s from unnest(excluded.last_attack_paths || e.last_attack_paths) s limit 10) x)
        else e.last_attack_paths end;
  end loop;
end;
$$;

-- Summary for the admin screen: counts by kind, by country, per hour and the paths attackers tried.
create or replace function public.edge_traffic_summary(p_hours integer default 24)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with w as (select * from public.edge_traffic_minutes where bucket >= now() - make_interval(hours => greatest(1, least(p_hours, 720))))
  select jsonb_build_object(
    'kinds', coalesce((select jsonb_agg(jsonb_build_object('kind', kind, 'requests', requests, 'ips', ips)) from (
      select kind, sum(requests) requests, count(distinct ip) ips from w group by kind) k), '[]'),
    'countries', coalesce((select jsonb_agg(jsonb_build_object('country', country, 'requests', requests, 'people', people, 'robots', robots, 'attacks', attacks, 'ips', ips) order by requests desc) from (
      select coalesce(country, '??') country, sum(requests) requests,
        sum(requests) filter (where kind = 'pessoa') people,
        sum(requests) filter (where kind in ('robo_conhecido', 'servidor', 'automacao')) robots,
        sum(requests) filter (where kind = 'ataque') attacks,
        count(distinct ip) ips
      from w group by 1 order by 2 desc limit 15) c), '[]'),
    'hours', coalesce((select jsonb_agg(jsonb_build_object('hour', h_at, 'pessoa', pessoa, 'robos', robos, 'ataque', ataque) order by h_at) from (
      select date_trunc('hour', bucket) as h_at,
        coalesce(sum(requests) filter (where kind = 'pessoa'), 0) pessoa,
        coalesce(sum(requests) filter (where kind in ('robo_conhecido', 'servidor', 'automacao')), 0) robos,
        coalesce(sum(requests) filter (where kind = 'ataque'), 0) ataque
      from w group by 1) h), '[]'),
    'attack_paths', coalesce((select jsonb_agg(jsonb_build_object('path', path, 'ips', ips) order by ips desc) from (
      select path, count(distinct e.ip) ips from public.edge_ips e, unnest(e.last_attack_paths) path
      where e.last_seen_at >= now() - make_interval(hours => greatest(1, least(p_hours, 720)))
      group by path order by 2 desc limit 15) a), '[]')
  );
$$;

alter table public.edge_traffic_minutes enable row level security;
alter table public.edge_ips enable row level security;
alter table public.edge_ip_blocks enable row level security;
alter table public.edge_ip_allowlist enable row level security;
alter table public.edge_guard_state enable row level security;

revoke all on public.edge_traffic_minutes, public.edge_ips, public.edge_ip_blocks, public.edge_ip_allowlist, public.edge_guard_state from anon, authenticated;
revoke all on function public.record_edge_traffic(jsonb) from public, anon, authenticated;
revoke all on function public.edge_traffic_summary(integer) from public, anon, authenticated;
grant execute on function public.record_edge_traffic(jsonb) to service_role;
grant execute on function public.edge_traffic_summary(integer) to service_role;
