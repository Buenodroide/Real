// Administração da plataforma e membros da família, ligados ao banco.
// As telas aprovadas trabalham com uma "plataforma" em memória (famílias, membros, convites,
// acessos). Aqui ela é montada com os dados do servidor (montarPlat), e cada ação feita na tela
// é traduzida na função correspondente do banco (operacoes), que confere as regras de novo.

const UI_KEYS = ['newE', 'open', 'memE', 'memP', 'tab', 'more', 'del'];
const capN = (e) => (e || '').split('@')[0].replace(/[._-]+/g, ' ').split(' ').filter(Boolean)
  .map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
const p2 = (n) => String(n).padStart(2, '0');
export const localDia = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const localHora = (d) => `${localDia(d)} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
const fmt = (t) => `${t.slice(8, 10)}/${t.slice(5, 7)}/${t.slice(0, 4)} ${t.slice(11)}`;

// dados: { families, members, familyInvites, platformInvites, users, accesses }
export function montarPlat(dados, eu, anterior = {}, agora = new Date()) {
  const fams = dados.families.map((f) => ({
    id: f.id, n: f.name, st: f.status, own: f.id === eu.family_id,
    mem: dados.members.filter((m) => m.family_id === f.id).map((m) => ({
      n: m.name || capN(m.email), e: m.email, papel: m.role, me: m.user_id === eu.user_id, uid: m.user_id,
    })).concat(dados.familyInvites.filter((i) => i.family_id === f.id).map((i) => ({
      n: capN(i.email), e: i.email, papel: i.role, pend: true, invId: i.id,
    }))),
  }));
  fams.sort((a, b) => (b.own - a.own) || a.n.localeCompare(b.n));
  for (const i of dados.platformInvites) {
    const env = new Date(new Date(i.expires_at).getTime() - 7 * 864e5);
    fams.push({ id: 'inv:' + i.id, invId: i.id, n: '', st: 'convite', inv: { e: i.email, dt: localDia(env) }, mem: [] });
  }
  const idPorNome = new Map(dados.families.map((f) => [f.name, f.id]));
  const log = dados.accesses.map((a) => ({ e: a.email, n: a.nome, f: idPorNome.get(a.familia) || null, t: localHora(new Date(a.data_hora)) }));
  const snap = {
    U: dados.users.map((u) => ({ n: u.nome, e: u.email, fam: u.familia, papel: u.papel, sit: u.situacao,
      ult: u.ultimo_acesso ? fmt(localHora(new Date(u.ultimo_acesso))) : '—', q: Number(u.acessos_45d) })),
    A: log.map((l) => ({ n: l.n, e: l.e, fam: (dados.families.find((f) => f.id === l.f) || {}).name || '(família excluída)', t: fmt(l.t) })),
  };
  const P = { fams, log, snap, snapT: fmt(localHora(agora)), key: false, seq: 0,
    newE: '', open: {}, memE: '', memP: 'editor', tab: 'u', more: false, del: null };
  for (const k of UI_KEYS) if (anterior[k] !== undefined) P[k] = anterior[k];
  return P;
}

// o que mudou entre a plataforma antes e depois da ação -> funções do banco
export function operacoes(antes, depois) {
  const ops = [];
  const A = new Map(antes.fams.map((f) => [f.id, f]));
  const D = new Map(depois.fams.map((f) => [f.id, f]));
  for (const f of depois.fams) {
    if (!A.has(f.id) && f.st === 'convite') ops.push(['admin_invite_family', { p_email: f.inv.e }]);
  }
  for (const f of antes.fams) {
    const g = D.get(f.id);
    if (!g) {
      ops.push(f.st === 'convite' ? ['admin_cancel_invite', { p_id: f.invId }] : ['admin_delete_family', { p_family: f.id }]);
      continue;
    }
    if (f.st === 'convite') {
      if (g.inv.dt !== f.inv.dt) ops.push(['admin_resend_invite', { p_id: f.invId }]);
      continue;
    }
    if (g.st !== f.st && (g.st === 'ativa' || g.st === 'suspensa')) ops.push(['admin_set_family_status', { p_family: f.id, p_status: g.st }]);
    const MA = new Map(f.mem.map((m) => [m.e, m]));
    const MD = new Map(g.mem.map((m) => [m.e, m]));
    for (const m of f.mem) {
      const n = MD.get(m.e);
      if (!n) {
        if (m.pend) ops.push(['cancel_member_invite', { p_id: m.invId }]);
        else if (f.own) ops.push(['remove_member', { p_user: m.uid }]);
        else ops.push(['admin_remove_member', { p_family: f.id, p_user: m.uid }]);
      } else if (!m.pend && n.papel !== m.papel) ops.push(['set_member_role', { p_user: m.uid, p_role: n.papel }]);
    }
    for (const m of g.mem) if (!MA.has(m.e) && m.pend) ops.push(['invite_member', { p_email: m.e, p_role: m.papel }]);
  }
  return ops;
}

// busca no servidor o que a pessoa pode ver (o banco limita: admin vê todas as famílias;
// titular vê a própria família e os convites dela; os demais, só os membros)
export async function carregarPlat(sb, admin) {
  const q = async (p) => { const { data, error } = await p; if (error) throw new Error(error.message); return data || []; };
  const [families, members, familyInvites] = await Promise.all([
    q(sb.from('families').select('id, name, status')),
    q(sb.from('members').select('family_id, user_id, email, name, role')),
    q(sb.from('family_invites').select('id, family_id, email, role, expires_at').eq('status', 'pendente')),
  ]);
  let platformInvites = [], users = [], accesses = [];
  if (admin) {
    [platformInvites, users, accesses] = await Promise.all([
      q(sb.from('platform_invites').select('id, email, expires_at').eq('status', 'pendente')),
      q(sb.rpc('report_users')),
      q(sb.rpc('report_accesses')),
    ]);
  }
  return { families, members, familyInvites, platformInvites, users, accesses };
}

// substitui o pd() do protótipo: confere a ação na tela, envia ao banco e recarrega
// app: componente das telas; executar(fn, args): chama a função do banco; recarregar(): busca de novo
export async function aplicarAcao(app, fn, ok, { executar, recarregar, traduz }) {
  const antes = app.state.plat;
  const depois = JSON.parse(JSON.stringify(antes));
  const err = fn(depois, app.state);
  if (err) return app.toast(err);
  const ops = operacoes(antes, depois);
  // só mudanças de tela (abrir confirmação, fechar etc.)
  const ui = {};
  for (const k of UI_KEYS) ui[k] = depois[k];
  if (!ops.length) { app.up((s) => { fn(s.plat, s); }); if (ok) app.toast(ok); return; }
  try {
    let aviso = null;
    for (const [name, args] of ops) { const m = await executar(name, args); if (typeof m === 'string') aviso = m; }
    if (aviso || ok) app.toast(aviso || ok);
  } catch (e) {
    app.toast(traduz ? traduz(e) : e.message);
  }
  await recarregar(ui);
}

// depois de cada função do banco: e-mail do convite e exclusão das contas de login
export function aposOperacao(name, args, result) {
  if (name === 'admin_invite_family') return [['convite', { tipo: 'familia', id: result }]];
  if (name === 'admin_resend_invite') return [['convite', { tipo: 'familia', id: args.p_id }]];
  if (name === 'invite_member') return [['convite', { tipo: 'membro', id: result }]];
  if (['admin_delete_family', 'admin_cancel_invite', 'cancel_member_invite', 'remove_member', 'admin_remove_member'].includes(name)) {
    return [['limpar-contas', {}]];
  }
  return [];
}
