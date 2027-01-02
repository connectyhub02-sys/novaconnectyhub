-- An administrator who turned on the authenticator only has admin rights in a session that confirmed the code.
-- Server jobs (no auth.uid()) and checks about other people stay as they were.
create or replace function public.is_platform_admin(check_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = check_user and is_platform_admin = true)
    and (auth.uid() is null or check_user is distinct from auth.uid()
      or coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
      or not exists (select 1 from auth.mfa_factors where user_id = check_user and status = 'verified'));
$$;

drop policy if exists "platform whatsapp sectors managed by admins" on public.platform_whatsapp_sectors;
create policy "platform whatsapp sectors managed by admins" on public.platform_whatsapp_sectors for all
  using (public.is_platform_admin()) with check (public.is_platform_admin());
drop policy if exists "platform whatsapp sectors visible by admins" on public.platform_whatsapp_sectors;
create policy "platform whatsapp sectors visible by admins" on public.platform_whatsapp_sectors for select using (public.is_platform_admin());
drop policy if exists "push subscriptions managed by platform admins" on public.push_subscriptions;
create policy "push subscriptions managed by platform admins" on public.push_subscriptions for all
  using (public.is_platform_admin()) with check (public.is_platform_admin());
drop policy if exists "push subscriptions visible by platform admins" on public.push_subscriptions;
create policy "push subscriptions visible by platform admins" on public.push_subscriptions for select using (public.is_platform_admin());
