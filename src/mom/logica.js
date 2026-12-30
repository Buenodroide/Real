// MOM: contas feitas na página do link, iguais às do protótipo aprovado (ratSplit, ratDef, ratCovFill).
// Só usa o que o administrador mandou no envio: gastos e, das categorias do formulário, nome e saldo.

// divide em partes iguais; a primeira parte leva os centavos que sobram
export function dividir(v, n) {
  const s = v < 0 ? -1 : 1, a = Math.abs(v), b = Math.floor(a / n), r = a - b * n;
  return Array.from({ length: n }, (_, i) => s * (b + (i === 0 ? r : 0)));
}

// saldo de cada categoria do formulário depois das escolhas: o gasto sai primeiro do disponível
// (já sem o que está comprometido no mês) e depois da reserva, como no app
export function saldos(lote, resp) {
  const S = {};
  for (const c of lote.cats) S[c.id] = { D: c.D || 0, R: c.R || 0 };
  const gasto = {};
  for (const it of lote.its) {
    const cs = resp[it.id] || [];
    if (!cs.length) continue;
    dividir(it.v, cs.length).forEach((p, j) => { if (cs[j] in S) gasto[cs[j]] = (gasto[cs[j]] || 0) + p; });
  }
  for (const c in gasto) {
    const x = S[c], r = x.D - gasto[c];
    if (r >= 0) x.D = r; else { x.D = 0; x.R += r; }
  }
  return { S, hit: gasto };
}

// déficits que as escolhas causam e de onde a pessoa pode cobrir (só reservas das categorias do formulário)
export function deficits(lote, resp) {
  const { S, hit } = saldos(lote, resp);
  const defs = Object.keys(hit).map((c) => ({ c, need: -S[c].R })).filter((x) => x.need > 0);
  const srcs = lote.cats.map((c) => c.id).filter((c) => S[c].R > 0 && !defs.some((x) => x.c === c))
    .sort((a, b) => S[b].R - S[a].R).map((c) => ({ c, cap: S[c].R }));
  return { defs, srcs };
}

// preenche a cobertura: "maior" (da maior reserva) ou "prop" (proporcional às reservas)
export function preencher(m, modo) {
  const V = {}, left = {};
  for (const s of m.srcs) left[s.c] = s.cap;
  for (const x of m.defs) {
    let r = x.need;
    if (modo === 'prop') {
      const tot = m.srcs.reduce((a, s) => a + left[s.c], 0), take = Math.min(r, tot);
      let acc = 0;
      m.srcs.forEach((s, i) => { const t = i === m.srcs.length - 1 ? take - acc : Math.floor(take * left[s.c] / (tot || 1)); if (t > 0) { V[x.c + '|' + s.c] = t; acc += t; } });
      for (const s of m.srcs) left[s.c] -= V[x.c + '|' + s.c] || 0;
    } else {
      m.srcs.slice().sort((a, b) => left[b.c] - left[a.c]).forEach((s) => { const t = Math.min(r, left[s.c]); if (t > 0) { V[x.c + '|' + s.c] = t; left[s.c] -= t; r -= t; } });
    }
  }
  return V;
}

// quanto ainda falta cobrir e se dá para enviar (tudo coberto, ou as reservas do formulário acabaram)
export function situacao(m, V) {
  const got = (c) => m.srcs.reduce((a, s) => a + (V[c + '|' + s.c] || 0), 0);
  const used = (s) => m.defs.reduce((a, x) => a + (V[x.c + '|' + s] || 0), 0);
  const falta = m.defs.reduce((a, x) => a + Math.max(0, x.need - got(x.c)), 0);
  const sobra = m.srcs.reduce((a, s) => a + s.cap - used(s.c), 0);
  return { falta, pode: falta === 0 || sobra <= 0, got, used };
}

// envio do administrador: só o que a pessoa precisa ver
export function montarLote(L, cats, saldo) {
  // saldo(c) = { D: disponível livre (sem o comprometido no mês), R: reserva }
  return {
    id: L.id,
    its: L.its.map((x) => ({ id: x.id, dm: x.dm, d: x.d, pa: x.pa || '', v: x.v })),
    cats: cats.map((c) => { const s = saldo(c.id) || {}; return { id: c.id, n: c.n, g: c.g, D: Math.round(s.D || 0), R: Math.round(s.R || 0) }; }),
  };
}
