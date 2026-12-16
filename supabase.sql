-- =====================================================================
--  PORTAL DO PROJETO — Ian Henrique
--  Cole TODO este arquivo no Supabase > SQL Editor > New query > Run.
--  Pode rodar de novo sem problema (ele não apaga dados).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
--  TABELAS
-- ---------------------------------------------------------------------
create table if not exists public.projects (
  id              uuid primary key default gen_random_uuid(),
  client_name     text not null,
  profession      text,
  instagram       text,
  client_email    text unique,
  start_date      date not null default current_date,
  weeks           int  not null default 12,
  milestones      jsonb not null default '[]'::jsonb,
  briefing        jsonb not null default '{}'::jsonb,
  briefing_status text not null default 'pendente',   -- pendente | enviado
  strategy        jsonb not null default '{}'::jsonb,
  settings        jsonb not null default '{}'::jsonb,  -- foto, prints antes/depois, checklist de gravação
  archived        boolean not null default false,
  created_at      timestamptz not null default now()
);

create table if not exists public.profiles (
  id          uuid primary key references auth.users on delete cascade,
  email       text,
  name        text,
  role        text not null default 'client',          -- admin | client
  project_id  uuid references public.projects on delete set null,
  created_at  timestamptz not null default now()
);

create table if not exists public.posts (
  id             uuid primary key default gen_random_uuid(),
  project_id     uuid not null references public.projects on delete cascade,
  title          text not null default 'Novo conteúdo',
  format         text not null default 'reels',          -- reels | react | carrossel | caixinha | pessoal | post | stories
  line           text,                                   -- id da linha editorial
  date           date,
  status         text not null default 'ideia',          -- ideia | roteiro | gravado | edicao | aprovacao | ajuste | aprovado | agendado | publicado
  script         text,
  caption        text,
  notes          text,
  media          jsonb not null default '[]'::jsonb,     -- [{path, type}]
  video_link     text,                                   -- vídeo editado (Drive) para aprovação
  raw_link       text,                                   -- vídeo bruto enviado pelo cliente
  published_link text,
  versions       jsonb not null default '[]'::jsonb,
  recorded_at    timestamptz,
  approved_at    timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table if not exists public.comments (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects on delete cascade,
  post_id     uuid not null references public.posts on delete cascade,
  author_id   uuid references auth.users on delete set null,
  author_name text,
  slide       int,
  body        text not null,
  resolved    boolean not null default false,
  created_at  timestamptz not null default now()
);

create table if not exists public.results (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references public.projects on delete cascade,
  month        date not null,
  metrics      jsonb not null default '{}'::jsonb,
  summary      text,
  adjustments  jsonb not null default '[]'::jsonb,
  created_at   timestamptz not null default now(),
  unique (project_id, month)
);

create table if not exists public.wins (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references public.projects on delete cascade,
  author_id    uuid references auth.users on delete set null,
  author_name  text,
  body         text,
  image_path   text,
  created_at   timestamptz not null default now()
);

-- Fase 1: tarefas, tempos e modelo de 12 semanas
alter table public.posts add column if not exists kind      text not null default 'conteudo'; -- conteudo | tarefa
alter table public.posts add column if not exists owner     text not null default 'admin';    -- quem faz a tarefa: admin | client
alter table public.posts add column if not exists est_min   int;                              -- tempo estimado em minutos
alter table public.posts add column if not exists spent_min int not null default 0;           -- tempo real registrado no modo foco

create table if not exists public.workspace (
  id    int primary key default 1,
  data  jsonb not null default '{}'::jsonb,       -- horas por semana, tempos por tipo, modelo de 12 semanas
  constraint workspace_one_row check (id = 1)
);

-- Banco de referências: trends da semana e modelos fixos por formato
create table if not exists public.refs (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  kind        text not null default 'modelo',        -- trend | modelo | audio
  week        date,                                  -- segunda-feira da semana (trends)
  url         text not null default '',
  format      text not null default 'reels',
  title       text not null default '',
  hook        text not null default '',              -- gancho original
  recording   text not null default '',              -- como foi gravado
  editing     text not null default '',              -- como foi editado
  why         text not null default '',              -- por que funciona
  views       bigint,
  cover       text,                                  -- capa (imagem pequena)
  clients     uuid[] not null default '{}'           -- vazio = serve para todos
);
-- Estúdio: métricas, rascunhos da busca automática, adaptações por cliente
alter table public.refs add column if not exists handle   text not null default '';
alter table public.refs add column if not exists likes    bigint;
alter table public.refs add column if not exists comments bigint;
alter table public.refs add column if not exists status   text not null default 'ok';   -- ok | rascunho
alter table public.refs add column if not exists source   text not null default '';     -- de onde a busca automática tirou
alter table public.refs add column if not exists adapt    jsonb not null default '{}'::jsonb; -- adaptação pronta por cliente
alter table public.refs add column if not exists day      date;                          -- referência do dia fixada
alter table public.refs add column if not exists extra    jsonb not null default '{}'::jsonb; -- idioma, compartilhamentos, duração, áudio, transcrição
-- modelo usado em cada conteúdo (cópia da referência + plano adaptado)
alter table public.posts add column if not exists ref jsonb;
-- campos próprios de cada formato (slides do carrossel, perguntas da caixinha, telas de stories...)
alter table public.posts add column if not exists parts jsonb not null default '{}'::jsonb;

create index if not exists posts_project_idx    on public.posts (project_id, date);
create index if not exists comments_post_idx    on public.comments (post_id);
create index if not exists results_project_idx  on public.results (project_id, month);
create index if not exists wins_project_idx     on public.wins (project_id, created_at);

-- ---------------------------------------------------------------------
--  FUNÇÕES DE PERMISSÃO
-- ---------------------------------------------------------------------
create or replace function public.is_admin() returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.my_project() returns uuid
language sql security definer stable set search_path = public as $$
  select project_id from public.profiles where id = auth.uid();
$$;

create or replace function public.can_access(p uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select public.is_admin() or (p is not null and p = public.my_project());
$$;

-- ---------------------------------------------------------------------
--  CADASTRO: a 1ª conta criada vira a do Ian (admin).
--  Depois disso, só entra quem tiver o e-mail cadastrado em um projeto.
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_project uuid;
begin
  if not exists (select 1 from public.profiles where role = 'admin') then
    insert into public.profiles (id, email, role) values (new.id, new.email, 'admin');
    return new;
  end if;

  select id into v_project from public.projects
   where lower(client_email) = lower(new.email) limit 1;

  if v_project is null then
    raise exception 'EMAIL_NAO_CADASTRADO';
  end if;

  insert into public.profiles (id, email, role, project_id)
  values (new.id, new.email, 'client', v_project);
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Se o Ian trocar o e-mail do cliente num projeto, quem já tinha conta continua ligado.
-- Se um cliente já tinha conta antes do projeto existir, liga automaticamente:
create or replace function public.link_existing_client() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.client_email is not null then
    update public.profiles p set project_id = new.id
     where p.role = 'client' and p.project_id is null
       and lower(p.email) = lower(new.client_email);
  end if;
  return new;
end $$;

drop trigger if exists on_project_email on public.projects;
create trigger on_project_email
  after insert or update of client_email on public.projects
  for each row execute function public.link_existing_client();

-- ---------------------------------------------------------------------
--  AÇÕES DO CLIENTE (ele não edita o conteúdo, só age sobre ele)
-- ---------------------------------------------------------------------
create or replace function public.submit_briefing(p_project uuid, p_data jsonb, p_final boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.can_access(p_project) then raise exception 'SEM_ACESSO'; end if;
  update public.projects
     set briefing = p_data,
         briefing_status = case when p_final then 'enviado' else briefing_status end
   where id = p_project;
end $$;

create or replace function public.post_action(p_post uuid, p_action text, p_link text default null)
returns public.posts language plpgsql security definer set search_path = public as $$
declare
  v public.posts;
begin
  select * into v from public.posts where id = p_post;
  if v.id is null or not public.can_access(v.project_id) then raise exception 'SEM_ACESSO'; end if;

  if p_action = 'gravado' then
    update public.posts set status = 'gravado', raw_link = coalesce(nullif(p_link, ''), raw_link),
           recorded_at = now(), updated_at = now() where id = p_post returning * into v;
  elsif p_action = 'aprovar' then
    update public.posts set status = 'aprovado', approved_at = now(), updated_at = now()
     where id = p_post returning * into v;
  elsif p_action = 'ajuste' then
    update public.posts set status = 'ajuste', updated_at = now() where id = p_post returning * into v;
  elsif p_action = 'concluir' and v.kind = 'tarefa' and v.owner = 'client' then
    update public.posts set status = 'aprovado',
           parts = case when coalesce(p_link, '') = '' then parts else coalesce(parts, '{}'::jsonb) || jsonb_build_object('resposta', left(p_link, 4000)) end,
           updated_at = now() where id = p_post returning * into v;
  elsif p_action = 'check' and v.kind = 'tarefa' and v.owner = 'client' and p_link ~ '^[0-9]{1,3}$'
        and jsonb_typeof(v.parts -> 'checklist' -> p_link::int) = 'object' then
    update public.posts set parts = jsonb_set(parts, array['checklist', p_link, 'ok'],
           to_jsonb(not coalesce((parts -> 'checklist' -> p_link::int ->> 'ok')::boolean, false))),
           updated_at = now() where id = p_post returning * into v;
  else
    raise exception 'ACAO_INVALIDA';
  end if;
  return v;
end $$;

-- ---------------------------------------------------------------------
--  SEGURANÇA (RLS): cada cliente só enxerga o próprio projeto
-- ---------------------------------------------------------------------
alter table public.projects enable row level security;
alter table public.profiles enable row level security;
alter table public.posts    enable row level security;
alter table public.refs     enable row level security;
alter table public.comments enable row level security;
alter table public.results  enable row level security;
alter table public.wins     enable row level security;
alter table public.workspace enable row level security;

drop policy if exists "workspace_admin" on public.workspace;
create policy "workspace_admin" on public.workspace for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "projects_select" on public.projects;
drop policy if exists "projects_admin"  on public.projects;
create policy "projects_select" on public.projects for select to authenticated using (public.can_access(id));
create policy "projects_admin"  on public.projects for all    to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "profiles_select" on public.profiles;
drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_select" on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());

drop policy if exists "posts_select" on public.posts;
drop policy if exists "posts_admin"  on public.posts;
create policy "posts_select" on public.posts for select to authenticated using (public.can_access(project_id));
create policy "posts_admin"  on public.posts for all    to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "refs_admin" on public.refs;
create policy "refs_admin" on public.refs for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "comments_select" on public.comments;
drop policy if exists "comments_insert" on public.comments;
drop policy if exists "comments_update" on public.comments;
drop policy if exists "comments_delete" on public.comments;
create policy "comments_select" on public.comments for select to authenticated using (public.can_access(project_id));
create policy "comments_insert" on public.comments for insert to authenticated with check (public.can_access(project_id) and author_id = auth.uid());
create policy "comments_update" on public.comments for update to authenticated using (public.is_admin() or author_id = auth.uid()) with check (public.is_admin() or author_id = auth.uid());
create policy "comments_delete" on public.comments for delete to authenticated using (public.is_admin() or author_id = auth.uid());

drop policy if exists "results_select" on public.results;
drop policy if exists "results_admin"  on public.results;
create policy "results_select" on public.results for select to authenticated using (public.can_access(project_id));
create policy "results_admin"  on public.results for all    to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "wins_select" on public.wins;
drop policy if exists "wins_insert" on public.wins;
drop policy if exists "wins_delete" on public.wins;
drop policy if exists "wins_update" on public.wins;
create policy "wins_select" on public.wins for select to authenticated using (public.can_access(project_id));
create policy "wins_insert" on public.wins for insert to authenticated with check (public.can_access(project_id) and author_id = auth.uid());
create policy "wins_delete" on public.wins for delete to authenticated using (public.is_admin() or author_id = auth.uid());
create policy "wins_update" on public.wins for update to authenticated using (public.is_admin() or author_id = auth.uid()) with check (public.is_admin() or author_id = auth.uid());

-- ---------------------------------------------------------------------
--  ARQUIVOS (logo, fotos, artes para aprovação, prints de vitórias)
--  Cada arquivo fica numa pasta com o id do projeto.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('arquivos', 'arquivos', false, 52428800)
on conflict (id) do nothing;

drop policy if exists "arquivos_ler"    on storage.objects;
drop policy if exists "arquivos_enviar" on storage.objects;
drop policy if exists "arquivos_apagar" on storage.objects;
create policy "arquivos_ler" on storage.objects for select to authenticated
  using (bucket_id = 'arquivos' and public.can_access(((storage.foldername(name))[1])::uuid));
create policy "arquivos_enviar" on storage.objects for insert to authenticated
  with check (bucket_id = 'arquivos' and public.can_access(((storage.foldername(name))[1])::uuid));
create policy "arquivos_apagar" on storage.objects for delete to authenticated
  using (bucket_id = 'arquivos' and (public.is_admin() or owner = auth.uid()));

-- ---------------------------------------------------------------------
--  CLIENTES ATUAIS
--  Só entram se ainda não existir nenhum cliente cadastrado.
--  A semana 1 começa na segunda-feira desta semana. Dá para mudar
--  a data de início e o e-mail de cada uma em Configurações do cliente.
-- ---------------------------------------------------------------------
insert into public.projects (client_name, profession, start_date, settings)
select v.client_name, v.profession, date_trunc('week', current_date)::date, v.settings::jsonb
from (values
  ('Dra. Fáthima Oliveira', 'Fonoaudióloga',
   '{"schedule":[{"d":1,"format":"reels"},{"d":2,"format":"caixinha"},{"d":3,"format":"carrossel"},{"d":4,"format":"post"},{"d":5,"format":"reels"}],"rules":"Registro de uma fonoaudióloga com mais de 24 anos de experiência: leve, acolhedor e seguro, sem palavras informais demais.\nNunca soar como cartilha ou conteúdo de instituto.\nA escrita nunca pode soar como acusação à mãe, e o gancho não pode fazer a mãe sentir vergonha de curtir o post.\nQuanto mais tangível e com identificação para as mães, melhor. Use \"seu filho\" quando fizer sentido."}'),
  ('Tissiana Ramos', 'Nutricionista',
   '{"schedule":[{"d":2,"format":"reels"},{"d":4,"format":"reels"}]}')
) as v(client_name, profession, settings)
where not exists (select 1 from public.projects);

-- Pronto. Agora volte para o guia, passo 4.
