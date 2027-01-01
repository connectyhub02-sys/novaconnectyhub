-- Painel de desempenho do Atendimento: contagens por dia, feitas no banco para não trazer as mensagens.
create or replace function public.attendance_performance(p_org uuid, p_from timestamptz, p_to timestamptz)
returns jsonb language sql stable security definer set search_path = public as $$
  with msgs as materialized (
    select m.conversation_id, m.direction, (m.occurred_at at time zone 'America/Sao_Paulo')::date as day,
      coalesce(m.provider_chat_id, '') like '%@g.us' as in_group,
      (m.payload->>'author_type' = 'ai' or m.payload ? 'agent_run_id' or (m.payload ? 'agent_id' and m.payload->>'author_type' is null)) as by_ai,
      -- Avisos do sistema (agenda, cobrança, campanhas) não são atendimento de ninguém.
      (coalesce(m.payload->>'author_type', '') = 'human' or (m.payload->>'author_type' is null and not (m.payload ? 'delivery_source') and not (m.payload ? 'source'))) as by_person
    from conversation_messages m
    where m.organization_id = p_org and m.occurred_at >= p_from and m.occurred_at < p_to and m.direction in ('inbound', 'outbound')
      and coalesce(m.message_type, '') not in ('ReactionMessage', 'PollUpdateMessage')
  ), direct as (select * from msgs where not in_group),
  talks as (
    select conversation_id, bool_or(direction = 'inbound') as spoke, bool_or(direction = 'outbound' and by_ai) as ai, bool_or(direction = 'outbound' and not by_ai and by_person) as person
    from direct group by conversation_id
  ), days as (
    select day, count(*) filter (where direction = 'outbound' and by_ai) as ai, count(*) filter (where direction = 'outbound' and not by_ai and by_person) as person,
      count(*) filter (where direction = 'inbound') as received from direct group by day
  ), captured as (
    select (created_at at time zone 'America/Sao_Paulo')::date as day, coalesce(nullif(channel, ''), 'outros') as channel from leads
    where organization_id = p_org and created_at >= p_from and created_at < p_to
  )
  select jsonb_build_object(
    'leads', (select count(*) from captured),
    'channels', coalesce((select jsonb_object_agg(channel, n) from (select channel, count(*) n from captured group by channel) c), '{}'::jsonb),
    'talks', (select count(*) from talks where spoke),
    'byAi', (select count(*) from talks where spoke and ai),
    'byPerson', (select count(*) from talks where spoke and person),
    'unanswered', (select count(*) from talks where spoke and not ai and not person),
    'sentAi', (select coalesce(sum(ai), 0) from days),
    'sentPerson', (select coalesce(sum(person), 0) from days),
    'received', (select coalesce(sum(received), 0) from days),
    'groupAnswers', (select count(*) from msgs where in_group and direction = 'outbound' and by_ai),
    'days', coalesce((select jsonb_agg(jsonb_build_object('date', d.day, 'ai', coalesce(x.ai, 0), 'person', coalesce(x.person, 0), 'leads', coalesce(l.n, 0)) order by d.day)
      from (select day from days union select day from captured) d left join days x using (day) left join (select day, count(*) n from captured group by day) l using (day)), '[]'::jsonb)
  );
$$;
revoke all on function public.attendance_performance(uuid, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.attendance_performance(uuid, timestamptz, timestamptz) to service_role;
