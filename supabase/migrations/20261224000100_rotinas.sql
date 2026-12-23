-- Etapa 3: rotinas do servidor.
-- 1) Fila de contas de login a excluir (família excluída, membro removido, convite cancelado).
--    Quem apaga a conta é a função do servidor "limpar-contas", com a chave administrativa,
--    que fica só no cofre do Supabase. O banco decide QUEM pode ser apagado.
-- 2) Chave própria e revogável da planilha "real app" (só o resumo do hash fica guardado).
-- 3) IPCA do IBGE gravado pela função do servidor "ipca".

-- ------------------------------------------------ 1) contas a excluir

create table public.auth_cleanup (
  user_id   uuid primary key,          -- sem chave estrangeira: a linha sobrevive à exclusão da conta
  queued_at timestamptz not null default now()
);
alter table public.auth_cleanup enable row level security;   -- sem políticas: o app não vê nem altera
revoke all on public.auth_cleanup from anon, authenticated;

-- só entra na fila quem não é membro de nenhuma família nem administrador
create function public.queue_auth_cleanup(p_user uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.auth_cleanup (user_id)
  select p_user
   where p_user is not null
     and not exists (select 1 from public.members where user_id = p_user)
     and not exists (select 1 from public.platform_admins where user_id = p_user)
  on conflict do nothing
$$;

create function public.queue_auth_cleanup_email(p_email text) returns void
language sql security definer set search_path = '' as $$
  select public.queue_auth_cleanup(u.id) from auth.users u where lower(u.email) = lower(btrim(p_email))
$$;

create or replace function public.admin_cancel_invite(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare e text;
begin
  if not public.is_platform_admin() then perform public.fail('Somente o administrador da plataforma.'); end if;
  update public.platform_invites set status = 'cancelado' where id = p_id and status = 'pendente' returning email into e;
  if e is null then perform public.fail('Convite não encontrado.'); end if;
  perform public.queue_auth_cleanup_email(e);
end $$;

create or replace function public.cancel_member_invite(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare e text;
begin
  update public.family_invites set status = 'cancelado'
   where id = p_id and status = 'pendente' and public.my_role(family_id) = 'titular'
   returning email into e;
  if e is null then perform public.fail('Convite não encontrado.'); end if;
  perform public.queue_auth_cleanup_email(e);
end $$;

create or replace function public.admin_delete_family(p_family uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare ids uuid[]; emails text[];
begin
  if not public.is_platform_admin() then perform public.fail('Somente o administrador da plataforma.'); end if;
  if p_family = public.my_family() then perform public.fail('Você não pode excluir a própria família por aqui.'); end if;
  select array_agg(user_id) into ids from public.members where family_id = p_family;
  select array_agg(email) into emails from public.family_invites where family_id = p_family and status = 'pendente';
  delete from public.families where id = p_family;
  if not found then perform public.fail('Família não encontrada.'); end if;
  perform public.queue_auth_cleanup(u) from unnest(coalesce(ids, '{}')) u;
  perform public.queue_auth_cleanup_email(e) from unnest(coalesce(emails, '{}')) e;
end $$;

create or replace function public.remove_member_core(p_family uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r text;
begin
  if p_user = auth.uid() then perform public.fail('Você não pode remover a si mesmo.'); end if;
  select role into r from public.members where family_id = p_family and user_id = p_user;
  if r is null then perform public.fail('Membro não encontrado.'); end if;
  if r = 'titular' and (select count(*) from public.members where family_id = p_family and role = 'titular') <= 1 then
    perform public.fail('A família precisa de pelo menos um titular.'); end if;
  delete from public.members where family_id = p_family and user_id = p_user;
  perform public.queue_auth_cleanup(p_user);
end $$;

-- usadas só pela função do servidor (chave administrativa)
create function public.cleanup_pending() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select c.user_id from public.auth_cleanup c
   where not exists (select 1 from public.members m where m.user_id = c.user_id)
     and not exists (select 1 from public.platform_admins a where a.user_id = c.user_id)
   order by c.queued_at
   limit 200
$$;

create function public.cleanup_done(p_user uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.auth_cleanup where user_id = p_user
$$;

-- conta de login existente para um e-mail (para o envio do convite)
create function public.auth_user_by_email(p_email text)
returns table (id uuid, confirmed boolean, in_use boolean)
language sql stable security definer set search_path = '' as $$
  select u.id, u.email_confirmed_at is not null,
         exists (select 1 from public.members m where m.user_id = u.id)
         or exists (select 1 from public.platform_admins a where a.user_id = u.id)
    from auth.users u where lower(u.email) = lower(btrim(p_email))
$$;

-- ------------------------------------------------ 2) chave da planilha "real app"

create table public.report_keys (
  id          uuid primary key default gen_random_uuid(),
  key_hash    bytea not null unique,
  created_at  timestamptz not null default now(),
  created_by  uuid references auth.users (id) on delete set null,
  revoked_at  timestamptz,
  last_used   timestamptz
);
alter table public.report_keys enable row level security;   -- sem políticas
revoke all on public.report_keys from anon, authenticated;

-- gera uma chave nova (revogando a anterior) e a devolve UMA vez; o banco guarda só o hash
create function public.admin_new_report_key() returns text
language plpgsql security definer set search_path = '' as $$
declare k text;
begin
  if not public.is_platform_admin() then perform public.fail('Somente o administrador da plataforma.'); end if;
  update public.report_keys set revoked_at = now() where revoked_at is null;
  k := 'real_' || replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.report_keys (key_hash, created_by) values (sha256(convert_to(k, 'UTF8')), auth.uid());
  return k;
end $$;

create function public.admin_revoke_report_key() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then perform public.fail('Somente o administrador da plataforma.'); end if;
  update public.report_keys set revoked_at = now() where revoked_at is null;
end $$;

create function public.admin_report_key_status() returns table (ativa boolean, criada timestamptz, usada timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then perform public.fail('Somente o administrador da plataforma.'); end if;
  return query select true, k.created_at, k.last_used from public.report_keys k where k.revoked_at is null
    union all select false, null::timestamptz, null::timestamptz
     where not exists (select 1 from public.report_keys where revoked_at is null)
    limit 1;
end $$;

-- conteúdo do relatório, sem conferência de quem chama (não é chamável de fora)
create function public.report_users_data()
returns table (nome text, email text, familia text, papel text, situacao text, ultimo_acesso timestamptz, acessos_45d bigint)
language sql stable security definer set search_path = '' as $$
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
      from public.family_invites i join public.families f on f.id = i.family_id where i.status = 'pendente'
$$;

create function public.report_accesses_data()
returns table (data_hora timestamptz, nome text, email text, familia text)
language sql stable security definer set search_path = '' as $$
    select a.at, coalesce(m.name, ''), coalesce(m.email, u.email::text), coalesce(f.name, '(família excluída)')
      from public.access_log a
      left join public.members m on m.user_id = a.user_id
      left join public.families f on f.id = a.family_id
      left join auth.users u on u.id = a.user_id
     where a.at >= now() - interval '45 days'
     order by a.at desc
$$;

create or replace function public.report_users()
returns table (nome text, email text, familia text, papel text, situacao text, ultimo_acesso timestamptz, acessos_45d bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (public.is_platform_admin() or coalesce(auth.jwt() ->> 'role', '') = 'service_role') then
    perform public.fail('Somente o administrador da plataforma.'); end if;
  return query select * from public.report_users_data();
end $$;

create or replace function public.report_accesses()
returns table (data_hora timestamptz, nome text, email text, familia text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (public.is_platform_admin() or coalesce(auth.jwt() ->> 'role', '') = 'service_role') then
    perform public.fail('Somente o administrador da plataforma.'); end if;
  return query select * from public.report_accesses_data();
end $$;

-- o que a planilha lê, com a chave dela (chamada sem login, só com a chave pública do app)
create function public.report_by_key(p_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare kid uuid;
begin
  select id into kid from public.report_keys
   where revoked_at is null and key_hash = sha256(convert_to(coalesce(p_key, ''), 'UTF8'));
  if kid is null then perform public.fail('Chave da planilha inválida ou revogada.'); end if;
  update public.report_keys set last_used = now() where id = kid;
  return jsonb_build_object(
    'atualizado', now(),
    'usuarios', coalesce((select jsonb_agg(to_jsonb(u) order by u.familia, u.nome) from public.report_users_data() u), '[]'),
    'acessos',  coalesce((select jsonb_agg(to_jsonb(a) order by a.data_hora desc) from public.report_accesses_data() a), '[]'));
end $$;

-- ------------------------------------------------ 3) IPCA (variação mensal em %, por item do app)

create table public.ipca_fetch (
  id         int primary key default 1 check (id = 1),
  fetched_at timestamptz not null,
  last_month date,
  items      int not null default 0,
  ok         boolean not null,
  message    text not null default ''
);
alter table public.ipca_fetch enable row level security;
create policy "ipca_fetch: leitura" on public.ipca_fetch for select to authenticated using (true);
grant select on public.ipca_fetch to authenticated;

-- grava as variações baixadas do IBGE: [{"item":"geral","month":"2026-10-01","value":0.09}, ...]
create function public.ipca_store(p_rows jsonb, p_message text default '') returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  insert into public.ipca (item, month, value)
  select r->>'item', (r->>'month')::date, (r->>'value')::numeric
    from jsonb_array_elements(coalesce(p_rows, '[]')) r
  on conflict (item, month) do update set value = excluded.value
   where public.ipca.value is distinct from excluded.value;
  get diagnostics n = row_count;
  insert into public.ipca_fetch (id, fetched_at, last_month, items, ok, message)
  values (1, now(), (select max(month) from public.ipca where item = 'geral'),
          (select count(distinct item) from public.ipca), true, coalesce(p_message, ''))
  on conflict (id) do update set fetched_at = excluded.fetched_at, last_month = excluded.last_month,
    items = excluded.items, ok = true, message = excluded.message;
  return n;
end $$;

create function public.ipca_fetch_failed(p_message text) returns void
language sql security definer set search_path = '' as $$
  insert into public.ipca_fetch (id, fetched_at, ok, message) values (1, now(), false, left(coalesce(p_message, ''), 500))
  on conflict (id) do update set fetched_at = now(), ok = false, message = excluded.message
$$;

-- --------------------------------------------- permissões de execução

revoke execute on function
  public.queue_auth_cleanup(uuid), public.queue_auth_cleanup_email(text),
  public.cleanup_pending(), public.cleanup_done(uuid), public.auth_user_by_email(text),
  public.admin_new_report_key(), public.admin_revoke_report_key(), public.admin_report_key_status(),
  public.report_users_data(), public.report_accesses_data(), public.report_by_key(text),
  public.ipca_store(jsonb, text), public.ipca_fetch_failed(text)
from public, anon, authenticated;

grant execute on function public.admin_new_report_key(), public.admin_revoke_report_key(),
  public.admin_report_key_status() to authenticated;
grant execute on function public.report_by_key(text) to anon;
grant execute on function public.cleanup_pending(), public.cleanup_done(uuid), public.auth_user_by_email(text),
  public.ipca_store(jsonb, text), public.ipca_fetch_failed(text) to service_role;
