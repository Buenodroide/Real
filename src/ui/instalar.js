// Instalar o Real no aparelho (celular, tablet ou computador).
// Android e computador (Chrome, Edge): o navegador oferece a instalação e o botão a abre.
// iPhone e iPad: o Safari não deixa abrir a instalação por botão, então mostramos o caminho.
import { h } from 'preact';
import { useState, useEffect } from 'preact/hooks';

let pedido = null; // evento beforeinstallprompt guardado
const ouvintes = new Set();
const avisar = () => ouvintes.forEach((f) => f());

export function prepararInstalacao(win = window) {
  win.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); pedido = e; avisar(); });
  win.addEventListener('appinstalled', () => { pedido = null; avisar(); });
  if ('serviceWorker' in navigator && win.location.protocol === 'https:') {
    win.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
}

// em que aparelho estamos (exportado para os testes)
export function aparelho({ ua = navigator.userAgent, toques = navigator.maxTouchPoints || 0, instalado = false } = {}) {
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && toques > 1); // iPad novo se diz Mac
  const android = /Android/.test(ua);
  const movel = ios || android || /Mobi|Tablet/.test(ua);
  const safari = ios && !/CriOS|FxiOS|EdgiOS/.test(ua);
  return { ios, android, movel, safari, instalado };
}

const estaInstalado = () => (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
const CHAVE_ADIAR = 'real:instalar:adiado';
const adiado = () => { try { return Number(localStorage.getItem(CHAVE_ADIAR) || 0) > Date.now(); } catch { return false; } };

// abre a instalação do navegador, ou devolve 'instrucoes' quando é preciso mostrar o caminho
export async function instalar() {
  if (pedido) {
    const p = pedido; pedido = null; avisar();
    await p.prompt();
    const r = await p.userChoice.catch(() => null);
    return r && r.outcome === 'accepted' ? 'instalado' : 'recusado';
  }
  return 'instrucoes';
}

function usarEstado() {
  const [, set] = useState(0);
  useEffect(() => { const f = () => set((n) => n + 1); ouvintes.add(f); return () => ouvintes.delete(f); }, []);
  return { podeAbrir: !!pedido, ...aparelho({ instalado: estaInstalado() }) };
}

// passo a passo quando o navegador não abre a instalação sozinho
export function InstrucoesInstalar({ onFechar }) {
  const ap = aparelho();
  const passos = ap.ios
    ? (ap.safari
      ? ['Toque no botão Compartilhar (o quadrado com a seta para cima), na barra do Safari.', 'Role a lista e toque em "Adicionar à Tela de Início".', 'Toque em "Adicionar". O ícone do Real aparece na tela do aparelho.']
      : ['Toque no botão Compartilhar (o quadrado com a seta para cima), ao lado do endereço.', 'Toque em "Adicionar à Tela de Início". Se não aparecer, abra este endereço no Safari e faça por lá.', 'Toque em "Adicionar".'])
    : ap.android
      ? ['Toque no menu do navegador (os três pontinhos ⋮, no canto de cima).', 'Toque em "Instalar app" ou "Adicionar à tela inicial".', 'Confirme. O ícone do Real aparece na tela do aparelho.']
      : ['No Chrome ou no Edge, clique no ícone de instalar, no fim da barra de endereço (um monitor com uma seta), ou no menu ⋮ › "Instalar Real".', 'Confirme. O Real abre na própria janela, como um programa.'];
  return h('div', { class: 'ov', style: 'position:fixed;z-index:60', onClick: (e) => { if (e.target === e.currentTarget) onFechar(); } },
    h('div', { class: 'sh', role: 'dialog', 'aria-label': 'Instalar o Real' },
      h('b', { style: 'font-size:17px' }, 'Instalar o Real neste aparelho'),
      h('ol', { style: 'margin:10px 0 0;padding-left:20px;line-height:1.55' }, passos.map((p) => h('li', { style: 'margin-bottom:6px' }, p))),
      h('p', { class: 'mut', style: 'margin:8px 0 0' }, 'Depois, abra o Real pelo ícone: ele funciona em tela cheia, como um aplicativo.'),
      h('button', { class: 'go', style: 'margin-top:14px', onClick: onFechar }, 'Entendi')));
}

// faixa no celular e no tablet, enquanto o Real não estiver instalado
export function FaixaInstalar() {
  const st = usarEstado();
  const [fechada, setFechada] = useState(adiado());
  const [passos, setPassos] = useState(false);
  if (st.instalado || !st.movel || (fechada && !passos)) return null;
  const clicar = async () => { if ((await instalar()) === 'instrucoes') setPassos(true); };
  const agoraNao = () => { try { localStorage.setItem(CHAVE_ADIAR, String(Date.now() + 14 * 864e5)); } catch {} setFechada(true); };
  return h('div', null,
    fechada ? null : h('div', { role: 'region', 'aria-label': 'Instalar o Real', style: 'position:fixed;left:10px;right:10px;top:calc(10px + env(safe-area-inset-top));z-index:50;display:flex;align-items:center;gap:10px;background:#0e141c;border:1px solid #2a3a4c;border-radius:14px;padding:10px 12px;box-shadow:0 8px 24px rgba(0,0,0,.5);max-width:520px;margin:0 auto' },
      h('img', { src: 'real-icon-app.webp', width: 36, height: 36, alt: '', style: 'border-radius:9px;flex:none' }),
      h('span', { style: 'flex:1;font-size:13.5px;line-height:1.35' }, h('b', null, 'Instale o Real'), h('br'), h('span', { class: 'mut' }, 'Abra direto pelo ícone, em tela cheia.')),
      h('button', { class: 'go', style: 'width:auto;height:40px;margin:0;padding:0 16px;font-size:15px;border-radius:12px', onClick: clicar }, 'Instalar'),
      h('button', { 'aria-label': 'Agora não', style: 'color:#8696aa;font-size:20px;padding:4px 6px', onClick: agoraNao }, '×')),
    passos ? h(InstrucoesInstalar, { onFechar: () => setPassos(false) }) : null);
}
