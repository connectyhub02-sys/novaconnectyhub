-- Match getPrimaryOrganization's membership order, not organization creation order.
create or replace function public.my_social_publishing_service() returns boolean
language sql stable security definer set search_path=public as $$
 select coalesce(public.has_social_publishing_service((
   select o.id from public.organization_members m
   join public.organizations o on o.id=m.organization_id
   where m.user_id=auth.uid() order by m.created_at limit 1
 )),false);
$$;
revoke all on function public.my_social_publishing_service() from public,anon;
grant execute on function public.my_social_publishing_service() to authenticated,service_role;
