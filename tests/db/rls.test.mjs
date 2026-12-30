// Testes de acesso indevido entre contas e famílias.
// Rodam contra um banco já migrado: DATABASE_URL (superusuário do banco de teste).
// Localmente: scripts/test-db-local.sh (PostgreSQL + tests/db/auth-stub.sql).
// No CI: Supabase local (supabase start), com o auth real.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('Defina DATABASE_URL para rodar os testes do banco.');
const db = new pg.Client({ connectionString: url });

const U = {
  admin: ['00000000-0000-4000-8000-00000000000a', 'admin@exemplo.com'],
  edF1: ['00000000-0000-4000-8000-0000000000e1', 'editor1@exemplo.com'],
  leF1: ['00000000-0000-4000-8000-0000000000d1', 'leitura1@exemplo.com'],
  tiF2: ['00000000-0000-4000-8000-0000000000b2', 'titular2@exemplo.com'],
  edF2: ['00000000-0000-4000-8000-0000000000e2', 'editor2@exemplo.com'],
  out1: ['00000000-0000-4000-8000-0000000000f1', 'novo1@exemplo.com'],
  out2: ['00000000-0000-4000-8000-0000000000f2', 'novo2@exemplo.com'],
  out3: ['00000000-0000-4000-8000-0000000000f3', 'novo3@exemplo.com'],
};
const F1 = '10000000-0000-4000-8000-000000000001';
const F2 = '10000000-0000-4000-8000-000000000002';

// executa sql como um usuário logado (ou anon), sempre desfazendo ao final
async function as(who, sql, params = []) {
  await db.query('begin');
  try {
    if (who === 'anon') {
      await db.query("set local role anon; select set_config('request.jwt.claims', '{\"role\":\"anon\"}', true)");
    } else {
      const [id, email] = U[who];
      await db.query('set local role authenticated');
      await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: id, email, role: 'authenticated', aal: who === 'admin' || who === 'adminAal2' ? 'aal2' : 'aal1' })]);
    }
    const r = await db.query(sql, params);
    await db.query('rollback');
    return r;
  } catch (e) {
    await db.query('rollback');
    throw e;
  }
}
// igual, mas mantém o efeito (para montar cenários em sequência)
async function asCommit(who, sql, params = []) {
  await db.query('begin');
  try {
    const [id, email] = U[who];
    await db.query('set local role authenticated');
    await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: id, email, role: 'authenticated', aal: who === 'admin' || who === 'adminAal2' ? 'aal2' : 'aal1' })]);
    const r = await db.query(sql, params);
    await db.query('commit');
    return r;
  } catch (e) {
    await db.query('rollback');
    throw e;
  }
}
const denied = async (p, re = /permission denied|row-level security|violates|Somente|não|Sem permissão|precisa|inválid|Convite|já|Você|Outro membro|Para deixar/i) =>
  assert.rejects(p, re);

before(async () => {
  await db.connect();
  await db.query('delete from public.access_log; delete from public.platform_invites; delete from public.family_invites; delete from public.families; delete from public.platform_admins;');
  await db.query('delete from auth.users where email like $1', ['%@exemplo.com']);
  for (const [id, email] of Object.values(U)) await db.query('insert into auth.users (id, email) values ($1, $2)', [id, email]);
  await db.query('insert into public.platform_admins values ($1)', [U.admin[0]]);
  await db.query("insert into public.families (id, name) values ($1, 'Família 1'), ($2, 'Família 2')", [F1, F2]);
  const m = (f, u, role) => db.query('insert into public.members (family_id, user_id, email, name, role) values ($1, $2, $3, $4, $5)', [f, U[u][0], U[u][1], u, role]);
  await m(F1, 'admin', 'titular'); await m(F1, 'edF1', 'editor'); await m(F1, 'leF1', 'leitura');
  await m(F2, 'tiF2', 'titular'); await m(F2, 'edF2', 'editor');
  await db.query("insert into public.family_state (family_id, doc) values ($1, '{\"cats\":[\"segredo F1\"]}'), ($2, '{\"cats\":[\"segredo F2\"]}')", [F1, F2]);
  await db.query("insert into public.entries (family_id, id, t, dt, data, created_by) values ($1, 'buy:1', 'buy', '2026-12-01', '{\"v\":12345}', $3), ($2, 'buy:1', 'buy', '2026-12-01', '{\"v\":999}', $4)", [F1, F2, U.edF1[0], U.tiF2[0]]);
  await db.query("insert into public.ipca values ('geral', '2026-11-01', 0.39)");
});
after(async () => { await db.end(); });

const TABLES = ['families', 'members', 'family_state', 'entries', 'access_log', 'platform_invites', 'family_invites', 'platform_admins', 'ipca', 'mom'];

test('quem não está logado não lê nenhuma tabela nem chama funções', async () => {
  for (const t of TABLES) await denied(as('anon', `select * from public.${t}`), /permission denied/);
  await denied(as('anon', "select public.admin_invite_family('x@exemplo.com')"), /permission denied/);
  await denied(as('anon', "select public.save_state('{}', 1)"), /permission denied/);
});

test('uma família não lê nada de outra', async () => {
  const q = async (sql) => (await as('tiF2', sql, [F1])).rowCount;
  assert.equal(await q('select * from public.entries where family_id = $1'), 0);
  assert.equal(await q('select * from public.family_state where family_id = $1'), 0);
  assert.equal(await q('select * from public.members where family_id = $1'), 0);
  assert.equal(await q('select * from public.families where id = $1'), 0);
  const all = await as('tiF2', 'select family_id from public.entries');
  assert.ok(all.rows.every((r) => r.family_id === F2));
});

test('não é possível gravar, alterar ou apagar registros de outra família', async () => {
  await denied(as('tiF2', "insert into public.entries (family_id, id, t, dt, data) values ($1, 'x', 'buy', '2026-12-02', '{}')", [F1]));
  assert.equal((await as('tiF2', "update public.entries set data = '{\"v\":0}' where family_id = $1", [F1])).rowCount, 0);
  assert.equal((await as('tiF2', 'delete from public.entries where family_id = $1', [F1])).rowCount, 0);
  const still = await db.query('select data from public.entries where family_id = $1', [F1]);
  assert.equal(still.rows[0].data.v, 12345);
});

test('não é possível mover um registro para outra família nem forjar o autor', async () => {
  await denied(as('edF2', "update public.entries set family_id = $1 where family_id = $2 and id = 'buy:1'", [F1, F2]));
  await denied(as('edF2', "insert into public.entries (family_id, id, t, dt, data, created_by) values ($1, 'y', 'buy', '2026-12-02', '{}', $2)", [F2, U.tiF2[0]]));
  await denied(as('edF2', "update public.entries set created_by = $1 where family_id = $2", [U.admin[0], F2]));
});

test('o mesmo evento automático gravado por dois aparelhos não duplica', async () => {
  const sql = "insert into public.entries (family_id, id, t, dt, data) values ($1, 'vir:24323', 'vir', '2026-12-27', '{}') on conflict do nothing";
  await db.query('begin');
  await db.query('set local role authenticated');
  await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: U.tiF2[0], email: U.tiF2[1] })]);
  await db.query(sql, [F2]);
  await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: U.edF2[0], email: U.edF2[1] })]);
  const r2 = await db.query(sql, [F2]);
  const n = await db.query("select count(*)::int n from public.entries where family_id = $1 and id = 'vir:24323'", [F2]);
  await db.query('rollback');
  assert.equal(r2.rowCount, 0);
  assert.equal(n.rows[0].n, 1);
});

test('papel Leitura só lê', async () => {
  assert.equal((await as('leF1', 'select * from public.entries')).rowCount, 1);
  await denied(as('leF1', "insert into public.entries (family_id, id, t, dt, data) values ($1, 'z', 'buy', '2026-12-02', '{}')", [F1]));
  assert.equal((await as('leF1', "update public.entries set data = '{}'")).rowCount, 0);
  assert.equal((await as('leF1', 'delete from public.entries')).rowCount, 0);
  await denied(as('leF1', "select public.save_state('{}', 1)"));
});

test('editor grava, mas não gerencia membros nem se promove', async () => {
  const r = await as('edF1', "insert into public.entries (family_id, id, t, dt, data) values ($1, 'buy:2', 'buy', '2026-12-03', '{\"v\":10}') returning created_by", [F1]);
  assert.equal(r.rows[0].created_by, U.edF1[0]);
  await denied(as('edF1', "select public.invite_member('a@exemplo.com', 'editor')"));
  await denied(as('edF1', 'select public.set_member_role($1, $2)', [U.edF1[0], 'titular']));
  await denied(as('edF1', 'select public.remove_member($1)', [U.leF1[0]]));
  await denied(as('edF1', "update public.members set role = 'titular'"), /permission denied/);
});

test('ninguém altera famílias, membros ou convites diretamente', async () => {
  await denied(as('admin', "update public.families set status = 'suspensa'"), /permission denied/);
  await denied(as('tiF2', "insert into public.members (family_id, user_id, email, role) values ($1, $2, 'x@exemplo.com', 'titular')", [F1, U.tiF2[0]]), /permission denied/);
  await denied(as('tiF2', "insert into public.platform_admins values ($1)", [U.tiF2[0]]), /permission denied/);
  await denied(as('tiF2', "insert into public.access_log (user_id) values ($1)", [U.tiF2[0]]), /permission denied/);
  await denied(as('tiF2', "insert into public.ipca values ('geral', '2026-12-01', 1)"), /permission denied/);
});

test('administrador vê famílias e membros, mas não os dados financeiros', async () => {
  assert.equal((await as('admin', 'select * from public.families')).rowCount, 2);
  assert.equal((await as('admin', 'select * from public.members')).rowCount, 5);
  const e = await as('admin', 'select * from public.entries');
  assert.ok(e.rows.every((r) => r.family_id === F1), 'só os da própria família, como membro');
  assert.equal((await as('admin', 'select * from public.family_state where family_id = $1', [F2])).rowCount, 0);
});

test('quem não é administrador não usa as funções de administração', async () => {
  await denied(as('tiF2', "select public.admin_invite_family('a@exemplo.com')"));
  await denied(as('tiF2', 'select public.admin_set_family_status($1, $2)', [F1, 'suspensa']));
  await denied(as('tiF2', 'select public.admin_delete_family($1)', [F1]));
  await denied(as('tiF2', 'select public.admin_remove_member($1, $2)', [F1, U.leF1[0]]));
  await denied(as('tiF2', 'select * from public.report_users()'));
  await denied(as('tiF2', 'select * from public.report_accesses()'));
  assert.equal((await as('tiF2', 'select * from public.access_log')).rowCount, 0);
  assert.equal((await as('tiF2', 'select * from public.platform_invites')).rowCount, 0);
  await denied(as('tiF2', 'select public.purge_access_log()'), /permission denied/);
  await denied(as('tiF2', 'select public.remove_member_core($1, $2)', [F2, U.edF2[0]]), /permission denied/);
});

test('sem a verificação em duas etapas, o administrador não administra', async () => {
  const sem = async (sql, p = []) => {
    await db.query('begin');
    try {
      await db.query('set local role authenticated');
      await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: U.admin[0], email: U.admin[1], role: 'authenticated', aal: 'aal1' })]);
      return await db.query(sql, p);
    } finally { await db.query('rollback'); }
  };
  await denied(sem("select public.admin_invite_family('x9@exemplo.com')"), /Somente o administrador/);
  await denied(sem('select * from public.report_users()'), /Somente o administrador/);
  await denied(sem('select public.admin_new_report_key()'), /Somente o administrador/);
  assert.equal((await sem('select * from public.families')).rowCount, 1, 'só a própria família');
  assert.equal((await sem('select * from public.whoami()')).rows[0].is_admin, true, 'o app sabe que deve pedir o código');
});

test('administrador não suspende nem exclui a própria família', async () => {
  await denied(as('admin', 'select public.admin_set_family_status($1, $2)', [F1, 'suspensa']), /própria família/);
  await denied(as('admin', 'select public.admin_delete_family($1)', [F1]), /própria família/);
});

test('família suspensa perde o acesso aos dados na hora e volta ao reativar', async () => {
  await asCommit('admin', 'select public.admin_set_family_status($1, $2)', [F2, 'suspensa']);
  assert.equal((await as('tiF2', 'select * from public.entries')).rowCount, 0);
  assert.equal((await as('tiF2', 'select * from public.family_state')).rowCount, 0);
  assert.equal((await as('tiF2', 'select status from public.families')).rows[0].status, 'suspensa');
  await denied(as('tiF2', "insert into public.entries (family_id, id, t, dt, data) values ($1, 'w', 'buy', '2026-12-02', '{}')", [F2]));
  await denied(as('tiF2', "select public.save_state('{}', 1)"));
  await asCommit('admin', 'select public.admin_set_family_status($1, $2)', [F2, 'ativa']);
  assert.ok((await as('tiF2', 'select * from public.entries')).rowCount >= 1);
});

test('convite de nova família: validações, aceite e uma família por e-mail', async () => {
  await denied(as('admin', "select public.admin_invite_family('não-é-email')"), /válido/);
  await denied(as('admin', 'select public.admin_invite_family($1)', [U.edF2[1]]), /já pertence/);
  await asCommit('admin', 'select public.admin_invite_family($1)', ['  NOVO1@Exemplo.com ']);
  await denied(as('admin', 'select public.admin_invite_family($1)', [U.out1[1]]), /pendente/);
  await denied(as('out2', "select public.accept_platform_invite('X')"), /Convite não encontrado/);
  await denied(as('tiF2', "select public.accept_platform_invite('X')"), /já pertence/);
  const fid = (await asCommit('out1', "select public.accept_platform_invite('Família Nova', 'Novo')")).rows[0].accept_platform_invite;
  const mem = await as('out1', 'select role, family_id from public.members');
  assert.equal(mem.rows[0].role, 'titular');
  assert.equal(mem.rows[0].family_id, fid);
  assert.equal((await as('out1', 'select * from public.family_state')).rowCount, 1);
  await denied(as('out1', "select public.accept_platform_invite('De novo')"), /já pertence/);
  // convite vencido
  await asCommit('admin', 'select public.admin_invite_family($1)', [U.out2[1]]);
  await db.query("update public.platform_invites set expires_at = now() - interval '1 day' where email = $1", [U.out2[1]]);
  await denied(as('out2', "select public.accept_platform_invite('X')"), /expirado/);
  const id = (await db.query('select id from public.platform_invites where email = $1', [U.out2[1]])).rows[0].id;
  await asCommit('admin', 'select public.admin_resend_invite($1)', [id]);
  assert.ok((await as('out2', "select public.accept_platform_invite('Família 4')")).rowCount === 1);
  await asCommit('admin', 'select public.admin_cancel_invite($1)', [id]);
  await denied(as('out2', "select public.accept_platform_invite('X')"), /Convite não encontrado/);
});

test('titular convida membro com papel; aceite respeita o papel', async () => {
  await denied(as('tiF2', "select public.invite_member($1, 'dono')", [U.out3[1]]), /inválido/);
  await denied(as('tiF2', 'select public.invite_member($1, $2)', [U.leF1[1], 'editor']), /já pertence/);
  await asCommit('tiF2', 'select public.invite_member($1, $2)', [U.out3[1], 'leitura']);
  await denied(as('admin', 'select public.admin_invite_family($1)', [U.out3[1]]), /pendente/);
  await asCommit('out3', "select public.accept_member_invite('Três')");
  const r = await as('out3', 'select role, family_id from public.members where user_id = auth.uid()');
  assert.deepEqual(r.rows[0], { role: 'leitura', family_id: F2 });
  await denied(as('out3', "insert into public.entries (family_id, id, t, dt, data) values ($1, 'q', 'buy', '2026-12-02', '{}')", [F2]));
});

test('papéis: sempre um titular; ninguém rebaixa a si mesmo nem se remove', async () => {
  await denied(as('tiF2', 'select public.set_member_role($1, $2)', [U.tiF2[0], 'editor']), /Para deixar de ser titular|pelo menos um titular/);
  await denied(as('tiF2', 'select public.remove_member($1)', [U.tiF2[0]]), /a si mesmo/);
  await denied(as('tiF2', 'select public.set_member_role($1, $2)', [U.leF1[0], 'editor']), /não encontrado/);
  await denied(as('tiF2', 'select public.remove_member($1)', [U.leF1[0]]), /não encontrado/);
  await denied(as('admin', 'select public.admin_remove_member($1, $2)', [F2, U.tiF2[0]]), /pelo menos um titular/);
  await asCommit('tiF2', 'select public.set_member_role($1, $2)', [U.edF2[0], 'titular']);
  await asCommit('tiF2', 'select public.set_member_role($1, $2)', [U.edF2[0], 'editor']);
  await asCommit('tiF2', 'select public.remove_member($1)', [U.out3[0]]);
  assert.equal((await as('out3', 'select * from public.entries')).rowCount, 0);
});

test('dois membros salvando a configuração ao mesmo tempo: o segundo é avisado', async () => {
  const v = (await db.query('select version from public.family_state where family_id = $1', [F2])).rows[0].version;
  await asCommit('tiF2', 'select public.save_state($1, $2)', [{ cats: ['A'] }, v]);
  await denied(as('edF2', 'select public.save_state($1, $2)', [{ cats: ['B'] }, v]), /Outro membro salvou/);
  const doc = (await db.query('select doc from public.family_state where family_id = $1', [F2])).rows[0].doc;
  assert.deepEqual(doc, { cats: ['A'] });
});

test('registros de acesso: o usuário registra, só o administrador lê, 45 dias de guarda', async () => {
  await asCommit('tiF2', 'select public.log_access()');
  await asCommit('edF1', 'select public.log_access()');
  await db.query("insert into public.access_log (user_id, family_id, at) values ($1, $2, now() - interval '46 days')", [U.tiF2[0], F2]);
  assert.equal((await as('tiF2', 'select * from public.access_log')).rowCount, 0);
  const acc = await as('admin', 'select * from public.report_accesses()');
  assert.equal(acc.rowCount, 2, 'o acesso de 46 dias atrás não aparece');
  assert.deepEqual(acc.fields.map((f) => f.name), ['data_hora', 'nome', 'email', 'familia']);
  const users = await as('admin', 'select * from public.report_users()');
  assert.deepEqual(users.fields.map((f) => f.name), ['nome', 'email', 'familia', 'papel', 'situacao', 'ultimo_acesso', 'acessos_45d']);
  assert.ok(!JSON.stringify(users.rows).includes('12345'), 'nenhum valor financeiro no relatório');
  const purged = (await db.query('select public.purge_access_log() n')).rows[0].n;
  assert.equal(purged, 1);
});

test('IPCA: qualquer usuário logado lê', async () => {
  assert.equal((await as('leF1', 'select * from public.ipca')).rowCount, 1);
});

test('gravação do app: configuração e registros juntos, com versão', async () => {
  const st = async () => (await db.query('select version, rev, doc from public.family_state where family_id = $1', [F2])).rows[0];
  const s0 = await st();
  const ups = [{ id: 'buy:x1', seq: 10, data: { id: 'buy:x1', t: 'buy', dt: '2026-12-20', v: 500 } }];
  const r = (await asCommit('tiF2', 'select * from public.save_family($1, $2, $3, $4)', [{ cats: ['C'] }, s0.version, JSON.stringify(ups), null])).rows[0];
  assert.equal(r.version, s0.version + 1);
  assert.equal(Number(r.rev), Number(s0.rev) + 1);
  const e = (await db.query("select seq, created_by, data from public.entries where family_id = $1 and id = 'buy:x1'", [F2])).rows[0];
  assert.equal(Number(e.seq), 10);
  assert.equal(e.created_by, U.tiF2[0]);
  // versão velha: nada é gravado, nem os registros
  const ups2 = [{ id: 'buy:x2', seq: 11, data: { id: 'buy:x2', t: 'buy', dt: '2026-12-20', v: 1 } }];
  await denied(as('edF2', 'select * from public.save_family($1, $2, $3, $4)', [{ cats: ['D'] }, s0.version, JSON.stringify(ups2), null]), /Outro membro salvou/);
  assert.equal((await db.query("select count(*)::int n from public.entries where family_id = $1 and id = 'buy:x2'", [F2])).rows[0].n, 0);
  // só registros: grava mesmo com versão velha, e conta a mudança
  const r2 = (await asCommit('edF2', 'select * from public.save_family(null, $1, $2, $3)', [s0.version, JSON.stringify(ups2), ['buy:x1']])).rows[0];
  assert.equal(r2.version, s0.version + 1);
  assert.equal(Number(r2.rev), Number(s0.rev) + 2);
  const ids = (await db.query('select id from public.entries where family_id = $1 order by id', [F2])).rows.map((x) => x.id);
  assert.ok(ids.includes('buy:x2') && !ids.includes('buy:x1'));
  assert.deepEqual((await st()).doc, { cats: ['C'] });
});

test('gravação do app: evento automático repetido não duplica nem muda o autor', async () => {
  const ev = [{ id: 'vir:c1:24323', seq: 5, data: { id: 'vir:c1:24323', t: 'vir', dt: '2026-12-27', v: 100 } }];
  await asCommit('tiF2', 'select * from public.save_family(null, 0, $1, null)', [JSON.stringify(ev)]);
  await asCommit('edF2', 'select * from public.save_family(null, 0, $1, null)', [JSON.stringify(ev)]);
  const rows = (await db.query("select created_by from public.entries where family_id = $1 and id = 'vir:c1:24323'", [F2])).rows;
  assert.equal(rows.length, 1);
  assert.equal(rows[0].created_by, U.tiF2[0]);
});

test('gravação do app: leitura, família suspensa e outra família não gravam', async () => {
  const ev = JSON.stringify([{ id: 'buy:z9', seq: 1, data: { id: 'buy:z9', t: 'buy', dt: '2026-12-20', v: 1 } }]);
  await denied(as('leF1', 'select * from public.save_family(null, 0, $1, null)', [ev]), /Sem permissão/);
  await denied(as('out2', 'select * from public.save_family(null, 0, $1, null)', [ev]), /Sem permissão/);
  await asCommit('admin', 'select public.admin_set_family_status($1, $2)', [F2, 'suspensa']);
  await denied(as('edF2', 'select * from public.save_family(null, 0, $1, null)', [ev]), /Sem permissão/);
  await asCommit('admin', 'select public.admin_set_family_status($1, $2)', [F2, 'ativa']);
  // o registro sempre vai para a família de quem grava: editor da F2 apagando ids da F1 não apaga nada da F1
  await asCommit('edF2', 'select * from public.save_family(null, 0, null, $1)', [['buy:1']]);
  assert.equal((await db.query("select count(*)::int n from public.entries where family_id = $1 and id = 'buy:1'", [F1])).rows[0].n, 1);
  await denied(as('edF2', "select * from public.save_family(null, 0, '[{\"id\":\"a\",\"data\":\"x\"}]', null)"), /inválido/);
});

test('whoami e convite pendente', async () => {
  const w = (await as('edF2', 'select * from public.whoami()')).rows[0];
  assert.equal(w.family_id, F2); assert.equal(w.role, 'editor'); assert.equal(w.is_admin, false);
  assert.equal((await as('admin', 'select * from public.whoami()')).rows[0].is_admin, true);
  const n = (await as('out3', 'select * from public.whoami()')).rows[0];
  assert.equal(n.family_id, null);
  await asCommit('tiF2', 'select public.invite_member($1, $2)', [U.out3[1], 'editor']);
  const inv = (await as('out3', 'select * from public.my_invite()')).rows;
  assert.deepEqual(inv, [{ kind: 'membro', family_name: 'Família 2', role: 'editor', expired: false }]);
  assert.equal((await as('admin', 'select * from public.family_invites where email = $1 and status = $2', [U.out3[1], 'pendente'])).rowCount, 1);
  assert.equal((await as('edF2', 'select * from public.family_invites')).rowCount, 0);
});

test('excluir uma família apaga dados, membros e acessos dela', async () => {
  await asCommit('admin', 'select public.admin_delete_family($1)', [F2]);
  for (const t of ['entries', 'family_state', 'members', 'access_log']) {
    const n = (await db.query(`select count(*)::int n from public.${t} where family_id = $1`, [F2])).rows[0].n;
    assert.equal(n, 0, t);
  }
  assert.equal((await db.query('select count(*)::int n from public.entries where family_id = $1', [F1])).rows[0].n, 1);
});

// ---------------------------------------------------------------- Etapa 3
async function asService(sql, params = []) {
  await db.query('begin');
  try {
    await db.query("set local role service_role; select set_config('request.jwt.claims', '{\"role\":\"service_role\"}', true)");
    const r = await db.query(sql, params);
    await db.query('commit');
    return r;
  } catch (e) { await db.query('rollback'); throw e; }
}
const fila = async () => (await db.query('select user_id from public.auth_cleanup order by user_id')).rows.map((r) => r.user_id);

test('contas a excluir: família excluída entra na fila; membros e admin nunca', async () => {
  const q = await fila();
  assert.ok(q.includes(U.tiF2[0]) && q.includes(U.edF2[0]), 'membros da família excluída');
  assert.ok(!q.includes(U.admin[0]) && !q.includes(U.edF1[0]));
  const pend = (await asService('select * from public.cleanup_pending() p')).rows.map((r) => Object.values(r)[0]);
  assert.ok(pend.includes(U.tiF2[0]));
  // se a pessoa voltou a ser membro (convidada de novo), não é apagada
  await db.query("insert into public.members (family_id, user_id, email, name, role) values ($1, $2, $3, 'volta', 'editor')", [F1, U.edF2[0], U.edF2[1]]);
  const pend2 = (await asService('select * from public.cleanup_pending() p')).rows.map((r) => Object.values(r)[0]);
  assert.ok(!pend2.includes(U.edF2[0]), 'membro de novo não sai da fila para exclusão');
  await db.query('delete from public.members where user_id = $1', [U.edF2[0]]);
  await asService('select public.cleanup_done($1)', [U.tiF2[0]]);
  assert.ok(!(await fila()).includes(U.tiF2[0]));
});

test('contas a excluir: membro removido e convite cancelado; o app não vê nem mexe na fila', async () => {
  await asCommit('admin', "select public.remove_member($1)", [U.leF1[0]]);
  assert.ok((await fila()).includes(U.leF1[0]));
  const id = (await asCommit('admin', "select public.admin_invite_family('novo3@exemplo.com') id")).rows[0].id;
  await asCommit('admin', 'select public.admin_cancel_invite($1)', [id]);
  assert.ok((await fila()).includes(U.out3[0]));
  for (const who of ['admin', 'edF1', 'anon']) {
    await denied(as(who, 'select * from public.auth_cleanup'));
    await denied(as(who, 'select * from public.cleanup_pending()'));
    await denied(as(who, 'select public.cleanup_done($1)', [U.edF1[0]]));
    await denied(as(who, "select * from public.auth_user_by_email('editor1@exemplo.com')"));
    await denied(as(who, 'select public.queue_auth_cleanup($1)', [U.edF1[0]]));
  }
  const r = (await asService("select * from public.auth_user_by_email('EDITOR1@exemplo.com')")).rows[0];
  assert.equal(r.in_use, true);
  await db.query('insert into public.members (family_id, user_id, email, name, role) values ($1, $2, $3, $4, $5)', [F1, U.leF1[0], U.leF1[1], 'leF1', 'leitura']);
});

test('chave da planilha: só o admin gera; vale uma por vez; revogada para de funcionar', async () => {
  await denied(as('edF1', 'select public.admin_new_report_key()'));
  const k1 = (await asCommit('admin', 'select public.admin_new_report_key() k')).rows[0].k;
  assert.match(k1, /^real_[0-9a-f]{64}$/);
  assert.equal((await db.query('select count(*)::int n from public.report_keys where key_hash::text like $1', ['%' + k1 + '%'])).rows[0].n, 0, 'a chave não fica guardada');
  const rel = (await as('anon', 'select public.report_by_key($1) r', [k1])).rows[0].r;
  assert.ok(rel.usuarios.some((u) => u.email === 'editor1@exemplo.com'));
  assert.ok(Array.isArray(rel.acessos));
  const txt = JSON.stringify(rel);
  for (const proibido of ['segredo', '12345', 'cats', 'ip']) assert.ok(!new RegExp('"' + proibido + '"|' + proibido + ' F').test(txt), 'sem dados financeiros: ' + proibido);
  await denied(as('anon', "select public.report_by_key('real_errada')"));
  await denied(as('anon', 'select public.report_by_key(null)'));
  const k2 = (await asCommit('admin', 'select public.admin_new_report_key() k')).rows[0].k;
  await denied(as('anon', 'select public.report_by_key($1)', [k1]), /revogada/);
  assert.ok((await as('anon', 'select public.report_by_key($1) r', [k2])).rows[0].r.usuarios.length > 0);
  assert.equal((await as('admin', 'select * from public.admin_report_key_status()')).rows[0].ativa, true);
  await asCommit('admin', 'select public.admin_revoke_report_key()');
  await denied(as('anon', 'select public.report_by_key($1)', [k2]), /revogada/);
  assert.equal((await as('admin', 'select * from public.admin_report_key_status()')).rows[0].ativa, false);
  for (const who of ['edF1', 'anon']) await denied(as(who, 'select * from public.report_keys'));
});

test('IPCA: só a função do servidor grava; app só lê', async () => {
  await denied(as('edF1', "select public.ipca_store('[]'::jsonb)"));
  await denied(as('anon', "select public.ipca_store('[]'::jsonb)"));
  await denied(as('edF1', "insert into public.ipca values ('geral', '2026-10-01', 1)"));
  const rows = [{ item: 'geral', month: '2026-10-01', value: 0.09 }, { item: 'geral', month: '2026-11-01', value: 0.39 }, { item: 'aluguel', month: '2026-11-01', value: 0.5 }];
  assert.equal((await asService('select public.ipca_store($1::jsonb) n', [JSON.stringify(rows)])).rows[0].n, 2, 'o mês repetido igual não regrava');
  const st = (await as('edF1', 'select * from public.ipca_fetch')).rows[0];
  assert.equal(st.ok, true); assert.equal(st.last_month.toISOString().slice(0, 7), '2026-11');
  await asService("select public.ipca_fetch_failed('IBGE fora do ar')");
  assert.equal((await as('edF1', 'select ok from public.ipca_fetch')).rows[0].ok, false);
  assert.equal((await as('edF1', "select count(*)::int n from public.ipca")).rows[0].n, 3);
});

test('agendamentos: só o banco chama as funções do servidor, e só as permitidas', async () => {
  for (const who of ['admin', 'edF1', 'anon']) await denied(as(who, "select public.chamar_funcao('ipca')"));
  await denied(asService("select public.chamar_funcao('convite')"), /não permitida/);
  // sem endereço no cofre, não chama nada
  assert.equal((await asService("select public.chamar_funcao('ipca') r")).rows[0].r, null);
});

// MOM: link sem login para quem usa o cartão adicional; só o administrador da plataforma (com 2 etapas) envia e lê
async function anonCommit(sql, params = []) {
  await db.query('begin');
  try {
    await db.query("set local role anon; select set_config('request.jwt.claims', '{\"role\":\"anon\"}', true)");
    const r = await db.query(sql, params);
    await db.query('commit');
    return r;
  } catch (e) { await db.query('rollback'); throw e; }
}

test('MOM: só o administrador envia; ninguém lê a tabela direto; o link só mostra o envio', async () => {
  for (const who of ['anon', 'edF1', 'tiF2']) await denied(as(who, 'select * from public.mom'), /permission denied/);
  for (const who of ['edF1', 'leF1', 'tiF2']) {
    await denied(as(who, 'select * from public.mom_admin_get()'), /Somente o administrador/);
    await denied(as(who, "select public.mom_admin_set('{\"id\":\"L1\",\"its\":[],\"cats\":[]}', true)"), /Somente o administrador/);
  }
  // sem a verificação em duas etapas, o administrador também não usa
  await db.query('begin');
  await db.query('set local role authenticated');
  await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: U.admin[0], email: U.admin[1], role: 'authenticated', aal: 'aal1' })]);
  await assert.rejects(db.query('select * from public.mom_admin_get()'), /Somente o administrador/);
  await db.query('rollback');

  const tok = (await asCommit('admin', 'select token from public.mom_admin_get()')).rows[0].token;
  assert.ok(tok.length >= 64, 'código longo e aleatório');
  assert.equal((await as('anon', 'select public.mom_ler($1) r', [tok])).rows[0].r.aberto, false, 'sem envio: formulário fechado');
  const lote = { id: 'L1', its: [{ id: 'i0', dm: '28/12', d: 'VASCO', pa: '', v: 5000 }, { id: 'i1', dm: '29/12', d: 'DROGARIA', pa: '', v: 2089 }],
    cats: [{ id: 'c1', n: 'Compras', g: 'p', R: 3100 }, { id: 'c2', n: 'Academia', g: 'p', R: 2200 }, { id: 'c3', n: 'Luz', g: 'o', R: 1800 }] };
  await asCommit('admin', 'select public.mom_admin_set($1, true)', [JSON.stringify(lote)]);
  const lido = (await as('anon', 'select public.mom_ler($1) r', [tok])).rows[0].r;
  assert.equal(lido.aberto, true);
  assert.deepEqual(Object.keys(lido).sort(), ['aberto', 'lote', 'respondido']);
  assert.deepEqual(lido.lote, lote);
  // código errado ou curto: nada
  assert.equal((await as('anon', 'select public.mom_ler($1) r', [tok.slice(0, -1) + (tok.endsWith('a') ? 'b' : 'a')])).rows[0].r, null);
  assert.equal((await as('anon', "select public.mom_ler('abc') r")).rows[0].r, null);
  // respostas: até 3 categorias por gasto, só as do formulário, só gastos do envio
  const resp = (r, c = null, id = 'L1') => anonCommit('select public.mom_responder($1, $2, $3, $4)', [tok, id, JSON.stringify(r), c && JSON.stringify(c)]);
  await denied(resp({ i0: ['c1', 'c2', 'c3', 'c1'] }), /no máximo 3/);
  await denied(resp({ i0: ['outra'] }), /fora do formulário/);
  await denied(resp({ i9: ['c1'] }), /inválidas/);
  await denied(resp({ i0: ['c1'] }, { 'c2|x': 100 }), /Coberturas inválidas/);
  await denied(resp({ i0: ['c1'] }, { 'c2|c1': -5 }), /Coberturas inválidas/);
  await denied(resp({ i0: ['c1'] }, null, 'L0'), /mudaram/);
  await resp({ i0: ['c2'], i1: ['c1'] }, { 'c2|c1': 1000, 'c2|c3': 1800 });
  const r = (await asCommit('admin', 'select * from public.mom_admin_get()')).rows[0];
  assert.equal(r.lote_id, 'L1');
  assert.deepEqual(r.resp, { i0: ['c2'], i1: ['c1'] });
  assert.deepEqual(r.cov, { 'c2|c1': 1000, 'c2|c3': 1800 });
  assert.ok(r.preenchido_dia);
  // outra família não vê o link nem as respostas da primeira (o admin só usa o da própria família)
  await denied(as('tiF2', 'select * from public.mom_admin_get()'), /Somente o administrador/);
  // link fechado: não mostra nem aceita respostas
  await asCommit('admin', 'select public.mom_admin_set(null, false)');
  assert.equal((await as('anon', 'select public.mom_ler($1) r', [tok])).rows[0].r.aberto, false);
  await denied(resp({ i0: ['c1'] }), /fechado/);
  // novo envio apaga as respostas antigas
  await asCommit('admin', 'select public.mom_admin_set($1, true)', [JSON.stringify(Object.assign({}, lote, { id: 'L2' }))]);
  const r2 = (await asCommit('admin', 'select * from public.mom_admin_get()')).rows[0];
  assert.equal(r2.lote_id, 'L2'); assert.equal(r2.resp, null); assert.equal(r2.cov, null);
  await denied(asCommit('admin', "select public.mom_admin_set('{\"id\":\"L3\"}', true)"), /inválido/);
});
