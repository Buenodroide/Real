// MOM: contas da página do link iguais às do protótipo aprovado
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dividir, deficits, preencher, situacao, montarLote, saldos } from '../../src/mom/logica.js';

const lote = { id: 'L1', its: [{ id: 'i0', v: 5000 }, { id: 'i1', v: 2089 }, { id: 'i2', v: -1000 }],
  cats: [{ id: 'c1', g: 'p', R: 3100 }, { id: 'c2', g: 'p', R: 2200 }, { id: 'c3', g: 'o', R: 1800 }, { id: 'c4', g: 'o', R: 0 }] };

test('divide em partes iguais; a primeira leva os centavos', () => {
  assert.deepEqual(dividir(1000, 3), [334, 333, 333]);
  assert.deepEqual(dividir(-1001, 2), [-501, -500]);
});

test('sem déficit, não pede cobertura', () => {
  assert.equal(deficits(lote, { i1: ['c1'] }).defs.length, 0);
});

test('déficit só nas categorias atingidas; fontes só do formulário com saldo', () => {
  const m = deficits(lote, { i0: ['c2'], i1: ['c1'] });
  assert.deepEqual(m.defs, [{ c: 'c2', need: 2800 }]);
  assert.deepEqual(m.srcs, [{ c: 'c3', cap: 1800 }, { c: 'c1', cap: 1011 }]);
  const V = preencher(m, 'maior');
  assert.deepEqual(V, { 'c2|c3': 1800, 'c2|c1': 1000 });
  assert.equal(situacao(m, V).falta, 0);
  const P = preencher(m, 'prop');
  assert.equal(Object.values(P).reduce((a, b) => a + b, 0), 2800);
});

test('estorno devolve saldo; quando as reservas não bastam, pode enviar com o resto para o administrador', () => {
  assert.equal(deficits(lote, { i2: ['c4'] }).defs.length, 0);
  const m = deficits(lote, { i0: ['c4'] });
  assert.equal(situacao(m, preencher(m, 'maior')).falta, 0);
  const big = deficits({ its: [{ id: 'a', v: 99999 }], cats: lote.cats }, { a: ['c4'] });
  const s2 = situacao(big, preencher(big, 'maior'));
  assert.ok(s2.falta > 0 && s2.pode);
  assert.equal(situacao(big, {}).pode, false);
});

test('o envio leva só gastos, nomes e saldos das categorias do formulário', () => {
  const L = montarLote({ id: 'L1', its: [{ id: 'i0', dm: '28/12', d: 'X', pa: '', v: 10, k: 'chave', on: true, dup: false }] },
    [{ id: 'c1', n: 'Compras', g: 'p' }], () => ({ D: 500.2, R: 1234.4 }));
  assert.deepEqual(L, { id: 'L1', its: [{ id: 'i0', dm: '28/12', d: 'X', pa: '', v: 10 }], cats: [{ id: 'c1', n: 'Compras', g: 'p', D: 500, R: 1234 }] });
});

test('o gasto sai primeiro do disponível e depois da reserva; só há déficit quando os dois acabam', () => {
  const L = { its: [{ id: 'a', v: 3000 }, { id: 'b', v: 1000 }], cats: [{ id: 'x', g: 'p', D: 2000, R: 500 }, { id: 'y', g: 'p', D: 100, R: 900 }] };
  assert.deepEqual(saldos(L, { a: ['x'] }).S.x, { D: 0, R: -500 });
  assert.deepEqual(saldos(L, { b: ['x'] }).S.x, { D: 1000, R: 500 });
  assert.deepEqual(deficits(L, { b: ['x'] }).defs, []);
  const m = deficits(L, { a: ['x'] });
  assert.deepEqual(m.defs, [{ c: 'x', need: 500 }]);
  assert.deepEqual(m.srcs, [{ c: 'y', cap: 900 }]);
});
