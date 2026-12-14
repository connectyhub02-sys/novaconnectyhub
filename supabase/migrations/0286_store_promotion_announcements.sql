-- A product put on sale becomes a suggestion to tell the store's customers: who bought it, who
-- looked at it, and everyone who accepted the store's notices. The owner decides and sends.

create table if not exists public.store_promotion_announcements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  product_id uuid not null,
  offer_signature text not null,
  product_title text not null,
  sale_price text,
  status text not null default 'suggested' check (status in ('suggested', 'sent', 'dismissed')),
  audience jsonb not null default '{}'::jsonb,
  segments text[] not null default '{}',
  sent_count integer not null default 0,
  failed_count integer not null default 0,
  sent_at timestamptz,
  sent_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, product_id, offer_signature)
);

create index if not exists idx_store_promotion_announcements_org
  on public.store_promotion_announcements (organization_id, status, created_at desc);

drop trigger if exists trg_store_promotion_announcements_updated_at on public.store_promotion_announcements;
create trigger trg_store_promotion_announcements_updated_at
before update on public.store_promotion_announcements
for each row execute function public.touch_updated_at();

alter table public.store_promotion_announcements enable row level security;

drop policy if exists "store promotion announcements visible by organization" on public.store_promotion_announcements;
create policy "store promotion announcements visible by organization"
on public.store_promotion_announcements for select
using (
  public.is_platform_admin()
  or public.is_organization_member(organization_id)
);

revoke all on public.store_promotion_announcements from anon;
grant select on public.store_promotion_announcements to authenticated;
