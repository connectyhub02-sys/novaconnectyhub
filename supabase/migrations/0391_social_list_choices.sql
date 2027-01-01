begin;
-- What the company asked its publications list not to show again. Nothing here changes a post on any network.
-- hidden: a publication taken out of the list. different: a repeated-content suggestion the person refused.
create table public.social_list_choices (
 organization_id uuid not null references public.organizations(id) on delete cascade,
 kind text not null check(kind in ('hidden','different')),
 item_key text not null check(length(item_key) between 3 and 1200),
 created_by uuid,
 created_at timestamptz not null default now(),
 primary key(organization_id,kind,item_key)
);
alter table public.social_list_choices enable row level security;
revoke all on public.social_list_choices from public,anon,authenticated;
grant all on public.social_list_choices to service_role;
commit;
