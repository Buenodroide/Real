// Instalação no aparelho e "Manter conectado".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aparelho, mostrarBotao } from '../../src/ui/instalar.js';
import { armazenamentoSessao, manterConectado, escolhaManter, escolherManter } from '../../src/data/api.js';

const memoria = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m }; };

test('reconhece iPhone, iPad (que se diz Mac), Android e computador', () => {
  const iphone = aparelho({ ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1' });
  assert.deepEqual([iphone.ios, iphone.movel, iphone.safari], [true, true, true]);
  const chromeIphone = aparelho({ ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 CriOS/131.0 Mobile/15E148 Safari/604.1' });
  assert.equal(chromeIphone.safari, false);
  const ipad = aparelho({ ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15', plataforma: 'MacIntel', toques: 5 });
  assert.deepEqual([ipad.ios, ipad.movel], [true, true]);
  const mac = aparelho({ ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15', plataforma: 'MacIntel', toques: 0 });
  assert.equal(mac.movel, false);
  const android = aparelho({ ua: 'Mozilla/5.0 (Linux; Android 15; SM-S921B) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36' });
  assert.deepEqual([android.android, android.movel, android.ios], [true, true, false]);
  const tabletAndroid = aparelho({ ua: 'Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 Chrome/131.0 Safari/537.36' });
  assert.equal(tabletAndroid.movel, true);
  const pc = aparelho({ ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36' });
  assert.equal(pc.movel, false);
});

test('manter conectado: sessão guardada no aparelho', () => {
  const local = memoria(), aba = memoria();
  escolherManter(true, local);
  const s = armazenamentoSessao(local, aba);
  s.setItem('sb-token', 'abc');
  assert.equal(local.getItem('sb-token'), 'abc');
  assert.equal(aba.getItem('sb-token'), null);
  assert.equal(s.getItem('sb-token'), 'abc');
  assert.equal(escolhaManter(local), true);
});

test('sem manter conectado: sessão só nesta aba, e nada fica no aparelho', () => {
  const local = memoria(), aba = memoria();
  local.setItem('sb-token', 'velho'); // sessão de antes da escolha
  escolherManter(false, local);
  const s = armazenamentoSessao(local, aba);
  s.setItem('sb-token', 'novo');
  assert.equal(aba.getItem('sb-token'), 'novo');
  assert.equal(local.getItem('sb-token'), null, 'a cópia guardada no aparelho sai');
  assert.equal(escolhaManter(local), false);
});

test('Sair apaga a sessão dos dois lugares', () => {
  const local = memoria(), aba = memoria();
  local.setItem('sb-token', 'a'); aba.setItem('sb-token', 'b');
  armazenamentoSessao(local, aba).removeItem('sb-token');
  assert.equal(local.getItem('sb-token'), null);
  assert.equal(aba.getItem('sb-token'), null);
});

test('conta aberta antes da opção existir continua conectada; a tela Entrar começa desmarcada', () => {
  const local = memoria();
  assert.equal(manterConectado(local), true);
  assert.equal(escolhaManter(local), false);
});

test('botão de instalar: celular e tablet sempre; computador só com o aviso do navegador; nunca depois de instalado', () => {
  assert.equal(mostrarBotao({ instalado: false, temPedido: false, movel: true }), true);
  assert.equal(mostrarBotao({ instalado: false, temPedido: false, movel: false }), false);
  assert.equal(mostrarBotao({ instalado: false, temPedido: true, movel: false }), true);
  assert.equal(mostrarBotao({ instalado: true, temPedido: true, movel: true }), false);
});
