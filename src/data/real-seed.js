// Estado inicial de uma família nova no app real.
// Parte da configuração genérica aprovada no protótipo (categorias, gêneros, receita, cartão,
// despesas anuais sugeridas), sem os exemplos da simulação: nada de parcelas, programados,
// planejados ou receitas extras inventadas, saldos e reservas começam em zero, nomes de bancos
// são neutros e as datas partem de hoje.
export function realSeed(core, today) {
  const s = core.seed();
  s.today = today;
  s.since = today;
  s.recDate = core.addDays(today, 3);
  s.infDemo = false;
  s.infY = +today.slice(0, 4);
  s.led = [];
  s.progs = []; s.parcs = []; s.gp = []; s.extras = [];
  s.banks = [{ id: 'b1', n: 'Conta principal', i0: '0' }, { id: 'b2', n: 'Conta 2', i0: '0' }];
  s.pays = s.pays.map((p) => p.cred ? Object.assign({}, p, { fa0: '0', fo0: '0' })
    : Object.assign({}, p, { n: p.b === 'b1' ? 'Pix conta principal' : 'Pix conta 2' }));
  s.cats = s.cats.map((c) => Object.assign({}, c, { r0: '0', s0: '0' }));
  const M = core.M0(s);
  s.lastL = M;
  s.fM = M + 12;
  s.fontes = s.fontes.map((f) => Object.assign({}, f, { L0: M, got0: false }));
  // despesas anuais sugeridas: mesma data do ano, na próxima ocorrência a partir de hoje
  const y = +today.slice(0, 4);
  s.ia = s.ia.map((x) => {
    let dt = y + x.dt.slice(4);
    if (dt < today) dt = (y + 1) + x.dt.slice(4);
    return Object.assign({}, x, { dt, done: {} });
  });
  s.scr = 'onb'; s.step = 0; s.pg = 'plano';
  return s;
}

// data de hoje no aparelho (fuso de quem usa), no formato AAAA-MM-DD
export function hojeLocal(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
