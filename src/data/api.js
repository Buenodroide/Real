// Conversa com o Supabase. Só usa a chave pública do app (anon): o que cada pessoa pode ver
// ou mudar é decidido no banco (RLS e funções), nunca aqui.
import { createClient } from '@supabase/supabase-js';

export function makeClient(url, anonKey) {
  return createClient(url, anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' },
  });
}

const PAGE = 1000;

function check({ data, error }) {
  if (error) {
    const e = new Error(error.message || 'Erro no servidor');
    e.code = error.code; e.status = error.status;
    throw e;
  }
  return data;
}

export function familyApi(sb) {
  return {
    async load() {
      const st = check(await sb.from('family_state').select('doc, version, rev').maybeSingle());
      if (!st) throw new Error('Os dados da família não foram encontrados.');
      const entries = [];
      for (let from = 0; ; from += PAGE) {
        const rows = check(await sb.from('entries').select('id, seq, data').order('seq').order('id').range(from, from + PAGE - 1));
        entries.push(...rows.map((r) => ({ id: r.id, seq: Number(r.seq), data: r.data })));
        if (rows.length < PAGE) break;
      }
      return { doc: st.doc || {}, version: st.version, rev: Number(st.rev), entries };
    },
    async save(doc, version, upserts, deletes) {
      const rows = check(await sb.rpc('save_family', {
        p_doc: doc, p_version: version, p_upserts: upserts.length ? upserts : null, p_deletes: deletes.length ? deletes : null,
      }));
      const r = Array.isArray(rows) ? rows[0] : rows;
      return { version: r.version, rev: Number(r.rev) };
    },
    async rev() {
      const st = check(await sb.from('family_state').select('version, rev').maybeSingle());
      return st ? { version: st.version, rev: Number(st.rev) } : null;
    },
  };
}

export async function rpc(sb, fn, args) {
  return check(await sb.rpc(fn, args || {}));
}

export async function whoami(sb) {
  const rows = await rpc(sb, 'whoami');
  return rows[0];
}

export async function myInvite(sb) {
  return (await rpc(sb, 'my_invite'))[0] || null;
}

// chama uma função do servidor (Edge Function) com o login de quem está usando o app
export async function funcao(sb, nome, body) {
  const { data, error } = await sb.functions.invoke(nome, { body: body || {} });
  if (error) {
    let msg = error.message || 'Erro no servidor';
    try { const j = await error.context.json(); if (j && j.error) msg = j.error; } catch { /* sem corpo */ }
    throw new Error(msg);
  }
  return data;
}

// IPCA guardado no banco: { item: { 'AAAA-MM': variação % } } e a situação da última atualização
export async function carregarIpca(sb) {
  const out = {};
  for (let from = 0; ; from += PAGE) {
    const rows = check(await sb.from('ipca').select('item, month, value').order('month').order('item').range(from, from + PAGE - 1));
    for (const r of rows) (out[r.item] = out[r.item] || {})[String(r.month).slice(0, 7)] = Number(r.value);
    if (rows.length < PAGE) break;
  }
  const st = check(await sb.from('ipca_fetch').select('fetched_at, last_month, ok, message').maybeSingle());
  return { dados: out, status: st };
}
