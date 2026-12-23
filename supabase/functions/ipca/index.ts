// Baixa o IPCA do IBGE (SIDRA, tabela 7060) e grava no banco. Chamada uma vez por dia
// (agendamento no Supabase). Se já atualizou nas últimas 6 horas, não consulta o IBGE de novo.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { baixarIpca } from '../_shared/sidra.js';
import { cors, json, erro } from '../_shared/http.js';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: st } = await sb.from('ipca_fetch').select('fetched_at, ok').maybeSingle();
  if (st?.ok && Date.now() - new Date(st.fetched_at).getTime() < 6 * 3600 * 1000) {
    return json({ ok: true, skipped: true, fetched_at: st.fetched_at });
  }
  try {
    const { rows, faltam } = await baixarIpca(fetch, 48);
    if (!rows.length) throw new Error('O IBGE não devolveu nenhum índice.');
    const msg = faltam.length ? 'Itens não encontrados no IBGE: ' + faltam.join(', ') : '';
    const { data, error } = await sb.rpc('ipca_store', { p_rows: rows, p_message: msg });
    if (error) throw new Error(error.message);
    return json({ ok: true, changed: data, rows: rows.length, faltam });
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e);
    await sb.rpc('ipca_fetch_failed', { p_message: m });
    return erro(m, 502);
  }
});
