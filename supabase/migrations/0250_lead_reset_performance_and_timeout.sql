-- Eliminate sequential scans and PostgREST 8s timeout during assisted lead reset.
-- Preserves full tenant isolation, deletion scope, busy guards and assisted-only access.
do $indexes$
begin
  if to_regclass('public.connectyhub_webhook_deliveries') is not null then
    execute 'create index if not exists idx_connectyhub_webhook_deliveries_webhook_event_id on public.connectyhub_webhook_deliveries (webhook_event_id) where webhook_event_id is not null';
  end if;
  if to_regclass('public.conversation_messages') is not null then
    execute 'create index if not exists idx_conversation_messages_lead_id on public.conversation_messages (lead_id) where lead_id is not null';
  end if;
  if to_regclass('public.lead_message_archive') is not null then
    execute 'create index if not exists idx_lead_message_archive_lead_id on public.lead_message_archive (lead_id) where lead_id is not null';
    if exists (
      select 1 from pg_attribute
      where attrelid = 'public.lead_message_archive'::regclass
        and attname = 'conversation_id'
        and not attisdropped
    ) then
      execute 'create index if not exists idx_lead_message_archive_conversation_id on public.lead_message_archive (conversation_id) where conversation_id is not null';
    end if;
  end if;
  if to_regclass('public.lead_record_archive') is not null then
    execute 'create index if not exists idx_lead_record_archive_lead_id on public.lead_record_archive (lead_id) where lead_id is not null';
  end if;
  if to_regclass('public.whatsapp_outbound_operations') is not null then
    execute 'create index if not exists idx_whatsapp_outbound_operations_lead_id on public.whatsapp_outbound_operations (lead_id) where lead_id is not null';
  end if;
  if to_regclass('public.conversations') is not null then
    execute 'create index if not exists idx_conversations_lead_id on public.conversations (lead_id) where lead_id is not null';
  end if;
  if to_regclass('public.whatsapp_webhook_events') is not null then
    execute 'create index if not exists idx_whatsapp_webhook_events_org_chat on public.whatsapp_webhook_events (organization_id, provider_chat_id) where provider_chat_id is not null';
  end if;
  if to_regclass('public.intelligence_events') is not null then
    execute 'create index if not exists idx_intelligence_events_org_conversation_id on public.intelligence_events (organization_id, (payload->>''conversation_id'')) where (payload->>''conversation_id'') is not null';
  end if;
  if to_regclass('public.usage_events') is not null then
    if exists (
      select 1 from pg_attribute
      where attrelid = 'public.usage_events'::regclass
        and attname = 'lead_id'
        and not attisdropped
    ) then
      execute 'create index if not exists idx_usage_events_lead_id on public.usage_events (lead_id) where lead_id is not null';
    end if;
    if exists (
      select 1 from pg_attribute
      where attrelid = 'public.usage_events'::regclass
        and attname = 'conversation_id'
        and not attisdropped
    ) then
      execute 'create index if not exists idx_usage_events_conversation_id on public.usage_events (conversation_id) where conversation_id is not null';
    end if;
  end if;
end $indexes$;

create or replace function public.reset_lead_data(
  p_organization_id uuid,
  p_lead_id uuid,
  p_actor_id uuid,
  p_confirm boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  lead_row public.leads;
  job public.lead_reset_jobs;
  cids text[];
  chats text[];
  lids text[];
  contact_phone text;
  t record;
  fk record;
  entry record;
  join_sql text;
  condition_sql text;
  added integer;
  changed integer;
  pass integer;
  min_depth integer;
  remaining integer;
  counts jsonb;
  assets jsonb;
  reset_at timestamptz;
begin
  if p_organization_id is null or p_lead_id is null or p_actor_id is null then
    raise exception 'RESET_SCOPE_REQUIRED';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_organization_id::text || ':' || p_lead_id::text, 134));
  select * into job from public.lead_reset_jobs
    where organization_id = p_organization_id and target_lead_id = p_lead_id;
  if job.id is not null then
    return jsonb_build_object(
      'jobId', job.id,
      'deleted', true,
      'complete', job.completed_at is not null,
      'counts', job.counts
    );
  end if;
  if p_confirm then
    lock table public.leads, public.conversations in share row exclusive mode;
  end if;
  select * into lead_row from public.leads
    where id = p_lead_id and organization_id = p_organization_id for update;
  if not found then
    raise exception 'RESET_LEAD_NOT_FOUND';
  end if;
  contact_phone := nullif(
    regexp_replace(coalesce(lead_row.phone_number, lead_row.metadata->>'archived_reopened_original_phone'), '\D', '', 'g'),
    ''
  );
  select array_agg(id::text) into lids
    from public.leads
    where organization_id = p_organization_id
      and (
        id = p_lead_id
        or (
          contact_phone is not null
          and channel = lead_row.channel
          and regexp_replace(coalesce(phone_number, metadata->>'archived_reopened_original_phone'), '\D', '', 'g') = contact_phone
        )
      );
  select
    coalesce(array_agg(id::text), '{}'),
    coalesce(
      array_agg(coalesce(provider_chat_id, metadata->>'original_provider_chat_id'))
        filter (where coalesce(provider_chat_id, metadata->>'original_provider_chat_id') is not null),
      '{}'
    )
    into cids, chats
    from public.conversations
    where organization_id = p_organization_id
      and (
        lead_id = any(lids::uuid[])
        or metadata->>'original_lead_id' = any(lids)
        or metadata->>'archived_reset_original_lead_id' = any(lids)
        or (
          lead_id is null
          and contact_phone is not null
          and lead_row.channel::text = 'whatsapp'
          and coalesce(provider_chat_id, metadata->>'original_provider_chat_id') = contact_phone || '@s.whatsapp.net'
        )
      );
  select array(
    select distinct unnest(
      lids || coalesce(
        array_agg(metadata->>'original_lead_id')
          filter (where metadata->>'original_lead_id' ~* '^[a-f0-9-]{36}$'),
        '{}'
      )
    )
  ) into lids
    from public.conversations
    where id = any(cids::uuid[]);
  if contact_phone is not null and lead_row.channel::text = 'whatsapp' then
    chats := array_append(chats, contact_phone || '@s.whatsapp.net');
  end if;
  if exists (
    select 1 from public.agent_runs
    where organization_id = p_organization_id
      and run_status = 'running'
      and (metadata->>'leadId' = any(lids) or metadata->>'conversationId' = any(cids))
  ) then
    raise exception 'RESET_ATTENDANCE_BUSY';
  end if;
  if exists (
    select 1 from public.automation_dispatches
    where organization_id = p_organization_id
      and lead_id = any(lids::uuid[])
      and status in ('processing', 'sending')
  ) then
    raise exception 'RESET_ATTENDANCE_BUSY';
  end if;
  if exists (
    select 1 from public.lead_message_archive
    where organization_id = p_organization_id
      and lead_id = any(lids::uuid[])
      and claimed_at is not null
  ) then
    raise exception 'RESET_ARCHIVE_BUSY';
  end if;

  create temporary table if not exists lead_reset_targets (
    table_id oid not null,
    row_key jsonb not null,
    depth integer not null,
    snapshot jsonb not null,
    primary key (table_id, row_key)
  ) on commit drop;
  truncate pg_temp.lead_reset_targets;

  perform lead_reset_internal.collect('public.leads', format('id=any(%L::uuid[])', lids), 0, p_organization_id);

  for t in
    select c.oid::regclass as tab, c.relname
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind = 'r'
      and c.relname not in (
        'leads', 'lead_reset_jobs', 'organizations', 'profiles', 'organization_members',
        'agent_registry', 'whatsapp_instances', 'integration_credentials', 'usage_events',
        'intelligence_memory'
      )
  loop
    if exists (
      select 1 from pg_attribute
      where attrelid = t.tab and attname in ('lead_id', 'conversation_id') and not attisdropped
    ) then
      select string_agg(
        case when attname = 'lead_id'
          then format('r.lead_id=any(%L::%s[])', lids, format_type(atttypid, atttypmod))
          else format('r.conversation_id=any(%L::%s[])', cids, format_type(atttypid, atttypmod))
        end,
        ' or '
      ) into condition_sql
      from pg_attribute
      where attrelid = t.tab and attname in ('lead_id', 'conversation_id') and not attisdropped;
      perform lead_reset_internal.collect(t.tab, condition_sql, 1, p_organization_id);
    end if;
  end loop;

  perform lead_reset_internal.collect('public.conversations', format('id=any(%L::uuid[])', cids), 1, p_organization_id);
  perform lead_reset_internal.collect('public.agent_runs', format('organization_id=%L::uuid and (metadata->>''leadId''=any(%L::text[]) or metadata->>''conversationId''=any(%L::text[]))', p_organization_id, lids, cids), 1, p_organization_id);
  perform lead_reset_internal.collect('public.intelligence_events', format('organization_id=%L::uuid and (payload->>''lead_id''=any(%L::text[]) or payload->>''conversation_id''=any(%L::text[]))', p_organization_id, lids, cids), 1, p_organization_id);
  perform lead_reset_internal.collect('public.intelligence_memory', format('(organization_id=%L::uuid or organization_id is null) and ''agent_learning''=any(tags) and metadata->>''source_conversation_id''=any(%L::text[])', p_organization_id, cids), 1, p_organization_id);
  perform lead_reset_internal.collect('public.intelligence_memory', format('organization_id=%L::uuid and (metadata->>''lead_id''=any(%L::text[]) or metadata->>''conversation_id''=any(%L::text[]) or metadata->>''source_conversation_id''=any(%3$L::text[]))', p_organization_id, lids, cids), 1, p_organization_id);
  perform lead_reset_internal.collect('public.whatsapp_webhook_events', format('organization_id=%L::uuid and provider_chat_id=any(%L::text[])', p_organization_id, chats), 1, p_organization_id);
  perform lead_reset_internal.collect('public.generated_media', format('organization_id=%L::uuid and id::text in (select snapshot#>>''{payload,generated_audio_media_id}'' from pg_temp.lead_reset_targets where table_id=''public.conversation_messages''::regclass)', p_organization_id), 1, p_organization_id);
  perform lead_reset_internal.collect('public.intelligence_memory', format('organization_id=%L::uuid and id::text in (select snapshot#>>''{metadata,latest_checkout_tracking_link_id}'' from pg_temp.lead_reset_targets where table_id=''public.sales_catalog_orders''::regclass)', p_organization_id), 1, p_organization_id);

  -- Expand FK descendants as a BFS frontier: pass 1 inspects seeds (depth 0..1);
  -- subsequent passes only inspect rows discovered in the previous pass (depth = pass).
  for pass in 1..40 loop
    added := 0;
    min_depth := case when pass = 1 then 0 else pass end;
    for fk in
      select c.*, c.conrelid::regclass as child, c.confrelid::regclass as parent
      from pg_constraint c
      join pg_namespace n on n.oid = c.connamespace
      where c.contype = 'f'
        and n.nspname = 'public'
        and c.conrelid <> 'public.usage_events'::regclass
        and exists (
          select 1 from pg_temp.lead_reset_targets
          where table_id = c.confrelid and depth >= min_depth
        )
    loop
      select string_agg(
        format('r.%I=(z.snapshot->>%L)::%s', ca.attname, pa.attname, format_type(ca.atttypid, ca.atttypmod)),
        ' and '
      ) into join_sql
      from unnest(fk.conkey, fk.confkey) k(ck, pk)
      join pg_attribute ca on ca.attrelid = fk.conrelid and ca.attnum = k.ck
      join pg_attribute pa on pa.attrelid = fk.confrelid and pa.attnum = k.pk;
      condition_sql := format(
        'exists(select 1 from pg_temp.lead_reset_targets z where z.table_id=%s and z.depth>=%s and %s)',
        fk.confrelid, min_depth, join_sql
      );
      if array_length(fk.conkey, 1) = 1 then
        select format(
          'r.%I=any(%L::%s[])',
          ca.attname,
          coalesce(array_agg(z.snapshot->>pa.attname) filter (where z.snapshot->>pa.attname is not null), '{}'),
          format_type(ca.atttypid, ca.atttypmod)
        ) into condition_sql
        from pg_attribute ca
        join pg_attribute pa on pa.attrelid = fk.confrelid and pa.attnum = fk.confkey[1]
        left join pg_temp.lead_reset_targets z on z.table_id = fk.confrelid and z.depth >= min_depth
        where ca.attrelid = fk.conrelid and ca.attnum = fk.conkey[1]
        group by ca.attname, ca.atttypid, ca.atttypmod;
      end if;
      if fk.confdeltype = 'n' and exists (
        select 1 from pg_attribute
        where attrelid = fk.conrelid and attname = 'organization_id' and not attisdropped
      ) then
        condition_sql := format('(%s) and (r.organization_id=%L::uuid or r.organization_id is null)', condition_sql, p_organization_id);
      end if;
      added := added + lead_reset_internal.collect(fk.child, condition_sql, pass + 1, p_organization_id);
    end loop;
    exit when added = 0;
    if pass = 40 then
      raise exception 'RESET_DEPENDENCY_LIMIT';
    end if;
  end loop;

  if p_confirm then
    for entry in select distinct table_id from pg_temp.lead_reset_targets order by table_id loop
      execute format('select 1 from %s r where %s for update', entry.table_id::regclass, lead_reset_internal.key_filter(entry.table_id::regclass));
    end loop;
    if exists (
      select 1 from public.agent_runs
      where organization_id = p_organization_id
        and run_status = 'running'
        and (metadata->>'leadId' = any(lids) or metadata->>'conversationId' = any(cids))
    ) then
      raise exception 'RESET_ATTENDANCE_BUSY';
    end if;
    for t in select distinct table_id from pg_temp.lead_reset_targets loop
      select string_agg(
        case attname
          when 'status' then 'r.status::text in (''processing'',''sending'',''dispatching'')'
          when 'state' then 'r.state::text in (''processing'',''dispatching'')'
          else 'r.claimed_at is not null'
        end,
        ' or '
      ) into join_sql
      from pg_attribute
      where attrelid = t.table_id and attname in ('status', 'state', 'claimed_at') and not attisdropped;
      if join_sql is null then continue; end if;
      execute format('select exists(select 1 from %s r where (%s) and (%s))', t.table_id::regclass, lead_reset_internal.key_filter(t.table_id::regclass), join_sql) into condition_sql;
      if condition_sql::boolean then
        raise exception 'RESET_ATTENDANCE_BUSY';
      end if;
    end loop;
  end if;

  select coalesce(jsonb_object_agg(tab, cnt), '{}') into counts
    from (select table_id::regclass::text as tab, count(*) as cnt from pg_temp.lead_reset_targets group by table_id) totals;
  select coalesce(jsonb_agg(asset), '[]') into assets from (
    select jsonb_build_object(
      'key', snapshot->>'object_key',
      'bucket', coalesce(snapshot#>>'{metadata,storage_bucket}', 'r2'),
      'bytes', coalesce((snapshot->>'byte_size')::bigint, 0),
      'category', 'lead_file'
    ) asset
    from pg_temp.lead_reset_targets
    where table_id = 'public.lead_files'::regclass and snapshot->>'object_key' is not null
    union
    select jsonb_build_object(
      'key', snapshot->>'r2_object_key',
      'bucket', 'r2',
      'bytes', coalesce((snapshot->>'bytes_size')::bigint, 0),
      'category', 'generated_media'
    )
    from pg_temp.lead_reset_targets
    where table_id = 'public.generated_media'::regclass and snapshot->>'r2_object_key' is not null
  ) a;

  if not p_confirm then
    return jsonb_build_object(
      'deleted', false,
      'counts', counts,
      'files', jsonb_array_length(assets),
      'leadIds', lids
    );
  end if;

  reset_at := clock_timestamp();
  insert into public.lead_reset_jobs(organization_id, target_lead_id, requested_by, contact_hash, started_at, assets, counts)
  values (
    p_organization_id,
    p_lead_id,
    p_actor_id,
    case when contact_phone is not null then md5(p_organization_id::text || ':' || contact_phone) end,
    reset_at,
    assets,
    counts
  ) returning * into job;

  insert into lead_reset_internal.active_targets(transaction_id, table_id, row_id)
  select txid_current(), table_id, (row_key->>'id')::uuid
  from pg_temp.lead_reset_targets
  where table_id in ('public.leads'::regclass, 'public.conversation_messages'::regclass, 'public.sales_catalog_orders'::regclass)
    or table_id = to_regclass('public.whatsapp_outbound_deliveries');

  for fk in
    select c.*, c.conrelid::regclass as child, c.confrelid::regclass as parent
    from pg_constraint c
    join pg_namespace n on n.oid = c.connamespace
    where c.contype = 'f'
      and n.nspname = 'public'
      and array_length(c.conkey, 1) = 1
      and exists (select 1 from pg_temp.lead_reset_targets where table_id = c.conrelid)
      and exists (select 1 from pg_temp.lead_reset_targets where table_id = c.confrelid)
      and exists (select 1 from pg_attribute where attrelid = c.conrelid and attnum = c.conkey[1] and not attnotnull)
  loop
    if not exists (
      with recursive reachable(rel) as (
        select fk.confrelid
        union
        select c.confrelid
        from pg_constraint c
        join reachable r on c.conrelid = r.rel
        where c.contype = 'f'
          and exists (select 1 from pg_temp.lead_reset_targets where table_id = c.confrelid)
      )
      select 1 from reachable where rel = fk.conrelid
    ) then continue; end if;
    select
      format(
        'r.%I=any(%L::%s[])',
        ca.attname,
        coalesce(array_agg(z.snapshot->>pa.attname) filter (where z.snapshot->>pa.attname is not null), '{}'),
        format_type(ca.atttypid, ca.atttypmod)
      ),
      ca.attname
      into join_sql, condition_sql
    from pg_attribute ca
    join pg_attribute pa on pa.attrelid = fk.confrelid and pa.attnum = fk.confkey[1]
    left join pg_temp.lead_reset_targets z on z.table_id = fk.confrelid
    where ca.attrelid = fk.conrelid and ca.attnum = fk.conkey[1]
    group by ca.attname, ca.atttypid, ca.atttypmod;
    execute format('update %s r set %I=null where (%s) and (%s)', fk.child, condition_sql, lead_reset_internal.key_filter(fk.child), join_sql);
  end loop;

  -- Keep typed UUID comparison so PostgreSQL uses idx_usage_events_agent_run.
  select format(
    'agent_run_id=any(%L::uuid[])',
    coalesce(array_agg((row_key->>'id')::uuid) filter (where row_key->>'id' is not null), '{}')
  ) into condition_sql
  from pg_temp.lead_reset_targets
  where table_id = 'public.agent_runs'::regclass;
  join_sql := '';
  for t in
    select attname, atttypid, atttypmod
    from pg_attribute
    where attrelid = 'public.usage_events'::regclass
      and attname in ('lead_id', 'conversation_id')
      and not attisdropped
  loop
    condition_sql := condition_sql || format(
      ' or %I=any(%L::%s[])',
      t.attname,
      case when t.attname = 'lead_id' then lids else cids end,
      format_type(t.atttypid, t.atttypmod)
    );
    join_sql := join_sql || format(',%I=null', t.attname);
  end loop;
  execute format('update public.usage_events set metadata=''{}''%s where %s', join_sql, condition_sql);

  for pass in 1..40 loop
    changed := 0;
    for entry in
      select table_id, max(depth) as depth
      from pg_temp.lead_reset_targets
      group by table_id
      order by max(depth) desc, table_id
    loop
      begin
        execute format('delete from %s r where %s', entry.table_id::regclass, lead_reset_internal.key_filter(entry.table_id::regclass));
        delete from pg_temp.lead_reset_targets where table_id = entry.table_id;
        changed := changed + 1;
      exception when foreign_key_violation then
        condition_sql := sqlerrm;
      end;
    end loop;
    select count(*) into remaining from pg_temp.lead_reset_targets;
    exit when remaining = 0;
    if changed = 0 or pass = 40 then
      raise exception 'RESET_DEPENDENCY_BLOCKED: %', condition_sql;
    end if;
  end loop;

  delete from public.intelligence_events
    where organization_id = p_organization_id
      and (payload->>'lead_id' = any(lids) or payload->>'conversation_id' = any(cids));
  delete from lead_reset_internal.active_targets where transaction_id = txid_current();
  if jsonb_array_length(assets) = 0 then
    update public.lead_reset_jobs set completed_at = clock_timestamp() where id = job.id;
  end if;
  return jsonb_build_object(
    'jobId', job.id,
    'deleted', true,
    'complete', jsonb_array_length(assets) = 0,
    'counts', counts,
    'leadIds', lids
  );
end $$;

revoke all on function public.reset_lead_data(uuid, uuid, uuid, boolean) from public, anon, authenticated;

-- Allow assisted resets to finish on high-history leads instead of hitting PostgREST's 8s timeout.
do $assisted_timeout$
begin
  if to_regprocedure('public.reset_lead_data_assisted(text,uuid,uuid,uuid,uuid,boolean)') is not null then
    revoke execute on function public.reset_lead_data(uuid, uuid, uuid, boolean) from service_role;
    alter function public.reset_lead_data_assisted(text, uuid, uuid, uuid, uuid, boolean) set statement_timeout = '30s';
    revoke all on function public.reset_lead_data_assisted(text, uuid, uuid, uuid, uuid, boolean) from public, anon, authenticated;
    grant execute on function public.reset_lead_data_assisted(text, uuid, uuid, uuid, uuid, boolean) to service_role;
  end if;
end $assisted_timeout$;
