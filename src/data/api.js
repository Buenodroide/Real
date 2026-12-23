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
