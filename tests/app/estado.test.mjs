// Estado do app real: família nova, ida e volta pelo banco, diferença do extrato.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import core from '../../src/core/real-core.cjs';
import { realSeed } from '../../src/data/real-seed.js';
import { familyDoc, loadState, diffLed, prefsOf, FAMILY_KEYS, canon } from '../../src/data/split.js';

const PAGES = ['lancar', 'plano', 'rd', 'extras', 'ia', 'parc', 'prog', 'graf', 'inflacao', 'reserva', 'futuro', 'gp', 'proj', 'padrao', 'saldo', 'cred', 'config', 'admin'];

function mk(state) {
  const c = new core.Component({ startOnboarding: true, admin: false });
  c.setState = function (u) { Object.assign(this.state, typeof u === 'function' ? u(this.state) : u); };
  c.toast = (m) => { c.lastToast = m; };
  if (state) c.state = state;
  return c;
}
const vmJSON = (c) => JSON.stringify(c.renderVals(), (k, v) => (typeof v === 'function' ? undefined : v));

test('família nova começa na configuração inicial, sem exemplos da simulação', () => {
  const s = realSeed(core, '2027-03-10');
  assert.equal(s.scr, 'onb');
  for (const k of ['progs', 'parcs', 'gp', 'extras', 'led']) assert.equal(s[k].length, 0, k);
  assert.ok(s.ia.every((x) => x.dt >= '2027-03-10'), 'despesas anuais a partir de hoje');
  assert.ok(!JSON.stringify(s.banks).includes('Bradesco'));
  assert.ok(s.cats.every((c) => c.r0 === '0'));
  const c = mk(s);
  for (let step = 0; step < 7; step++) { c.state.step = step; c.renderVals(); }
});

test('concluir a configuração inicial e usar todas as telas', () => {
  const c = mk(realSeed(core, '2027-03-10'));
  c.finishOnb(true);
  assert.equal(c.state.scr, 'app');
  for (const pg of PAGES) { c.state.pg = pg; c.renderVals(); }
  // o tempo passa: virada do mês e eventos automáticos, sem erro
  c.up((s) => { s.today = '2027-05-02'; });
  assert.ok(c.state.led.some((e) => e.t === 'vir'), 'houve virada');
  for (const pg of PAGES) { c.state.pg = pg; c.renderVals(); }
});

test('ida e volta pelo banco mantém as telas iguais', () => {
  const c = mk(realSeed(core, '2027-03-10'));
  c.finishOnb(true);
  c.up((s) => { s.today = '2027-04-15'; });
  const S = c.state;
  const doc = JSON.parse(JSON.stringify(familyDoc(S)));
  const entries = S.led.map((e, i) => ({ id: e.id, seq: i, data: JSON.parse(JSON.stringify(e)) }));
  const prefs = JSON.parse(JSON.stringify(prefsOf(S)));
  const base = realSeed(core, '2027-04-15');
  const S2 = loadState(base, doc, entries, prefs);
  const c2 = mk(S2);
  // só da tela: data sugerida para perguntar de novo e mês escolhido na projeção
  Object.assign(c.state, { recDate: S2.recDate, fM: S2.fM });
  for (const pg of PAGES) {
    c.state.pg = pg; c2.state.pg = pg;
    assert.equal(vmJSON(c2), vmJSON(c), pg);
  }
  assert.ok(FAMILY_KEYS.every((k) => !(k in prefs)));
});

test('família sem configuração salva abre a configuração inicial', () => {
  const S = loadState(realSeed(core, '2027-03-10'), {}, [{ id: 'x', seq: 0, data: { id: 'x' } }], {});
  assert.equal(S.scr, 'onb');
  assert.equal(S.led.length, 0);
});

test('diferença do extrato: novos, alterados e apagados; ordem estável', () => {
  const a = { id: 'a', t: 'buy', v: 1 }, b = { id: 'b', t: 'buy', v: 2 };
  let r = diffLed(new Map(), new Map(), 0, [a, b]);
  assert.deepEqual(r.upserts.map((u) => [u.id, u.seq]), [['a', 0], ['b', 1]]);
  const saved = new Map([['a', canon(a)], ['b', canon(b)]]);
  const seqs = new Map([['a', 0], ['b', 1]]);
  r = diffLed(saved, seqs, 2, [a, { ...b, v: 3 }, { id: 'c', t: 'buy', v: 4 }]);
  assert.deepEqual(r.upserts.map((u) => [u.id, u.seq]), [['b', 1], ['c', 2]]);
  assert.deepEqual(r.deletes, []);
  r = diffLed(saved, seqs, 2, [b]);
  assert.deepEqual(r.upserts, []);
  assert.deepEqual(r.deletes, ['a']);
});

test('IPCA do banco substitui os índices simulados; sem dados, nada é inventado', async () => {
  const { makeCore } = (await import('../../src/core/real-core.cjs')).default;
  const c = makeCore(class { constructor(p) { this.props = p; } });
  const S = { today: '2026-12-23' };
  assert.equal(c.ipcaOut(S, 2026 * 12 + 10), true, 'protótipo: simulado');
  c.setIpca({});
  assert.equal(c.ipcaOut(S, 2026 * 12 + 10), false, 'sem dados do IBGE, mês não divulgado');
  assert.equal(c.ipcaLast(S) < 2023 * 12, true);
  c.setIpca({ geral: { '2026-10': 0.09, '2026-11': 0.39 } });
  assert.equal(c.ipcaOut(S, 2026 * 12 + 10), true, 'novembro divulgado');
  assert.equal(c.ipcaOut(S, 2026 * 12 + 11), false, 'dezembro ainda não');
  assert.equal(c.ipcaLast(S), 2026 * 12 + 10);
});

test('exportação: JSON com tudo da família e CSV legível no Excel', async () => {
  const { exportJson, exportCsv } = await import('../../src/data/exportar.js');
  const c = mk(realSeed(core, '2026-12-20'));
  c.finishOnb(true);
  c.state.led.push({ id: 'buy:x', t: 'buy', dt: '2026-12-20', c: c.state.cats[0].id, b: c.state.banks[0].id, v: 4590, d: 'Mercado; "promoção"' });
  const j = JSON.parse(exportJson(c.state, { agora: '2026-12-23T10:00:00Z', familia: 'Família Teste', email: 'a@b.com' }));
  assert.equal(j.formato, 'real-exportacao-v1');
  assert.equal(j.registros.length, c.state.led.length);
  assert.deepEqual(Object.keys(j.configuracao).sort(), Object.keys(familyDoc(c.state)).sort());
  const csv = exportCsv(c.state);
  assert.ok(csv.startsWith('\ufeffData;Tipo;Descrição;Valor (R$)'));
  const linha = csv.split('\r\n').find((l) => l.includes('buy:x'));
  assert.equal(linha, `2026-12-20;Compra;"Mercado; ""promoção""";45,90;${c.state.cats[0].n};${c.state.banks[0].n};;;buy:x`);
});
