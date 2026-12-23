// Administração e membros: as ações das telas aprovadas viram as funções certas do banco.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import core from '../../src/core/real-core.cjs';
import { montarPlat, operacoes, aplicarAcao } from '../../src/data/plat.js';

const F1 = 'f-1', F2 = 'f-2';
const dados = {
  families: [{ id: F1, name: 'Família Silva', status: 'ativa' }, { id: F2, name: 'Família Andrade', status: 'ativa' }],
  members: [
    { family_id: F1, user_id: 'u1', email: 'eu@x.com', name: 'Eu', role: 'titular' },
    { family_id: F1, user_id: 'u2', email: 'ana@x.com', name: 'Ana', role: 'editor' },
    { family_id: F2, user_id: 'u3', email: 'rui@x.com', name: 'Rui', role: 'titular' },
    { family_id: F2, user_id: 'u4', email: 'lia@x.com', name: '', role: 'leitura' },
  ],
  familyInvites: [{ id: 'fi1', family_id: F1, email: 'bia@x.com', role: 'leitura', expires_at: '2027-03-15T12:00:00Z' }],
  platformInvites: [{ id: 'pi1', email: 'novo@x.com', expires_at: '2027-03-12T12:00:00Z' }],
  users: [{ nome: 'Eu', email: 'eu@x.com', familia: 'Família Silva', papel: 'Titular', situacao: 'Ativo', ultimo_acesso: '2027-03-09T13:00:00Z', acessos_45d: 3 }],
  accesses: [{ data_hora: '2027-03-09T13:00:00Z', nome: 'Eu', email: 'eu@x.com', familia: 'Família Silva' }],
};
const eu = { family_id: F1, user_id: 'u1' };

function app(admin = true) {
  const c = new core.Component({ startOnboarding: false, admin });
  c.setState = function (u) { Object.assign(this.state, typeof u === 'function' ? u(this.state) : u); };
  c.toast = (m) => { c.lastToast = m; };
  c.state.today = '2027-03-10';
  c.state.plat = montarPlat(dados, eu, {}, new Date('2027-03-10T15:00:00'));
  c.state.pg = 'admin';
  const calls = [];
  c.pd = (fn, ok) => aplicarAcao(c, fn, ok, {
    executar: async (n, a) => { calls.push([n, a]); },
    recarregar: async (ui) => { c.state.plat = montarPlat(dados, eu, ui); },
  });
  return { c, calls, vm: () => c.renderVals() };
}

test('a tela de administração mostra as famílias do banco', () => {
  const { vm } = app();
  const p = vm().plat;
  assert.deepEqual(p.fams.map((f) => f.n), ['Família Silva', 'Família Andrade', 'Convite para novo@x.com']);
  assert.equal(p.fams[0].own, true);
  assert.ok(p.fams[2].st.startsWith('Convite enviado em 05/03'));
  assert.equal(p.famMem.length, 3);
  assert.equal(p.famMem[2].pend, true);
  assert.equal(p.shU.length, 1);
});

test('cada ação vira a função certa do banco', async () => {
  const { c, calls, vm } = app();
  c.state.plat.newE = 'Nova@X.com'; await vm().plat.invite();
  await vm().plat.fams[1].doSusp();
  await vm().plat.fams[2].resend();
  await vm().plat.fams[2].cancel();
  await vm().plat.fams[1].mem[1].rem();
  vm().plat.fams[1].doDel(); await vm().plat.delOk();
  await vm().plat.famMem[1].setP({ target: { value: 'leitura' } });
  await vm().plat.famMem[1].rem();
  await vm().plat.famMem[2].rem();
  c.state.plat.memE = 'teo@x.com'; c.state.plat.memP = 'editor'; await vm().plat.memInv();
  assert.deepEqual(calls, [
    ['admin_invite_family', { p_email: 'nova@x.com' }],
    ['admin_set_family_status', { p_family: F2, p_status: 'suspensa' }],
    ['admin_resend_invite', { p_id: 'pi1' }],
    ['admin_cancel_invite', { p_id: 'pi1' }],
    ['admin_remove_member', { p_family: F2, p_user: 'u4' }],
    ['admin_delete_family', { p_family: F2 }],
    ['set_member_role', { p_user: 'u2', p_role: 'leitura' }],
    ['remove_member', { p_user: 'u2' }],
    ['cancel_member_invite', { p_id: 'fi1' }],
    ['invite_member', { p_email: 'teo@x.com', p_role: 'editor' }],
  ]);
});

test('regras conferidas na tela antes de ir ao banco', async () => {
  const { c, calls, vm } = app();
  await vm().plat.fams[0].doSusp();
  assert.match(c.lastToast, /própria família/);
  await vm().plat.famMem[0].rem();
  c.state.plat.newE = 'rui@x.com'; await vm().plat.invite();
  assert.match(c.lastToast, /já pertence/);
  assert.equal(calls.length, 0);
});

test('erro do banco aparece para a pessoa e a tela é recarregada', async () => {
  const { c, vm } = app();
  c.pd = (fn, ok) => aplicarAcao(c, fn, ok, {
    executar: async () => { throw new Error('A família precisa de pelo menos um titular.'); },
    recarregar: async (ui) => { c.state.plat = montarPlat(dados, eu, ui); c.reloaded = true; },
  });
  await vm().plat.famMem[1].setP({ target: { value: 'leitura' } });
  assert.match(c.lastToast, /pelo menos um titular/);
  assert.ok(c.reloaded);
});

test('operacoes sem mudança não chama o banco', () => {
  const P = montarPlat(dados, eu);
  assert.deepEqual(operacoes(P, JSON.parse(JSON.stringify(P))), []);
});

test('depois das funções do banco: e-mail do convite e limpeza das contas', async () => {
  const { aposOperacao } = await import('../../src/data/plat.js');
  assert.deepEqual(aposOperacao('admin_invite_family', { p_email: 'a@b.com' }, 'id1'), [['convite', { tipo: 'familia', id: 'id1' }]]);
  assert.deepEqual(aposOperacao('admin_resend_invite', { p_id: 'id2' }, null), [['convite', { tipo: 'familia', id: 'id2' }]]);
  assert.deepEqual(aposOperacao('invite_member', { p_email: 'a@b.com', p_role: 'editor' }, 'id3'), [['convite', { tipo: 'membro', id: 'id3' }]]);
  for (const n of ['admin_delete_family', 'admin_cancel_invite', 'cancel_member_invite', 'remove_member', 'admin_remove_member']) {
    assert.deepEqual(aposOperacao(n, {}, null), [['limpar-contas', {}]], n);
  }
  assert.deepEqual(aposOperacao('set_member_role', {}, null), []);
  assert.deepEqual(aposOperacao('admin_set_family_status', {}, null), []);
});
