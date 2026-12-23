-- Etapa 4: agendamentos diários no Supabase hospedado.
-- O banco chama as funções do servidor "ipca" e "limpar-contas" (pg_cron + pg_net).
-- O endereço do projeto e a chave pública ficam no cofre do Supabase (Vault), gravados pela
-- publicação (scripts/publicar.sh); sem eles, nada é chamado.

create function public.chamar_funcao(p_nome text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare u text; k text;
begin
  if p_nome not in ('ipca', 'limpar-contas') then perform public.fail('Função não permitida.'); end if;
  begin
    select decrypted_secret into u from vault.decrypted_secrets where name = 'real_project_url';
    select decrypted_secret into k from vault.decrypted_secrets where name = 'real_anon_key';
  exception when others then
    return null;   -- sem cofre (banco de teste comum)
  end;
  if u is null or k is null then return null; end if;
  return net.http_post(
    url := rtrim(u, '/') || '/functions/v1/' || p_nome,
    headers := jsonb_build_object('Authorization', 'Bearer ' || k, 'Content-Type', 'application/json'),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000);
end $$;
revoke execute on function public.chamar_funcao(text) from public, anon, authenticated;
grant execute on function public.chamar_funcao(text) to service_role;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron')
     and exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_cron;
    create extension if not exists pg_net;
    -- IPCA: todo dia às 9h17 de Brasília (12h17 UTC); o IBGE divulga por volta do dia 10
    perform cron.schedule('real-ipca', '17 12 * * *', $c$select public.chamar_funcao('ipca')$c$);
    -- contas de login na fila de exclusão: todo dia às 0h37 de Brasília
    perform cron.schedule('real-limpar-contas', '37 3 * * *', $c$select public.chamar_funcao('limpar-contas')$c$);
  end if;
end $$;
