// Diferenças entre as telas do protótipo e as do app real, aplicadas na montagem do app.
// O modelo aprovado (prototipo/tpl.html) não é editado: cada ajuste aqui é explícito e conferido.
//
// 1. Some o cartão "Simulação (só no protótipo)" (data simulada, avançar dias) e o botão
//    "Refazer configuração inicial" (no app real apagaria os dados da família).
// 2. Some a opção "Usar histórico de exemplo" da Análise de gastos.
// 3. Somem os botões "Simular aceite" de convites (no app real, quem aceita é o convidado).
// 4. O ditado deixa de ser simulado: textos do aviso vêm do app (microfone de verdade).
// 5. Entra o cartão "Sua conta" nas Configurações (segurança, verificação em duas etapas,
//    exportação dos dados da família, sair).
// 6. MOM: o botão da simulação do preenchimento abre o link de verdade.

const isEl = (n) => Array.isArray(n);
const text = (n) => (typeof n === 'string' ? n : n[2].map(text).join(''));

function walk(n, fn, parent = null) {
  if (!isEl(n)) return;
  for (let i = 0; i < n[2].length; i++) {
    const c = n[2][i];
    const r = fn(c, n, i);
    if (r === 'remove') { n[2].splice(i, 1); i--; continue; }
    if (r && r !== true) { n[2][i] = r; continue; }
    walk(c, fn, n);
  }
}

export function ajustar(body) {
  const root = ['#root', {}, body];
  const done = { sim: 0, demo: 0, redo: 0, aceite: 0, voz: 0, conta: 0, mom: 0 };

  walk(root, (c) => {
    if (!isEl(c)) return;
    const [tag, a] = c;
    if (tag === 'div' && a.class === 'card' && text(c).includes('Simulação (só no protótipo)')) { done.sim++; return 'remove'; }
    if (tag === 'button' && a.onClick === '{{inf.togDemo}}') { done.demo++; return 'remove'; }
    if (tag === 'button' && a.onClick === '{{redo}}') { done.redo++; return 'remove'; }
    if (tag === 'sc-if' && /^\{\{[mf]\.pend\}\}$/.test(a.value || '') && text(c).includes('Simular')) { done.aceite++; return 'remove'; }
    if (tag === 'button' && /^\{\{[mf]\.accept\}\}$/.test(a.onClick || '')) { done.aceite++; return 'remove'; }
  });

  walk(root, (c, parent, i) => {
    if (typeof c !== 'string') return;
    if (c === 'Fale o valor…') { done.voz++; return '{{vozTit}}'; }
    if (c.startsWith('Simulação do ditado')) { done.voz++; return '{{vozTxt}}'; }
    if (c === '“45,90”') { done.voz++; return '{{vozBtn}}'; }
    if (c === 'Ver como a pessoa preenche (só no protótipo)') { done.mom++; return 'Abrir o link (como a pessoa vê)'; }
  });

  // "Sua conta": antes do cartão "Membros da família", nas Configurações
  walk(root, (c, parent, i) => {
    if (!isEl(c) || c[0] !== 'div' || c[1].class !== 'card' || done.conta) return;
    if (!text(c).startsWith('Membros da família')) return;
    parent[2].splice(i, 0, ['div', { class: 'card' }, [
      ['b', {}, ['Sua conta']],
      ['p', { class: 'mut', style: 'margin: 2px 0 8px' }, ['{{conta.txt}}']],
      ['div', { style: 'display: flex; gap: 8px; flex-wrap: wrap' }, [
        ['button', { class: 'b2', onClick: '{{conta.seg}}' }, ['Segurança e verificação em duas etapas']],
        ['sc-if', { value: '{{conta.podeInst}}' }, [['button', { class: 'b2', onClick: '{{conta.inst}}' }, ['Instalar o app']]]],
        ['button', { class: 'b2', onClick: '{{conta.json}}' }, ['Exportar dados da família (JSON)']],
        ['button', { class: 'b2', onClick: '{{conta.csv}}' }, ['Exportar registros (planilha CSV)']],
        ['button', { class: 'b2', style: 'color: #ff5a5a', onClick: '{{conta.sair}}' }, ['Sair']],
      ]],
    ]]);
    done.conta++;
    return true;
  });

  const esperado = { sim: 1, demo: 1, redo: 1, voz: 3, conta: 1, mom: 1 };
  for (const [k, n] of Object.entries(esperado)) {
    if (done[k] !== n) throw new Error(`Ajuste "${k}" do app não encontrou o trecho esperado no modelo (${done[k]} de ${n}). Revise scripts/app-ajustes.mjs.`);
  }
  if (!done.aceite) throw new Error('Ajuste "aceite" não encontrou os botões de simulação de convite.');
  return body;
}
