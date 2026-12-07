-- Private originals survive Meta media-ID expiration. Service routes enforce organization + WABA.
create table if not exists public.meta_whatsapp_template_media (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  waba_id text not null,
  object_path text not null unique,
  filename text not null,
  mime_type text not null check (mime_type in ('image/jpeg','image/png')),
  byte_size bigint not null check (byte_size > 0 and byte_size <= 5242880),
  sha256 text not null,
  media_id text,
  media_phone_id text,
  media_uploaded_at timestamptz,
  created_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists meta_template_media_scope on public.meta_whatsapp_template_media(organization_id,waba_id);
alter table public.meta_whatsapp_template_media enable row level security;
revoke all on public.meta_whatsapp_template_media from anon, authenticated;
grant all on public.meta_whatsapp_template_media to service_role;

create table if not exists public.meta_whatsapp_template_bindings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  waba_id text not null,
  name text not null,
  language text not null,
  template_id text,
  asset_ids jsonb not null check (jsonb_typeof(asset_ids) = 'array'),
  definition text not null,
  request_key uuid not null,
  request_hash text not null,
  state text not null check (state in ('preparing','submitted','failed','uncertain')),
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(organization_id,waba_id,name,language),
  unique(organization_id,request_key)
);
alter table public.meta_whatsapp_template_bindings enable row level security;
revoke all on public.meta_whatsapp_template_bindings from anon, authenticated;
grant all on public.meta_whatsapp_template_bindings to service_role;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('meta-template-media','meta-template-media',false,5242880,array['image/jpeg','image/png'])
on conflict (id) do nothing;

-- Future broad storage policies must not expose these private originals.
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='meta_template_media_server_only') then
    create policy meta_template_media_server_only on storage.objects as restrictive for all to anon, authenticated
      using (bucket_id <> 'meta-template-media') with check (bucket_id <> 'meta-template-media');
  end if;
end $$;
