// Exclui as contas de login que o banco pôs na fila (família excluída, membro removido,
// convite cancelado). O banco só devolve quem não é membro de nenhuma família nem administrador.
// Pode ser chamada por qualquer pessoa logada (o app chama depois de excluir/remover) e pelo agendamento.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { cors, json, erro } from '../_shared/http.js';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await admin.rpc('cleanup_pending');
  if (error) return erro(error.message, 500);
  let apagadas = 0;
  const falhas: string[] = [];
  for (const row of data || []) {
    const id = typeof row === 'string' ? row : Object.values(row)[0] as string;
    const { error: e } = await admin.auth.admin.deleteUser(id);
    if (e && !/not.?found/i.test(e.message)) { falhas.push(e.message); continue; }
    await admin.rpc('cleanup_done', { p_user: id });
    apagadas++;
  }
  return json({ ok: falhas.length === 0, apagadas, falhas: falhas.length });
});
