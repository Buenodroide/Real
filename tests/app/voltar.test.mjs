import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deslizeDaBorda, ligarVoltar } from '../../src/ui/voltar.js';

test('deslize a partir da borda esquerda ou direita conta como voltar', () => {
  assert.equal(deslizeDaBorda({ x0: 5, y0: 300, x1: 120, y1: 310, largura: 390 }), true);
  assert.equal(deslizeDaBorda({ x0: 385, y0: 300, x1: 260, y1: 290, largura: 390 }), true);
  assert.equal(deslizeDaBorda({ x0: 60, y0: 300, x1: 200, y1: 300, largura: 390 }), false, 'longe da borda');
  assert.equal(deslizeDaBorda({ x0: 5, y0: 300, x1: 40, y1: 300, largura: 390 }), false, 'curto demais');
  assert.equal(deslizeDaBorda({ x0: 5, y0: 300, x1: 100, y1: 420, largura: 390 }), false, 'rolagem vertical');
});

function janela() {
  const pilha = [null], ouv = {};
  const win = {
    navigator: { userAgent: 'Android' }, innerWidth: 390, matchMedia: () => ({ matches: false }),
    addEventListener: (n, f) => { (ouv[n] = ouv[n] || []).push(f); }, removeEventListener: (n, f) => { ouv[n] = (ouv[n] || []).filter((x) => x !== f); },
    history: {
      get state() { return pilha[pilha.length - 1]; },
      pushState: (s) => pilha.push(s),
      back: () => { pilha.pop(); (ouv.popstate || []).forEach((f) => f()); },
    },
  };
  return { win, pilha, gesto: () => win.history.back() };
}

test('o gesto volta uma tela e repõe a entrada; na tela inicial deixa o aparelho sair', () => {
  const { win, pilha, gesto } = janela();
  let telas = 2, saiu = false;
  const desligar = ligarVoltar(() => { if (telas > 0) { telas--; return true; } saiu = true; return false; }, { win });
  assert.equal(pilha.length, 2);
  gesto(); assert.equal(telas, 1); assert.equal(pilha.length, 2);
  gesto(); assert.equal(telas, 0); assert.equal(pilha.length, 2);
  gesto(); assert.equal(saiu, true); assert.ok(pilha.length < 2, 'saiu do app');
  desligar();
});
