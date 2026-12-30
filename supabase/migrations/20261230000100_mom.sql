-- MOM: o administrador manda gastos do cartão adicional para um link fixo; quem abre o link
-- (sem login) escolhe até 3 categorias por gasto e, se faltar saldo, cobre com as reservas das
-- categorias do formulário. O administrador extrai as respostas no app.
--
-- Segurança:
-- - a tabela não é lida nem gravada direto por ninguém do app (sem políticas de RLS);
-- - o administrador (com verificação em duas etapas) usa mom_admin_get / mom_admin_set, só na própria família;
-- - o link usa um código longo e aleatório (256 bits); mom_ler e mom_responder só funcionam com o
--   link aberto e só mostram/gravam o que está no envio (gastos, nomes e saldos das categorias do formulário).

create table public.mom (
  family_id uuid primary key references public.families(id) on delete cascade,
  token text not null unique default (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')),
  aberto boolean not null default false,
  lote jsonb,
  resp jsonb,
  cov jsonb,
  respondido_em timestamptz,
  preenchido_dia date,
  updated_at timestamptz not null default now()
);
alter table public.mom enable row level security;
revoke all on table public.mom from public, anon, authenticated;

-- administrador: lê a situação do link da própria família (cria o link na primeira vez)
create function public.mom_admin_get()
returns table (token text, aberto boolean, lote_id text, resp jsonb, cov jsonb, preenchido_dia date, respondido_em timestamptz)
language plpgsql security definer set search_path = '' as $$
declare fid uuid := public.my_family();
begin
  if not public.is_platform_admin() or fid is null then raise exception 'Somente o administrador da plataforma usa o MOM.'; end if;
  insert into public.mom (family_id) values (fid) on conflict do nothing;
  return query select m.token, m.aberto, m.lote ->> 'id', m.resp, m.cov, m.preenchido_dia, m.respondido_em
    from public.mom m where m.family_id = fid;
end $$;

-- administrador: novo envio (p_lote) e/ou abre ou fecha o link (p_aberto)
create function public.mom_admin_set(p_lote jsonb, p_aberto boolean)
returns text
language plpgsql security definer set search_path = '' as $$
declare fid uuid := public.my_family(); t text;
begin
  if not public.is_platform_admin() or fid is null then raise exception 'Somente o administrador da plataforma usa o MOM.'; end if;
  if p_lote is not null then
    if coalesce(jsonb_typeof(p_lote -> 'its'), '') <> 'array' or coalesce(jsonb_typeof(p_lote -> 'cats'), '') <> 'array' or coalesce(p_lote ->> 'id', '') = '' then
      raise exception 'Envio inválido.';
    end if;
    if jsonb_array_length(p_lote -> 'its') > 300 or length(p_lote::text) > 200000 then raise exception 'Envio grande demais: mande no máximo 300 gastos por vez.'; end if;
  end if;
  insert into public.mom (family_id) values (fid) on conflict do nothing;
  update public.mom m set
      lote = coalesce(p_lote, m.lote),
      resp = case when p_lote is not null then null else m.resp end,
      cov = case when p_lote is not null then null else m.cov end,
      respondido_em = case when p_lote is not null then null else m.respondido_em end,
      preenchido_dia = case when p_lote is not null then null else m.preenchido_dia end,
      aberto = coalesce(p_aberto, m.aberto),
      updated_at = now()
    where m.family_id = fid
    returning m.token into t;
  return t;
end $$;

-- link público: o que a pessoa vê (nada além do envio, e só com o link aberto)
create function public.mom_ler(p_token text)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.mom;
begin
  if p_token is null or length(p_token) < 32 then return null; end if;
  select * into m from public.mom where token = p_token;
  if not found then return null; end if;
  if not m.aberto or m.lote is null then return jsonb_build_object('aberto', false); end if;
  return jsonb_build_object('aberto', true, 'lote', m.lote, 'respondido', m.resp is not null);
end $$;

-- link público: grava as escolhas (até 3 categorias por gasto, só as do formulário) e as coberturas
create function public.mom_responder(p_token text, p_lote_id text, p_resp jsonb, p_cov jsonb)
returns text
language plpgsql security definer set search_path = '' as $$
declare m public.mom; cats text[]; its text[]; k text; v jsonb; c text; par text[];
begin
  if p_token is null or length(p_token) < 32 then raise exception 'Link inválido.'; end if;
  select * into m from public.mom where token = p_token for update;
  if not found then raise exception 'Link inválido.'; end if;
  if not m.aberto or m.lote is null then raise exception 'Este formulário está fechado.'; end if;
  if m.lote ->> 'id' is distinct from p_lote_id then raise exception 'Os gastos deste formulário mudaram. Abra o link de novo.'; end if;
  if coalesce(jsonb_typeof(p_resp), '') <> 'object' or length(p_resp::text) > 100000 then raise exception 'Respostas inválidas.'; end if;
  select coalesce(array_agg(x ->> 'id'), '{}') into cats from jsonb_array_elements(m.lote -> 'cats') x;
  select coalesce(array_agg(x ->> 'id'), '{}') into its from jsonb_array_elements(m.lote -> 'its') x;
  for k, v in select * from jsonb_each(p_resp) loop
    if not (k = any(its)) or jsonb_typeof(v) <> 'array' or jsonb_array_length(v) > 3 then raise exception 'Respostas inválidas: no máximo 3 categorias por gasto.'; end if;
    for c in select jsonb_array_elements_text(v) loop
      if not (c = any(cats)) then raise exception 'Respostas inválidas: categoria fora do formulário.'; end if;
    end loop;
  end loop;
  if p_cov is not null then
    if coalesce(jsonb_typeof(p_cov), '') <> 'object' or length(p_cov::text) > 50000 then raise exception 'Coberturas inválidas.'; end if;
    for k, v in select * from jsonb_each(p_cov) loop
      par := string_to_array(k, '|');
      if array_length(par, 1) <> 2 or not (par[1] = any(cats)) or not (par[2] = any(cats)) or jsonb_typeof(v) <> 'number' or (v::text)::numeric <= 0 or (v::text)::numeric <> trunc((v::text)::numeric) then
        raise exception 'Coberturas inválidas.';
      end if;
    end loop;
  end if;
  update public.mom set resp = p_resp, cov = p_cov, respondido_em = now(),
      preenchido_dia = (now() at time zone 'America/Sao_Paulo')::date, updated_at = now()
    where family_id = m.family_id;
  return 'ok';
end $$;

revoke execute on function public.mom_admin_get(), public.mom_admin_set(jsonb, boolean),
  public.mom_ler(text), public.mom_responder(text, text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.mom_admin_get(), public.mom_admin_set(jsonb, boolean) to authenticated;
grant execute on function public.mom_ler(text), public.mom_responder(text, text, jsonb, jsonb) to anon, authenticated;
