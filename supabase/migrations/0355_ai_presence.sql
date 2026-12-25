-- Presença nas IAs: respostas às perguntas fixas, robôs que leem o site, situação das páginas e melhorias. Só a administração.
begin;
create table public.ai_presence_answers(
 id uuid primary key default gen_random_uuid(),
 round_day date not null,
 engine text not null check(engine in('chatgpt','claude','gemini','perplexity','copilot','codex')),
 question_key text not null check(question_key ~ '^[a-z_]{3,40}$'),
 question text not null check(char_length(question)<=400),
 answer text not null check(char_length(answer)<=20000),
 companies jsonb not null default '[]' check(jsonb_typeof(companies)='array'),
 sources jsonb not null default '[]' check(jsonb_typeof(sources)='array'),
 mentioned boolean not null,
 position smallint check(position between 1 and 50),
 anonymous boolean not null default true,
 origin text not null check(origin in('manual','max')),
 created_by uuid references public.profiles(id) on delete set null,
 created_at timestamptz not null default now()
);
create index ai_presence_answers_round on public.ai_presence_answers(round_day desc,engine,question_key,created_at desc);
create table public.ai_presence_crawls(
 day date not null,
 bot text not null check(char_length(bot)<=40),
 path text not null check(char_length(path)<=200),
 hits integer not null default 1,
 last_at timestamptz not null default now(),
 primary key(day,bot,path)
);
create table public.ai_presence_pages(
 id uuid primary key default gen_random_uuid(),
 url text not null check(char_length(url)<=500),
 verdict text,
 coverage text,
 last_crawl timestamptz,
 checked_at timestamptz not null default now()
);
create index ai_presence_pages_url on public.ai_presence_pages(url,checked_at desc);
create table public.ai_presence_improvements(
 id uuid primary key default gen_random_uuid(),
 title text not null check(char_length(title) between 3 and 160),
 detail text not null default '' check(char_length(detail)<=1000),
 status text not null default 'todo' check(status in('todo','doing','done')),
 done_on date,
 created_by uuid references public.profiles(id) on delete set null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.ai_presence_answers enable row level security;
alter table public.ai_presence_crawls enable row level security;
alter table public.ai_presence_pages enable row level security;
alter table public.ai_presence_improvements enable row level security;
revoke all on public.ai_presence_answers,public.ai_presence_crawls,public.ai_presence_pages,public.ai_presence_improvements from public,anon,authenticated;
grant select,insert,update on public.ai_presence_answers,public.ai_presence_crawls,public.ai_presence_pages,public.ai_presence_improvements to service_role;

-- Anyone can pretend to be a robot, so one day never holds more than 400 different paths per robot.
create function public.ai_presence_crawl(p_bot text,p_path text) returns void
language plpgsql security definer set search_path=public as $$
declare d date:=(now() at time zone 'America/Sao_Paulo')::date; v text:=left(p_path,200);
begin
 update ai_presence_crawls set hits=hits+1,last_at=now() where day=d and bot=p_bot and path=v;
 if found then return; end if;
 if (select count(*) from ai_presence_crawls where day=d and bot=p_bot)>=400 then v:='(outras páginas)'; end if;
 insert into ai_presence_crawls(day,bot,path) values(d,p_bot,v)
  on conflict(day,bot,path) do update set hits=ai_presence_crawls.hits+1,last_at=now();
end $$;
revoke all on function public.ai_presence_crawl(text,text) from public,anon,authenticated;
grant execute on function public.ai_presence_crawl(text,text) to service_role;
notify pgrst,'reload schema';
commit;
