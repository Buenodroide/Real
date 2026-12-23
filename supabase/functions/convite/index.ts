// Envia o e-mail de convite (nova família ou novo membro).
// Quem chama precisa enxergar o convite pendente pelas regras do banco: o administrador
// (com o código do autenticador) vê os convites de família; o titular, os da própria família.
// Só depois disso a chave administrativa, que fica no cofre do Supabase, é usada para enviar.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { cors, json, erro } from '../_shared/http.js';

const URL_ = Deno.env.get('SUPABASE_URL')!;
const opts = { auth: { persistSession: false, autoRefreshToken: false } };

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const auth = req.headers.get('authorization') || '';
  const user = createClient(URL_, Deno.env.get('SUPABASE_ANON_KEY')!, { ...opts, global: { headers: { authorization: auth } } });
  const admin = createClient(URL_, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, opts);

  let body: { tipo?: string; id?: string } = {};
  try { body = await req.json(); } catch { return erro('Pedido inválido.'); }
  const { tipo, id } = body;
  if (!id || (tipo !== 'familia' && tipo !== 'membro')) return erro('Pedido inválido.');

  // 1) o convite precisa estar visível para quem chama (regras do banco) e pendente
  const q = tipo === 'familia'
    ? user.from('platform_invites').select('email, expires_at').eq('id', id).eq('status', 'pendente').maybeSingle()
    : user.from('family_invites').select('email, role, expires_at, families(name)').eq('id', id).eq('status', 'pendente').maybeSingle();
  const { data: inv, error: e1 } = await q;
  if (e1 || !inv) return erro('Convite não encontrado ou sem permissão para enviá-lo.', 403);
  if (new Date(inv.expires_at).getTime() < Date.now()) return erro('Este convite expirou. Use "Reenviar" para renovar.', 400);

  // 2) conta de login já existente para o e-mail?
  const { data: ex } = await admin.rpc('auth_user_by_email', { p_email: inv.email });
  const conta = Array.isArray(ex) ? ex[0] : null;
  if (conta?.in_use) return erro('Este e-mail já pertence a uma família do Real.', 409);
  if (conta?.confirmed) {
    return json({ ok: true, jaTemSenha: true, message: 'Esta pessoa já criou a senha: basta entrar no Real com o e-mail dela para concluir.' });
  }
  if (conta) await admin.auth.admin.deleteUser(conta.id);   // convite anterior não aceito: refaz

  // 3) envia
  const familia = tipo === 'membro' ? (inv as any).families?.name ?? '' : '';
  const papel = tipo === 'membro' ? (inv as any).role : 'titular';
  const { error: e2 } = await admin.auth.admin.inviteUserByEmail(inv.email, {
    data: { real_tipo: tipo, real_familia: familia, real_papel: papel },
    redirectTo: Deno.env.get('REAL_APP_URL') || undefined,
  });
  if (e2) return erro('Não foi possível enviar o e-mail do convite: ' + e2.message, 502);
  return json({ ok: true });
});
