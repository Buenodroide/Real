// MOM: contas feitas na página do link, iguais às do protótipo aprovado (ratSplit, ratDef, ratCovFill).
// Só usa o que o administrador mandou no envio: gastos e, das categorias do formulário, nome e saldo.

// divide em partes iguais; a primeira parte leva os centavos que sobram
export function dividir(v, n) {
  const s = v < 0 ? -1 : 1, a = Math.abs(v), b = Math.floor(a / n), r = a - b * n;
  return Array.from({ length: n }, (_, i) => s * (b + (i === 0 ? r : 0)));
}

// déficits que as escolhas causam e de onde a pessoa pode cobrir (só categorias do formulário)
export function deficits(lote, resp) {
  const R = {}, hit = {};
  for (const c of lote.cats) R[c.id] = c.R;
  for (const it of lote.its) {
    const cs = resp[it.id] || [];
    if (!cs.length) continue;
    dividir(it.v, cs.length).forEach((p, j) => { const c = cs[j]; if (c in R) { R[c] -= p; hit[c] = 1; } });
  }
  const defs = Object.keys(hit).map((c) => ({ c, need: -R[c] })).filter((x) => x.need > 0);
  const srcs = lote.cats.map((c) => c.id).filter((c) => R[c] > 0 && !defs.some((x) => x.c === c))
    .sort((a, b) => R[b] - R[a]).map((c) => ({ c, cap: R[c] }));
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
  return {
    id: L.id,
    its: L.its.map((x) => ({ id: x.id, dm: x.dm, d: x.d, pa: x.pa || '', v: x.v })),
    cats: cats.map((c) => ({ id: c.id, n: c.n, g: c.g, R: Math.round(saldo(c.id) || 0) })),
  };
}
