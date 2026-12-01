-- TikTok OAuth identifies exactly one verified profile. Bind it atomically on
-- authorization and refresh; YouTube channel selection remains unchanged.
begin;
create or replace function public.bind_single_tiktok_account()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if new.provider = 'tiktok' then
    if jsonb_typeof(new.accounts) <> 'array' or jsonb_array_length(new.accounts) <> 1
      or jsonb_typeof(new.accounts->0->'id') is distinct from 'string'
      or nullif(trim(new.accounts->0->>'id'), '') is null then
      raise exception 'tiktok_single_account_required';
    end if;
    new.selected_account_id := new.accounts->0->>'id';
  end if;
  return new;
end;
$$;
revoke all on function public.bind_single_tiktok_account() from public, anon, authenticated;
create trigger bind_single_tiktok_account
before insert or update of accounts, selected_account_id on public.social_connections
for each row execute function public.bind_single_tiktok_account();

-- Only repair the missing selection of a currently connected, unambiguous
-- authorization. Do not restore revoked/expired connections or change tokens.
update public.social_connections
set selected_account_id = accounts->0->>'id', updated_at = now()
where provider = 'tiktok' and status = 'connected' and selected_account_id is null
  and jsonb_typeof(accounts) = 'array' and jsonb_array_length(accounts) = 1
  and jsonb_typeof(accounts->0->'id') = 'string'
  and nullif(trim(accounts->0->>'id'), '') is not null;
commit;
