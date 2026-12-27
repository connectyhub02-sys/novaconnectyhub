-- Reconnecting a network keeps the page or channel the person had already chosen. A first login still waits for their choice.
begin;
create or replace function public.complete_social_oauth(p_organization_id uuid,p_user_id uuid,p_provider text,p_state_hash text,p_encrypted_tokens text,p_scopes text[],p_accounts jsonb)
returns void language plpgsql security definer set search_path to 'public' as $function$
begin
  delete from public.social_oauth_attempts
  where organization_id = p_organization_id and provider = p_provider and user_id = p_user_id
    and state_hash = p_state_hash and consumed_at is not null and expires_at > now();
  if not found then raise exception 'social_authorization_cancelled'; end if;
  if jsonb_typeof(p_accounts) <> 'array' or jsonb_array_length(p_accounts) = 0 then
    raise exception 'social_accounts_required';
  end if;
  insert into public.social_connections as c(organization_id, provider, status, encrypted_tokens, scopes, accounts, selected_account_id, connected_by, checked_at)
  values (p_organization_id, p_provider, 'connected', p_encrypted_tokens, p_scopes, p_accounts, null, p_user_id, now())
  on conflict (organization_id, provider) do update set
    status = 'connected', encrypted_tokens = excluded.encrypted_tokens, scopes = excluded.scopes, accounts = excluded.accounts,
    selected_account_id = case when exists(select 1 from jsonb_array_elements(p_accounts) a where a->>'id' = c.selected_account_id)
      then c.selected_account_id end,
    connected_by = excluded.connected_by, checked_at = now(), updated_at = now(), operation_id = null;
end;
$function$;
commit;
