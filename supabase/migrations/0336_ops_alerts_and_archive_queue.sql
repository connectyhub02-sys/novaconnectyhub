-- A refused automatic top-up that was already switched off stops being an open problem after three
-- days. Uncertain charges and policies still enabled stay visible until they are resolved.
create function public.credit_topup_needs_attention(p public.credit_topup_policies) returns boolean
language sql stable set search_path=public as $$
  select p.last_error_code is not null and (p.enabled
    or p.last_error_code not in ('rejected','charge_failed','error','cancelled')
    or p.last_error_at is null or p.last_error_at > now()-interval '3 days');
$$;
revoke all on function public.credit_topup_needs_attention(public.credit_topup_policies) from public,anon,authenticated;
grant execute on function public.credit_topup_needs_attention(public.credit_topup_policies) to service_role;

do $$
declare fn regprocedure; source text; changed text;
begin
  foreach fn in array array['public.billing_reliability_snapshot()'::regprocedure,'public.billing_attention_details()'::regprocedure] loop
    source:=pg_get_functiondef(fn);
    changed:=replace(source,'from credit_topup_policies where last_error_code is not null','from credit_topup_policies p where credit_topup_needs_attention(p)');
    if changed=source then raise exception 'Unexpected definition of %',fn; end if;
    execute changed;
  end loop;
end $$;

-- Recorded Google AI cost since a moment, and the recent daily pace. Read only.
create function public.gemini_spend_since(p_since timestamptz) returns jsonb
language sql stable security definer set search_path=public as $$
  select jsonb_build_object(
    'spent',coalesce(sum(provider_cost) filter (where occurred_at>=p_since),0),
    'last24h',coalesce(sum(provider_cost) filter (where occurred_at>=now()-interval '24 hours'),0),
    'last72h',coalesce(sum(provider_cost) filter (where occurred_at>=now()-interval '72 hours'),0))
  from usage_events where provider='gemini' and status<>'failed' and occurred_at>=least(p_since,now()-interval '72 hours');
$$;
revoke all on function public.gemini_spend_since(timestamptz) from public,anon,authenticated;
grant execute on function public.gemini_spend_since(timestamptz) to service_role;

-- New media first: thousands of old retries were keeping recent files waiting.
create or replace function public.claim_lead_media_archives(p_limit int default 10) returns setof public.lead_message_archive language sql security definer set search_path=public as $$
  update public.lead_message_archive set claimed_at=now(),attempts=attempts+1
    where id in (select id from public.lead_message_archive where media_status in ('pending','retry') and next_attempt_at<=now()
      and (claimed_at is null or claimed_at<now()-interval '5 minutes') order by (media_status='retry'),next_attempt_at for update skip locked limit least(greatest(p_limit,1),30)) returning *;
$$;

-- The trigger already archives every write. This safety sweep only looks at recent messages, so it
-- no longer reads the whole history every minute and stays far from the API timeout.
create or replace function public.backfill_lead_message_archive(p_limit int default 100) returns integer language plpgsql security definer set search_path=public as $$
declare row record; count int:=0;
begin
  for row in select m.* from public.conversation_messages m where m.created_at>now()-interval '3 days' and m.lead_id is not null
    and not exists(select 1 from public.lead_message_archive a where a.message_id=m.id)
    order by m.created_at desc limit least(greatest(p_limit,1),200) loop
    perform public.archive_lead_message_snapshot(to_jsonb(row),'received'); count:=count+1;
  end loop;
  return count;
end $$;
