-- Real — estrutura base do banco (Supabase / PostgreSQL)
--
-- Princípios:
--  * Cada família só enxerga os próprios dados: toda tabela tem RLS ligado e as
--    políticas conferem a família do usuário logado (auth.uid()).
--  * Famílias, membros e convites só mudam por funções (RPC) que conferem as
--    regras aprovadas; não há política de escrita direta nessas tabelas.
--  * O administrador da plataforma vê quem usa o app e quando, mas não tem
--    política de leitura nos dados financeiros (entries, family_state).
--  * Quem não está logado (anon) não acessa nada.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- tabelas

create table public.platform_admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create table public.families (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (length(btrim(name)) between 1 and 80),
  status     text not null default 'ativa' check (status in ('ativa', 'suspensa')),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null
);

create table public.members (
  family_id  uuid not null references public.families (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  email      text not null,
  name       text not null default '',
  role       text not null check (role in ('titular', 'editor', 'leitura')),
  created_at timestamptz not null default now(),
  primary key (family_id, user_id),
  unique (user_id),   -- um e-mail pertence a uma única família
  unique (email)
);

create table public.platform_invites (
  id          uuid primary key default gen_random_uuid(),
  email       text not null check (email = lower(btrim(email))),
  status      text not null default 'pendente' check (status in ('pendente', 'aceito', 'cancelado')),
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '7 days',
  created_by  uuid references auth.users (id) on delete set null,
  family_id   uuid references public.families (id) on delete set null
);
create unique index platform_invites_pendente on public.platform_invites (email) where status = 'pendente';

create table public.family_invites (
  id          uuid primary key default gen_random_uuid(),
  family_id   uuid not null references public.families (id) on delete cascade,
  email       text not null check (email = lower(btrim(email))),
  role        text not null check (role in ('titular', 'editor', 'leitura')),
  status      text not null default 'pendente' check (status in ('pendente', 'aceito', 'cancelado')),
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '7 days',
  created_by  uuid references auth.users (id) on delete set null
);
create unique index family_invites_pendente on public.family_invites (email) where status = 'pendente';

-- Configuração da família (categorias, receitas, cartões, instituições, programados,
-- despesas anuais, preferências). Um documento por família, com versão para que
-- dois membros salvando ao mesmo tempo não apaguem o trabalho um do outro.
create table public.family_state (
  family_id  uuid primary key references public.families (id) on delete cascade,
  doc        jsonb not null default '{}'::jsonb,
  version    integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

-- Registros financeiros (o "extrato" do motor). O id é o mesmo identificador
-- determinístico do motor (ex.: virada, parcela, programado do mês): se dois
-- aparelhos gerarem o mesmo evento automático, a chave primária impede a duplicação.
create table public.entries (
  family_id  uuid not null references public.families (id) on delete cascade,
  id         text not null check (length(id) between 1 and 200),
  t          text not null check (t in ('buy', 'est', 'rec', 'fat', 'vir', 'tr', 'adj', 'rini', 'bini', 'fini', 'xr')),
  dt         date not null,
  data       jsonb not null,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (family_id, id)
);
create index entries_family_dt on public.entries (family_id, dt);

-- Registros de acesso (data e hora de cada entrada/abertura do app).
-- Guardados por 45 dias no piloto (ver purge_access_log).
create table public.access_log (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  family_id  uuid references public.families (id) on delete cascade,
  at         timestamptz not null default now()
);
create index access_log_at on public.access_log (at);

-- IPCA (dado público do IBGE): todos os usuários logados leem; só o servidor grava.
create table public.ipca (
  item  text not null,
  month date not null check (extract(day from month) = 1),
  value numeric(10, 4) not null,
  primary key (item, month)
);

-- ------------------------------------------------- funções auxiliares (RLS)
-- SECURITY DEFINER com search_path vazio: leem members sem cair em recursão de RLS.

create function public.my_family() returns uuid
language sql stable security definer set search_path = '' as $$
  select m.family_id from public.members m where m.user_id = auth.uid()
$$;

create function public.my_role(fid uuid) returns text
language sql stable security definer set search_path = '' as $$
  select m.role from public.members m
  join public.families f on f.id = m.family_id
  where m.user_id = auth.uid() and m.family_id = fid and f.status = 'ativa'
$$;

create function public.is_platform_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_admins a where a.user_id = auth.uid())
$$;

create function public.can_read(fid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.my_role(fid) is not null
$$;

create function public.can_write(fid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.my_role(fid) in ('titular', 'editor'), false)
$$;

create function public.jwt_email() returns text
language sql stable set search_path = '' as $$
  select lower(btrim(coalesce(auth.jwt() ->> 'email', '')))
$$;

-- ------------------------------------------------------------------- RLS

alter table public.platform_admins  enable row level security;
alter table public.families         enable row level security;
alter table public.members          enable row level security;
alter table public.platform_invites enable row level security;
alter table public.family_invites   enable row level security;
alter table public.family_state     enable row level security;
alter table public.entries          enable row level security;
alter table public.access_log       enable row level security;
alter table public.ipca             enable row level security;

-- ninguém sem login; tudo que não estiver liberado abaixo fica negado
revoke all on all tables in schema public from anon;
revoke all on all tables in schema public from authenticated;
revoke all on all sequences in schema public from anon, authenticated;

grant select on public.platform_admins, public.families, public.members,
  public.platform_invites, public.family_invites, public.family_state,
  public.access_log, public.ipca to authenticated;
grant select, insert, update, delete on public.entries to authenticated;

create policy "admin vê a si mesmo" on public.platform_admins
  for select to authenticated using (user_id = auth.uid());

-- a própria família (mesmo suspensa, para o app mostrar o aviso) e, para o
-- administrador da plataforma, nome e situação de todas
create policy "família própria ou admin" on public.families
  for select to authenticated
  using (id = public.my_family() or public.is_platform_admin());

create policy "membros da própria família ou admin" on public.members
  for select to authenticated
  using ((family_id = public.my_family() and public.can_read(family_id)) or public.is_platform_admin());

create policy "convites de família: só admin" on public.platform_invites
  for select to authenticated using (public.is_platform_admin());

create policy "convites de membros: titular da família" on public.family_invites
  for select to authenticated using (public.my_role(family_id) = 'titular');

create policy "configuração: membros ativos" on public.family_state
  for select to authenticated using (public.can_read(family_id));

create policy "registros: ler" on public.entries
  for select to authenticated using (public.can_read(family_id));
create policy "registros: incluir" on public.entries
  for insert to authenticated
  with check (public.can_write(family_id) and created_by = auth.uid());
create policy "registros: alterar" on public.entries
  for update to authenticated
  using (public.can_write(family_id)) with check (public.can_write(family_id));
create policy "registros: excluir" on public.entries
  for delete to authenticated using (public.can_write(family_id));

-- trocar a família ou o autor de um registro existente nunca é permitido
create function public.entries_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.family_id <> old.family_id or new.id <> old.id
     or new.created_by is distinct from old.created_by then
    raise exception 'Não é permitido mudar a família, o identificador ou o autor de um registro.';
  end if;
  return new;
end $$;
create trigger entries_guard before update on public.entries
  for each row execute function public.entries_guard();

create policy "acessos: só admin" on public.access_log
  for select to authenticated using (public.is_platform_admin());

create policy "ipca: leitura" on public.ipca
  for select to authenticated using (true);

-- ------------------------------------------------------------- funções (RPC)

-- erros com mensagem em português, código P0001
create function public.fail(msg text) returns void
language plpgsql as $$ begin raise exception '%', msg; end $$;

create function public.email_ok(e text) returns boolean
language sql immutable as $$
  select e ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$'
$$;

-- ---- administrador da plataforma

create function public.admin_invite_family(p_email text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare e text := lower(btrim(coalesce(p_email, ''))); new_id uuid;
begin
  if not public.is_platform_admin() then perform public.fail('Somente o administrador da plataforma.'); end if;
  if not public.email_ok(e) then perform public.fail('Informe um e-mail válido.'); end if;
  if exists (select 1 from public.members where email = e) then
    perform public.fail('Este e-mail já pertence a uma família do Real.'); end if;
  if exists (select 1 from public.platform_invites where email = e and status = 'pendente')
     or exists (select 1 from public.family_invites where email = e and status = 'pendente') then
    perform public.fail('Já existe um convite pendente para este e-mail.'); end if;
  insert into public.platform_invites (email, created_by) values (e, auth.uid()) returning id into new_id;
  return new_id;
end $$;

create function public.admin_resend_invite(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then perform public.fail('Somente o administrador da plataforma.'); end if;
  update public.platform_invites set expires_at = now() + interval '7 days'
   where id = p_id and status = 'pendente';
  if not found then perform public.fail('Convite não encontrado.'); end if;
end $$;

create function public.admin_cancel_invite(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then perform public.fail('Somente o administrador da plataforma.'); end if;
  update public.platform_invites set status = 'cancelado' where id = p_id and status = 'pendente';
  if not found then perform public.fail('Convite não encontrado.'); end if;
end $$;

create function public.admin_set_family_status(p_family uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then perform public.fail('Somente o administrador da plataforma.'); end if;
  if p_status not in ('ativa', 'suspensa') then perform public.fail('Situação inválida.'); end if;
  if p_family = public.my_family() then
    perform public.fail('Você não pode suspender a própria família: perderia o acesso ao app e à administração.'); end if;
  update public.families set status = p_status where id = p_family;
  if not found then perform public.fail('Família não encontrada.'); end if;
end $$;

-- apaga a família e, em cascata, membros, configuração, registros e acessos.
-- As contas de login (auth.users) são removidas pela função do servidor que chama esta.
create function public.admin_delete_family(p_family uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then perform public.fail('Somente o administrador da plataforma.'); end if;
  if p_family = public.my_family() then perform public.fail('Você não pode excluir a própria família por aqui.'); end if;
  delete from public.families where id = p_family;
  if not found then perform public.fail('Família não encontrada.'); end if;
end $$;

-- regra comum: não remover a si mesmo nem o último titular
create function public.remove_member_core(p_family uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r text;
begin
  if p_user = auth.uid() then perform public.fail('Você não pode remover a si mesmo.'); end if;
  select role into r from public.members where family_id = p_family and user_id = p_user;
  if r is null then perform public.fail('Membro não encontrado.'); end if;
  if r = 'titular' and (select count(*) from public.members where family_id = p_family and role = 'titular') <= 1 then
    perform public.fail('A família precisa de pelo menos um titular.'); end if;
  delete from public.members where family_id = p_family and user_id = p_user;
end $$;

create function public.admin_remove_member(p_family uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then perform public.fail('Somente o administrador da plataforma.'); end if;
  perform public.remove_member_core(p_family, p_user);
end $$;

-- ---- quem recebeu o convite do administrador cria a família

create function public.accept_platform_invite(p_family_name text, p_name text default '') returns uuid
language plpgsql security definer set search_path = '' as $$
declare e text := public.jwt_email(); inv record; fid uuid;
begin
  if auth.uid() is null then perform public.fail('Entre na sua conta.'); end if;
  if exists (select 1 from public.members where user_id = auth.uid()) then
    perform public.fail('Sua conta já pertence a uma família.'); end if;
  select * into inv from public.platform_invites where email = e and status = 'pendente' for update;
  if inv.id is null then perform public.fail('Convite não encontrado.'); end if;
  if inv.expires_at < now() then perform public.fail('Convite expirado: peça ao administrador para reenviar.'); end if;
  insert into public.families (name, created_by) values (coalesce(nullif(btrim(p_family_name), ''), 'Minha família'), auth.uid())
    returning id into fid;
  insert into public.members (family_id, user_id, email, name, role) values (fid, auth.uid(), e, coalesce(p_name, ''), 'titular');
  insert into public.family_state (family_id, updated_by) values (fid, auth.uid());
  update public.platform_invites set status = 'aceito', family_id = fid where id = inv.id;
  return fid;
end $$;

-- ---- titular gerencia os membros

create function public.invite_member(p_email text, p_role text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare e text := lower(btrim(coalesce(p_email, ''))); fid uuid := public.my_family(); new_id uuid;
begin
  if public.my_role(fid) is distinct from 'titular' then perform public.fail('Somente o titular convida membros.'); end if;
  if p_role not in ('titular', 'editor', 'leitura') then perform public.fail('Papel inválido.'); end if;
  if not public.email_ok(e) then perform public.fail('Informe um e-mail válido.'); end if;
  if exists (select 1 from public.members where email = e) then
    perform public.fail('Este e-mail já pertence a uma família do Real.'); end if;
  if exists (select 1 from public.platform_invites where email = e and status = 'pendente')
     or exists (select 1 from public.family_invites where email = e and status = 'pendente') then
    perform public.fail('Já existe um convite pendente para este e-mail.'); end if;
  insert into public.family_invites (family_id, email, role, created_by) values (fid, e, p_role, auth.uid())
    returning id into new_id;
  return new_id;
end $$;

create function public.cancel_member_invite(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.family_invites set status = 'cancelado'
   where id = p_id and status = 'pendente' and public.my_role(family_id) = 'titular';
  if not found then perform public.fail('Convite não encontrado.'); end if;
end $$;

create function public.accept_member_invite(p_name text default '') returns uuid
language plpgsql security definer set search_path = '' as $$
declare e text := public.jwt_email(); inv record;
begin
  if auth.uid() is null then perform public.fail('Entre na sua conta.'); end if;
  if exists (select 1 from public.members where user_id = auth.uid()) then
    perform public.fail('Sua conta já pertence a uma família.'); end if;
  select * into inv from public.family_invites where email = e and status = 'pendente' for update;
  if inv.id is null then perform public.fail('Convite não encontrado.'); end if;
  if inv.expires_at < now() then perform public.fail('Convite expirado: peça ao titular para convidar de novo.'); end if;
  if not exists (select 1 from public.families where id = inv.family_id and status = 'ativa') then
    perform public.fail('O acesso desta família está suspenso. Fale com o administrador do Real.'); end if;
  insert into public.members (family_id, user_id, email, name, role) values (inv.family_id, auth.uid(), e, coalesce(p_name, ''), inv.role);
  update public.family_invites set status = 'aceito' where id = inv.id;
  return inv.family_id;
end $$;

create function public.set_member_role(p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
declare fid uuid := public.my_family(); r text;
begin
  if public.my_role(fid) is distinct from 'titular' then perform public.fail('Somente o titular muda papéis.'); end if;
  if p_role not in ('titular', 'editor', 'leitura') then perform public.fail('Papel inválido.'); end if;
  select role into r from public.members where family_id = fid and user_id = p_user;
  if r is null then perform public.fail('Membro não encontrado.'); end if;
  if p_user = auth.uid() and p_role <> 'titular' then
    perform public.fail('Para deixar de ser titular, peça a outro titular que mude o seu papel.'); end if;
  if r = 'titular' and p_role <> 'titular'
     and (select count(*) from public.members where family_id = fid and role = 'titular') <= 1 then
    perform public.fail('A família precisa de pelo menos um titular. Promova outro membro antes.'); end if;
  update public.members set role = p_role where family_id = fid and user_id = p_user;
end $$;

create function public.remove_member(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare fid uuid := public.my_family();
begin
  if public.my_role(fid) is distinct from 'titular' then perform public.fail('Somente o titular remove membros.'); end if;
  perform public.remove_member_core(fid, p_user);
end $$;

-- ---- configuração com controle de versão (dois membros salvando ao mesmo tempo)

create function public.save_state(p_doc jsonb, p_version integer) returns integer
language plpgsql security definer set search_path = '' as $$
declare fid uuid := public.my_family(); v integer;
begin
  if not public.can_write(fid) then perform public.fail('Sem permissão para alterar os dados desta família.'); end if;
  update public.family_state set doc = p_doc, version = version + 1, updated_at = now(), updated_by = auth.uid()
   where family_id = fid and version = p_version
   returning version into v;
  if v is null then
    perform public.fail('Outro membro salvou alterações antes de você. Os dados foram recarregados: confira e salve de novo.');
  end if;
  return v;
end $$;

-- ---- registros de acesso

create function public.log_access() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return; end if;
  insert into public.access_log (user_id, family_id) values (auth.uid(), public.my_family());
end $$;

create function public.purge_access_log() returns integer
language sql security definer set search_path = '' as $$
  with d as (delete from public.access_log where at < now() - interval '45 days' returning 1)
  select count(*)::integer from d
$$;

-- ---- relatório para a planilha "real app": só nome, e-mail, família, papel,
-- situação e data/hora. Nenhum dado financeiro, nenhum IP.

create function public.report_users()
returns table (nome text, email text, familia text, papel text, situacao text, ultimo_acesso timestamptz, acessos_45d bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (public.is_platform_admin() or coalesce(auth.jwt() ->> 'role', '') = 'service_role') then
    perform public.fail('Somente o administrador da plataforma.'); end if;
  return query
    select m.name, m.email, f.name, initcap(m.role), case f.status when 'ativa' then 'Ativo' else 'Suspenso' end,
           max(a.at), count(a.id)
      from public.members m join public.families f on f.id = m.family_id
      left join public.access_log a on a.user_id = m.user_id and a.at >= now() - interval '45 days'
     group by m.name, m.email, f.name, m.role, f.status
    union all
    select '—', i.email, '(nova família)', 'Titular',
           case when i.expires_at < now() then 'Convite expirado' else 'Convite pendente' end, null, 0
      from public.platform_invites i where i.status = 'pendente'
    union all
    select '—', i.email, f.name, initcap(i.role),
           case when i.expires_at < now() then 'Convite expirado' else 'Convite pendente' end, null, 0
      from public.family_invites i join public.families f on f.id = i.family_id where i.status = 'pendente';
end $$;

create function public.report_accesses()
returns table (data_hora timestamptz, nome text, email text, familia text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (public.is_platform_admin() or coalesce(auth.jwt() ->> 'role', '') = 'service_role') then
    perform public.fail('Somente o administrador da plataforma.'); end if;
  return query
    select a.at, coalesce(m.name, ''), coalesce(m.email, u.email::text), coalesce(f.name, '(família excluída)')
      from public.access_log a
      left join public.members m on m.user_id = a.user_id
      left join public.families f on f.id = a.family_id
      left join auth.users u on u.id = a.user_id
     where a.at >= now() - interval '45 days'
     order by a.at desc;
end $$;

-- --------------------------------------------- permissões de execução

revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.my_family(), public.my_role(uuid), public.is_platform_admin(), public.can_read(uuid),
  public.can_write(uuid), public.jwt_email(), public.email_ok(text),
  public.admin_invite_family(text), public.admin_resend_invite(uuid), public.admin_cancel_invite(uuid),
  public.admin_set_family_status(uuid, text), public.admin_delete_family(uuid), public.admin_remove_member(uuid, uuid),
  public.accept_platform_invite(text, text), public.invite_member(text, text), public.cancel_member_invite(uuid),
  public.accept_member_invite(text), public.set_member_role(uuid, text), public.remove_member(uuid),
  public.save_state(jsonb, integer), public.log_access(), public.report_users(), public.report_accesses()
  to authenticated;
-- remove_member_core e purge_access_log não são chamáveis pelo app
revoke execute on function public.remove_member_core(uuid, uuid), public.purge_access_log() from authenticated;
grant execute on function public.purge_access_log(), public.report_users(), public.report_accesses() to service_role;

-- limpeza diária dos acessos com mais de 45 dias (pg_cron existe no Supabase)
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('real-purge-access-log', '17 3 * * *', 'select public.purge_access_log()');
  end if;
end $$;
