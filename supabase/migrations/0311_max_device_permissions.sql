-- Shared administrator identity, independent workstation keys and revocation.
alter table public.max_internal_identity
  add column display_name text not null default 'Max interno' check(char_length(display_name) between 2 and 80),
  add column full_access boolean not null default false,
  add column allowed_actions text[] not null default '{}',
  add column policy_updated_at timestamptz not null default now();
update public.max_internal_identity set full_access=true where revoked_at is null and operations_enabled;
drop index public.max_one_internal_device;
create unique index max_distinct_active_key on public.max_internal_identity(public_modulus) where revoked_at is null;
grant insert(id,actor_id,display_name,public_modulus) on public.max_internal_identity to service_role;
grant update(display_name,operations_enabled,full_access,allowed_actions,policy_updated_at) on public.max_internal_identity to service_role;
grant select(id,device,actor,action) on public.max_operation_receipts to service_role;
notify pgrst, 'reload schema';
