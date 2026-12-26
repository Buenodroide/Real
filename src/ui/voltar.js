// Voltar à tela anterior pelo gesto do aparelho (deslizar da borda, botão "voltar" do Android)
// e, no iPhone com o app instalado (que não tem esse gesto), por um deslize a partir da borda.
//
// O gesto do sistema chega à página como "voltar no histórico". Guardamos uma entrada extra no
// histórico: quando o gesto a consome, o app volta uma tela e repõe a entrada. Na tela inicial
// (Plano $), onde não há para onde voltar, o gesto segue o comportamento normal do aparelho.

export function deslizeDaBorda({ x0, y0, x1, y1, largura, borda = 24, minimo = 70 }) {
  const daEsquerda = x0 <= borda && x1 - x0 >= minimo;
  const daDireita = x0 >= largura - borda && x0 - x1 >= minimo;
  return (daEsquerda || daDireita) && Math.abs(y1 - y0) < Math.abs(x1 - x0) * 0.6;
}

export function ligarVoltar(voltar, { win = window } = {}) {
  const hist = win.history;
  const MARCA = { real: 'voltar' };
  let saindo = false;
  const armar = () => { try { hist.pushState(MARCA, ''); } catch { /* histórico indisponível */ } };
  if (!(hist.state && hist.state.real === 'voltar')) armar();

  const aoVoltar = () => {
    if (saindo) return;
    if (voltar()) armar();
    else { saindo = true; hist.back(); } // tela inicial: deixa o aparelho seguir (sair do app)
  };
  win.addEventListener('popstate', aoVoltar);

  // iPhone/iPad com o app instalado: o sistema não oferece o gesto, então o app reconhece o deslize
  const nav = win.navigator || {};
  const ios = /iPad|iPhone|iPod/.test(nav.userAgent || '') || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
  const instalado = nav.standalone === true || (win.matchMedia && win.matchMedia('(display-mode: standalone)').matches);
  let ini = null;
  const toque = (e) => {
    const t = e.touches[0];
    // não atrapalha quem está arrastando para reordenar ou mudando a largura das colunas
    ini = t && !(e.target.closest && e.target.closest('.grip, .rz, input, select, textarea')) ? { x: t.clientX, y: t.clientY } : null;
  };
  const fim = (e) => {
    const t = e.changedTouches[0];
    if (ini && t && deslizeDaBorda({ x0: ini.x, y0: ini.y, x1: t.clientX, y1: t.clientY, largura: win.innerWidth })) voltar();
    ini = null;
  };
  const gestoProprio = ios && instalado;
  if (gestoProprio) {
    win.addEventListener('touchstart', toque, { passive: true });
    win.addEventListener('touchend', fim, { passive: true });
  }
  return () => {
    win.removeEventListener('popstate', aoVoltar);
    if (gestoProprio) { win.removeEventListener('touchstart', toque); win.removeEventListener('touchend', fim); }
  };
}
