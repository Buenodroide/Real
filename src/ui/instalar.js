// Botão "Instalar o app" (tela Entrar e Config. › Sua conta).
// Android e computador (Chrome, Edge, Samsung Internet): o botão abre a instalação do navegador.
// iPhone, iPad e Firefox não deixam instalar por botão: aí ele mostra o passo a passo.
import { h } from 'preact';
import { useState, useEffect } from 'preact/hooks';

const estado = () => window.__realInstalar || (window.__realInstalar = { pedido: null, instalado: false });

export function prepararInstalacao(win = window) {
  if ('serviceWorker' in navigator && win.location.protocol === 'https:') {
    win.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
}

// em que aparelho estamos (exportado para os testes)
export function aparelho({ ua = navigator.userAgent, plataforma = navigator.platform, toques = navigator.maxTouchPoints || 0 } = {}) {
  const ios = /iPhone|iPad|iPod/.test(ua) || ((plataforma === 'MacIntel' || /Macintosh/.test(ua)) && toques > 1); // iPad novo se diz Mac
  const android = /Android/.test(ua);
  const movel = ios || android || /Mobi|Tablet/.test(ua);
  const safari = ios && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  return { ios, android, movel, safari };
}

const abertoPeloIcone = () => (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;

// o botão aparece? (exportado para os testes)
export function mostrarBotao({ instalado, temPedido, movel }) {
  if (instalado) return false;
  return movel || temPedido;
}

// abre a instalação do navegador, ou devolve 'instrucoes' quando é preciso mostrar o caminho
export async function instalar() {
  const r = estado();
  if (!r.pedido) return 'instrucoes';
  const p = r.pedido; r.pedido = null; // o aviso só pode ser usado uma vez
  await p.prompt();
  const escolha = await p.userChoice.catch(() => null);
  if (escolha && escolha.outcome === 'accepted') r.instalado = true;
  window.dispatchEvent(new Event('real-instalar'));
  return r.instalado ? 'instalado' : 'recusado';
}

function usarInstalacao() {
  const [, set] = useState(0);
  useEffect(() => { const f = () => set((n) => n + 1); window.addEventListener('real-instalar', f); return () => window.removeEventListener('real-instalar', f); }, []);
  const r = estado();
  const ap = aparelho();
  return { visivel: mostrarBotao({ instalado: r.instalado || abertoPeloIcone(), temPedido: !!r.pedido, movel: ap.movel }), ...ap };
}

export function useBotaoInstalar() { return usarInstalacao().visivel; }

// passo a passo quando o navegador não instala por botão
export function InstrucoesInstalar({ onFechar }) {
  const ap = aparelho();
  const passos = ap.ios
    ? ['No Safari, toque em Compartilhar (o quadrado com a seta para cima).', 'Toque em "Adicionar à Tela de Início".', 'Toque em "Adicionar".']
    : ['Toque no menu ⋮ do navegador.', 'Toque em "Instalar app" (ou "Adicionar à tela inicial").', 'Toque em "Instalar".'];
  return h('div', { class: 'ov', style: 'position:fixed;z-index:60', onClick: (e) => { if (e.target === e.currentTarget) onFechar(); } },
    h('div', { class: 'sh', role: 'dialog', 'aria-label': 'Instalar o Real' },
      h('b', { style: 'font-size:17px' }, 'Instalar o Real'),
      h('ol', { style: 'margin:10px 0 0;padding-left:20px;line-height:1.55' }, passos.map((p) => h('li', { style: 'margin-bottom:6px' }, p))),
      ap.ios && !ap.safari ? h('p', { style: 'margin:8px 0 0;color:#ffcc66' }, 'No iPhone e no iPad, a instalação precisa ser feita pelo Safari. Abra este endereço no Safari.') : null,
      ap.ios && ap.safari ? h('p', { class: 'mut', style: 'margin:8px 0 0' }, 'No iPhone e no iPad, a instalação é sempre pelo Safari.') : null,
      h('p', { class: 'mut', style: 'margin:8px 0 0' }, 'Instalado, o Real abre em tela cheia pelo ícone.'),
      h('button', { class: 'go', style: 'margin-top:14px', onClick: onFechar }, 'Entendi')));
}

const ICONE_BAIXAR = h('svg', { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' },
  h('path', { d: 'M12 3v12' }), h('path', { d: 'm7 10 5 5 5-5' }), h('path', { d: 'M5 21h14' }));

// botão discreto da tela Entrar
export function BotaoInstalar() {
  const { visivel } = usarInstalacao();
  const [passos, setPassos] = useState(false);
  if (!visivel && !passos) return null;
  const clicar = async () => { if ((await instalar()) === 'instrucoes') setPassos(true); };
  return h('div', null,
    visivel ? h('button', { type: 'button', onClick: clicar, style: 'display:inline-flex;align-items:center;gap:8px;margin-top:16px;padding:8px 14px;border:1px solid #2a3a4c;border-radius:12px;color:#3ee0d0;font-size:14px' }, ICONE_BAIXAR, 'Instalar o app') : null,
    passos ? h(InstrucoesInstalar, { onFechar: () => setPassos(false) }) : null);
}

// para as Configurações (componente de classe): mesma regra, sem hook
export function podeInstalar() {
  const r = estado();
  return mostrarBotao({ instalado: r.instalado || abertoPeloIcone(), temPedido: !!r.pedido, movel: aparelho().movel });
}
