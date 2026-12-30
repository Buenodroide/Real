// Página do link do MOM: quem usa o cartão adicional escolhe até 3 categorias por gasto e,
// se faltar saldo, cobre com as reservas das categorias do formulário. Não precisa de login:
// o código do link (depois do #, que não vai para servidores nem registros) é a autorização.
import { saldos, deficits, preencher, situacao } from './logica.js';

const URL_SB = process.env.REAL_SUPABASE_URL;
const CHAVE = process.env.REAL_SUPABASE_ANON_KEY;
const raiz = document.getElementById('mom');
const token = decodeURIComponent((location.hash || '').slice(1)).trim();
const brl = (c) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

async function chamar(fn, args) {
  const r = await fetch(`${URL_SB}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: CHAVE, Authorization: `Bearer ${CHAVE}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error((j && j.message) || 'Não foi possível falar com o servidor. Tente de novo.');
  return j;
}

function el(tag, a, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(a || {})) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') e.style.cssText = v;
    else e.setAttribute(k, v);
  }
  for (const f of filhos.flat()) if (f != null && f !== false) e.append(f);
  return e;
}

let lote = null, resp = {}, outras = {}, V = null, jaRespondido = false, enviando = false;
const nome = (c) => (lote.cats.find((x) => x.id === c) || {}).n || '';

function aviso(t) {
  const a = el('div', { class: 'toast' }, t);
  document.body.append(a);
  setTimeout(() => a.remove(), 4000);
}

function mostrar(...filhos) { raiz.replaceChildren(...filhos.flat(2).filter((f) => f != null && f !== false)); window.scrollTo(0, 0); }

function telaMensagem(tit, txt) {
  mostrar(el('div', { class: 'card' }, el('b', { class: 'br', style: 'font-size:18px' }, tit), el('p', { class: 'mut' }, txt)));
}

// disponível (azul-claro) e reserva (verde) de cada categoria, já com as escolhas feitas até agora
function valores(s) {
  return el('span', { class: 'vals' },
    el('span', { style: 'color:#7dd3fc' }, brl(s.D) + ' (disp)'),
    el('span', { style: `color:${s.R < 0 ? '#ff5a5a' : '#4ade80'}` }, brl(s.R) + ' (reserva)'));
}

function opcao(it, c, S) {
  const l = resp[it.id] || [], on = l.indexOf(c.id) >= 0;
  return el('button', {
    class: 'op', style: c.g === 'o' ? 'padding-left:14px' : '',
    onclick: () => {
      const a = (resp[it.id] || []).slice(), i = a.indexOf(c.id);
      if (i >= 0) a.splice(i, 1); else { if (a.length >= 3) return aviso('No máximo 3 categorias por gasto.'); a.push(c.id); }
      resp[it.id] = a; telaEscolhas();
    },
  }, el('span', { class: 'dot' + (on ? ' on' : '') }), el('span', { style: 'flex:1;min-width:0' }, c.n), valores(S[c.id]));
}

function telaEscolhas() {
  const prin = lote.cats.filter((c) => c.g === 'p'), out = lote.cats.filter((c) => c.g === 'o');
  const S = saldos(lote, resp).S;
  mostrar(
    el('b', { class: 'br', style: 'font-size:18px' }, 'MOM'),
    el('p', { class: 'mut', style: 'margin:2px 0 8px' }, 'Escolha até 3 categorias para cada gasto. O valor é dividido em partes iguais entre as categorias escolhidas. Ao lado de cada categoria, o que ainda há disponível e na reserva, já contando as escolhas feitas aqui.'),
    jaRespondido ? el('p', { style: 'font-size:12.5px;color:#f5b942;margin:0 0 6px' }, 'Estes gastos já foram respondidos. Enviar de novo substitui as respostas anteriores.') : null,
    lote.its.map((it) => {
      const n = (resp[it.id] || []).length, oo = !!outras[it.id];
      return el('div', { class: 'card' },
        el('div', { style: 'display:flex;gap:8px' },
          el('b', { style: 'flex:1;font-size:13.5px' }, `(${it.dm}) - (${it.d}${it.pa ? ' · ' + it.pa : ''}) - (${brl(it.v)})`),
          el('span', { class: 'num', style: `color:${n ? '#3ee0d0' : '#6b7a8e'};font-size:12px` }, n + '/3')),
        prin.map((c) => opcao(it, c, S)),
        out.length ? el('button', { class: 'op', style: 'color:#3ee0d0', onclick: () => { outras[it.id] = !oo; telaEscolhas(); } }, oo ? 'Ocultar outras' : 'Outras') : null,
        oo ? out.map((c) => opcao(it, c, S)) : null);
    }),
    el('button', { class: 'y', style: 'width:100%;margin-top:12px', onclick: aoEnviar }, 'Enviar'),
  );
}

function aoEnviar() {
  if (!lote.its.some((it) => (resp[it.id] || []).length)) return aviso('Escolha a categoria de pelo menos um gasto.');
  const m = deficits(lote, resp);
  if (m.defs.length) { V = {}; return telaCobertura(); }
  V = null; gravar();
}

function telaCobertura() {
  const m = deficits(lote, resp), st = situacao(m, V);
  const sobraTotal = m.srcs.reduce((a, s) => a + s.cap, 0) - m.srcs.reduce((a, s) => a + st.used(s.c), 0);
  mostrar(
    el('b', { class: 'br', style: 'font-size:18px' }, 'Cobrir déficits'),
    el('div', { style: 'display:flex;align-items:baseline;gap:8px;margin-top:4px' }, el('span', { class: 'mut' }, 'Falta cobrir'),
      el('b', { class: 'num br', style: `font-size:20px;color:${st.falta ? '#ff5a5a' : '#22c55e'}` }, brl(st.falta))),
    el('p', { class: 'mut', style: 'margin:4px 0 8px' }, 'Com essas escolhas, algumas categorias ficaram sem saldo. Escolha de quais reservas, entre as categorias do formulário, vem a diferença.'),
    el('div', { style: 'display:flex;gap:8px' },
      el('button', { class: 'b2', style: 'flex:1;color:#3ee0d0', onclick: () => { V = preencher(m, 'maior'); telaCobertura(); } }, 'Da maior reserva'),
      el('button', { class: 'b2', style: 'flex:1;color:#3ee0d0', onclick: () => { V = preencher(m, 'prop'); telaCobertura(); } }, 'Proporcional')),
    m.defs.map((x) => el('div', { class: 'card' },
      el('div', { style: 'display:flex;gap:8px' }, el('b', { style: 'flex:1' }, nome(x.c)),
        el('span', { class: 'mut', style: 'font-size:12px' }, `déficit ${brl(x.need)} · falta ${brl(Math.max(0, x.need - st.got(x.c)))}`)),
      m.srcs.map((s) => {
        const k = x.c + '|' + s.c, outros = st.used(s.c) - (V[k] || 0);
        const inp = el('input', { class: 'in num', inputmode: 'decimal', placeholder: '0', 'aria-label': 'Valor coberto', style: 'width:96px;height:38px;text-align:right' });
        inp.value = V[k] ? (V[k] / 100).toFixed(2).replace('.', ',') : '';
        inp.addEventListener('change', () => {
          const c = Math.round(parseFloat((inp.value || '0').replace(/\./g, '').replace(',', '.')) * 100) || 0;
          const max = Math.min(Math.max(0, s.cap - outros), Math.max(0, x.need - (st.got(x.c) - (V[k] || 0))));
          const v = Math.max(0, Math.min(c, max));
          if (v) V[k] = v; else delete V[k];
          telaCobertura();
        });
        return el('div', { class: 'rw' }, el('span', { style: 'flex:1;min-width:0' }, el('span', { class: 'el', style: 'display:block' }, nome(s.c)),
          el('span', { style: 'font-size:11px;color:#4ade80' }, brl(s.cap) + ' (reserva)')), inp);
      }))),
    st.falta && sobraTotal <= 0 ? el('p', { style: 'margin:8px 0 0;font-size:12.5px;color:#f5b942' }, `As reservas das categorias do formulário não bastam. Os ${brl(st.falta)} que faltam serão resolvidos por quem administra.`) : null,
    st.pode
      ? el('div', { class: 'yn' }, el('button', { class: 'y', onclick: gravar }, 'Enviar'), el('button', { class: 'n', onclick: () => { V = null; telaEscolhas(); } }, 'Voltar'))
      : el('button', { class: 'b2', style: 'width:100%;margin-top:10px', onclick: () => { V = null; telaEscolhas(); } }, 'Voltar e mudar as categorias'),
  );
}

async function gravar() {
  if (enviando) return;
  enviando = true;
  try {
    const r = {};
    for (const it of lote.its) if ((resp[it.id] || []).length) r[it.id] = resp[it.id];
    await chamar('mom_responder', { p_token: token, p_lote_id: lote.id, p_resp: r, p_cov: V && Object.keys(V).length ? V : null });
    telaMensagem('Respostas enviadas', 'Obrigado! As escolhas foram registradas. Pode fechar esta página.');
  } catch (e) {
    aviso(e.message);
  } finally { enviando = false; }
}

async function abrir() {
  if (!token) return telaMensagem('Link incompleto', 'Abra o link completo que você recebeu.');
  try {
    const r = await chamar('mom_ler', { p_token: token });
    if (!r) return telaMensagem('Link inválido', 'Este link não existe. Confira se abriu o link completo que você recebeu.');
    if (!r.aberto) return telaMensagem('Formulário fechado', 'No momento não há gastos para preencher. Quando houver, este mesmo link abre de novo.');
    lote = r.lote; jaRespondido = !!r.respondido; resp = {};
    telaEscolhas();
  } catch (e) { telaMensagem('Sem conexão', e.message); }
}

if (raiz) abrir();
