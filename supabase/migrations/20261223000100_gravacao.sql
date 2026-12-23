-- Real — gravação pelo app (etapa 2)
--
--  * entries.seq guarda a ordem em que os registros entraram no extrato.
--  * family_state.rev conta qualquer mudança (configuração ou registros): o app
--    compara esse número para saber se outro membro mudou algo e recarregar.
--  * save_family grava configuração e registros numa única transação.
--    - Com configuração (p_doc): só grava se p_version for a versão atual;
--      senão avisa que outro membro salvou antes (nada é gravado).
--    - Só registros (p_doc nulo): grava sem conferir a versão. Assim dois membros
--      lançando ao mesmo tempo não perdem nada; eventos automáticos repetidos
--      (mesmo id) não duplicam.

alter table public.entries add column seq bigint not null default 0;
alter table public.family_state add column rev bigint not null default 1;

create function public.save_family(p_doc jsonb, p_version integer, p_upserts jsonb, p_deletes text[])
returns table (version integer, rev bigint)
language plpgsql security definer set search_path = '' as $$
declare
  fid uuid := public.my_family();
  v integer;
  r bigint;
  e jsonb;
begin
  if not public.can_write(fid) then perform public.fail('Sem permissão para alterar os dados desta família.'); end if;
  if p_upserts is not null and jsonb_typeof(p_upserts) <> 'array' then perform public.fail('Registros inválidos.'); end if;
  if coalesce(jsonb_array_length(p_upserts), 0) > 2000 or coalesce(array_length(p_deletes, 1), 0) > 2000 then
    perform public.fail('Alterações demais de uma vez.'); end if;

  if p_doc is not null then
    update public.family_state s
       set doc = p_doc, version = s.version + 1, rev = s.rev + 1, updated_at = now(), updated_by = auth.uid()
     where s.family_id = fid and s.version = p_version
     returning s.version, s.rev into v, r;
    if v is null then
      perform public.fail('Outro membro salvou alterações antes de você. Os dados foram recarregados: confira e salve de novo.');
    end if;
  end if;

  for e in select * from jsonb_array_elements(coalesce(p_upserts, '[]'::jsonb)) loop
    if jsonb_typeof(e -> 'data') <> 'object' or (e ->> 'id') is null then perform public.fail('Registro inválido.'); end if;
    insert into public.entries as x (family_id, id, t, dt, data, seq, created_by)
    values (fid, e ->> 'id', e -> 'data' ->> 't', (e -> 'data' ->> 'dt')::date, e -> 'data', coalesce((e ->> 'seq')::bigint, 0), auth.uid())
    on conflict (family_id, id) do update
      set t = excluded.t, dt = excluded.dt, data = excluded.data
      where x.data is distinct from excluded.data;
  end loop;

  if p_deletes is not null then
    delete from public.entries x where x.family_id = fid and x.id = any (p_deletes);
  end if;

  if v is null then
    update public.family_state s set rev = s.rev + 1 where s.family_id = fid
      returning s.version, s.rev into v, r;
  end if;
  return query select v, r;
end $$;

-- quem sou eu: família, papel e se sou administrador da plataforma
create function public.whoami()
returns table (family_id uuid, family_name text, family_status text, role text, is_admin boolean, email text, name text)
language sql stable security definer set search_path = '' as $$
  select f.id, f.name, f.status, m.role, public.is_platform_admin(), coalesce(m.email, public.jwt_email()), coalesce(m.name, '')
    from (select 1) one
    left join public.members m on m.user_id = auth.uid()
    left join public.families f on f.id = m.family_id
$$;

-- convite pendente para o e-mail de quem entrou (para a tela de boas-vindas)
create function public.my_invite()
returns table (kind text, family_name text, role text, expired boolean)
language sql stable security definer set search_path = '' as $$
  select 'familia', null::text, 'titular', i.expires_at < now()
    from public.platform_invites i where i.email = public.jwt_email() and i.status = 'pendente'
  union all
  select 'membro', f.name, i.role, i.expires_at < now()
    from public.family_invites i join public.families f on f.id = i.family_id
   where i.email = public.jwt_email() and i.status = 'pendente'
$$;

revoke execute on function public.save_family(jsonb, integer, jsonb, text[]), public.whoami(), public.my_invite() from public, anon;
grant execute on function public.save_family(jsonb, integer, jsonb, text[]), public.whoami(), public.my_invite() to authenticated;

-- a função antiga só de configuração também passa a contar a mudança
create or replace function public.save_state(p_doc jsonb, p_version integer) returns integer
language plpgsql security definer set search_path = '' as $$
declare v integer;
begin
  select s.version into v from public.save_family(p_doc, p_version, null, null) s;
  return v;
end $$;

-- o administrador vê os convites pendentes de membros (e-mail e papel; nada financeiro)
drop policy "convites de membros: titular da família" on public.family_invites;
create policy "convites de membros: titular da família ou admin" on public.family_invites
  for select to authenticated using (public.my_role(family_id) = 'titular' or public.is_platform_admin());

-- a área de administração exige a verificação em duas etapas (Google Authenticator):
-- sem ela, o administrador é tratado como um membro comum da própria família
create or replace function public.is_platform_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_admins a where a.user_id = auth.uid())
     and coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
$$;

-- whoami diz se a pessoa é administradora mesmo antes da verificação, para o app pedir o código
create or replace function public.whoami()
returns table (family_id uuid, family_name text, family_status text, role text, is_admin boolean, email text, name text)
language sql stable security definer set search_path = '' as $$
  select f.id, f.name, f.status, m.role,
         exists (select 1 from public.platform_admins a where a.user_id = auth.uid()),
         coalesce(m.email, public.jwt_email()), coalesce(m.name, '')
    from (select 1) one
    left join public.members m on m.user_id = auth.uid()
    left join public.families f on f.id = m.family_id
$$;
