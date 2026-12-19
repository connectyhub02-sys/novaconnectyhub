-- Agent agency catalog: each School role is offered by level (junior, pleno, senior) with a price,
-- a minimum plan and a monthly AI credit cap that protects the client's wallet. Packages bundle roles.
-- Nothing is for sale until it has a price and the role is operational.
create table if not exists public.agent_catalog_offers (
  id uuid primary key default gen_random_uuid(),
  role_id text not null check (role_id ~ '^[a-z_]{2,40}$'),
  level text not null check (level in ('junior','pleno','senior')),
  for_sale boolean not null default false,
  price_brl_month numeric(10,2) check (price_brl_month is null or price_brl_month between 0 and 100000),
  min_plan text not null default 'starter' check (min_plan in ('starter','pro','scale')),
  monthly_credit_cap numeric(12,2) not null default 0 check (monthly_credit_cap between 0 and 1000000),
  daily_task_limit integer not null default 0 check (daily_task_limit between 0 and 10000),
  description text not null default '' check (char_length(description) <= 600),
  updated_by uuid,
  updated_at timestamptz not null default now(),
  unique (role_id, level),
  check (not for_sale or price_brl_month is not null)
);

create table if not exists public.agent_catalog_packages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9_]{2,40}$'),
  name text not null check (char_length(name) between 2 and 80),
  description text not null default '' check (char_length(description) <= 600),
  role_ids text[] not null default '{}' check (cardinality(role_ids) between 1 and 12),
  level text not null default 'pleno' check (level in ('junior','pleno','senior')),
  for_sale boolean not null default false,
  price_brl_month numeric(10,2) check (price_brl_month is null or price_brl_month between 0 and 100000),
  min_plan text not null default 'pro' check (min_plan in ('starter','pro','scale')),
  monthly_credit_cap numeric(12,2) not null default 0 check (monthly_credit_cap between 0 and 1000000),
  sort_order integer not null default 0,
  updated_by uuid,
  updated_at timestamptz not null default now(),
  check (not for_sale or price_brl_month is not null)
);

alter table public.agent_catalog_offers enable row level security;
alter table public.agent_catalog_packages enable row level security;
revoke all on public.agent_catalog_offers, public.agent_catalog_packages from public, anon, authenticated;
grant select, insert, update on public.agent_catalog_offers, public.agent_catalog_packages to service_role;

insert into public.agent_catalog_packages (slug, name, description, role_ids, level, min_plan, sort_order) values
  ('editorial', 'Pacote editorial', 'Pesquisa tendências, escreve artigos de blog e notícias do ramo da empresa.', array['trends','blog','news'], 'pleno', 'pro', 1),
  ('busca', 'Pacote de busca', 'Posiciona o site no Google e nas respostas de inteligência artificial (SEO, AEO e GEO).', array['seo','aeo_geo'], 'pleno', 'pro', 2),
  ('conteudo_social', 'Pacote de conteúdo social', 'Planeja, cria peças e vídeos curtos e publica nas redes.', array['publish','design','video'], 'pleno', 'pro', 3),
  ('captacao_organica', 'Pacote de captação orgânica', 'Encontra empresas e pessoas com a dor que o negócio resolve, pesquisa e participa de comunidades sem spam.', array['opportunities','lead_research','community'], 'senior', 'scale', 4),
  ('vendas', 'Pacote de vendas', 'Pesquisa os leads e faz o primeiro contato pelos canais permitidos, qualifica e agenda.', array['lead_research','sdr'], 'senior', 'scale', 5),
  ('relacionamento', 'Pacote de relacionamento', 'Acompanha clientes novos, previne cancelamento, coleta provas sociais e indicações.', array['customer_success','social_proof','partnerships'], 'pleno', 'pro', 6)
on conflict (slug) do nothing;
