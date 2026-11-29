-- Reconciliation must not keep an unmetered synchronous call's budget forever.
-- No customer charge is inferred from a quote. Unknown provider usage is absorbed
-- by the platform and remains explicitly unknown in the audit record.
create index if not exists ai_recovery_usage_request on public.usage_events(request_id) where request_id is not null;
create index if not exists ai_recovery_usage_metadata on public.usage_events((metadata->>'request_id')) where metadata->>'request_id' is not null;
create index if not exists ai_recovery_transaction_request on public.credit_transactions((metadata->>'request_id')) where metadata->>'request_id' is not null;
create index if not exists ai_recovery_transaction_usage on public.credit_transactions(usage_event_id) where usage_event_id is not null;
create index if not exists ai_recovery_uncertain on public.ai_requests(updated_at,id)
  where status='uncertain' and result_snapshot is null and execution_kind='generation';

create function public.release_stale_ai_reservation(p_request uuid) returns jsonb
language plpgsql security definer set search_path=public as $$
declare r public.ai_requests; w public.credit_wallets; result jsonb; released numeric;
begin
  select * into r from public.ai_requests where id=p_request;
  if r.id is null then raise exception 'ai_request_missing'; end if;
  -- Same lock order as settlement. Recheck after waiting for concurrent work.
  select * into w from public.credit_wallets where organization_id=r.organization_id for update;
  select * into r from public.ai_requests where id=p_request for update;
  if r.status<>'uncertain' or r.execution_kind<>'generation'
    or r.updated_at>now()-interval '24 hours' or r.result_snapshot is not null
    or r.response is not null or r.usage_event_id is not null or r.charged_credits<>0
    or r.reserved_credits<=0 then
    return jsonb_build_object('released',false,'reason','not_eligible');
  end if;
  -- Async resources/live sessions have their own lifecycle, even when mislabelled.
  if exists(select 1 from public.ai_resources where request_id=r.id)
    or exists(select 1 from public.usage_events where request_id=r.id::text or metadata->>'request_id'=r.id::text)
    or exists(select 1 from public.credit_transactions where metadata->>'request_id'=r.id::text or usage_event_id=r.usage_event_id) then
    return jsonb_build_object('released',false,'reason','evidence_requires_review');
  end if;
  if w.id is null or w.reserved_credits<r.reserved_credits then raise exception 'ai_reservation_mismatch'; end if;
  released:=r.reserved_credits;
  result:=public.finish_ai_request(r.id,'failed',jsonb_build_object('metering',jsonb_build_object(
    'provider_usage_unknown',true,'customer_charged',0,'released_credits',released,
    'original_error',r.error_code,'policy','unmetered_generation_24h_platform_absorbed')),
    null,'stale_unknown_usage_released');
  insert into public.intelligence_events(scope,organization_id,source_type,source_id,event_type,title,summary,visibility,tags,payload)
  values('organization',r.organization_id,'ai_request',r.id,'ai.reconciled','Reserva antiga liberada sem cobrança',
    'Geração sem resultado ou consumo comprovado após 24 horas. Eventual custo desconhecido é assumido pela plataforma.',
    'private',array['ai','reconciliation'],jsonb_build_object('request_id',r.id,'reserved_credits',released,
    'customer_charged',0,'provider_usage_unknown',true,'original_error',r.error_code,
    'policy','unmetered_generation_24h_platform_absorbed'));
  return jsonb_build_object('released',true,'credits',released,'request_id',r.id,'usage_event_id',result->>'usage_event_id');
end $$;
revoke all on function public.release_stale_ai_reservation(uuid) from public,anon,authenticated;
grant execute on function public.release_stale_ai_reservation(uuid) to service_role;
