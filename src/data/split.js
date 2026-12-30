// O que é da família (vai para o banco), o que é preferência de cada pessoa (fica no
// aparelho) e o que é só da tela (não é guardado).

// Configuração da família: um documento por família (family_state.doc).
export const FAMILY_KEYS = [
  'scr', 'vir', 'vir0', 'virN', 'vh', 'since', 'alertPct', 'resMode', 'onbDt', 'lastL',
  'genres', 'cats', 'top', 'banks', 'pays', 'fontes', 'extras', 'progs', 'parcs', 'gp', 'ia', 'sugIA',
  'snz', 'skip', 'ack', 'planSn', 'favs', 'infMap', 'lpg', 'lsn', 'hist0', 'histAte', 'rat',
];

// Preferências de quem está usando (ordem das listas, colunas, filtros): ficam no aparelho.
export const PREF_KEYS = ['ordParc', 'ordProg', 'credDesc', 'aglut', 'aglParc', 'aglProg', 'credCard', 'ordOut', 'colW', 'recent', 'infInd', 'infMode', 'open'];

const pick = (o, keys) => { const r = {}; for (const k of keys) if (o[k] !== undefined) r[k] = o[k]; return r; };

export function familyDoc(S) {
  const d = pick(S, FAMILY_KEYS);
  d.scr = S.scr === 'onb' ? 'onb' : 'app';
  return d;
}

export const prefsOf = (S) => pick(S, PREF_KEYS);

// Monta o estado do app a partir do que veio do banco.
// base: estado inicial do motor (seed); doc: configuração salva (vazia numa família nova);
// entries: registros [{id, seq, data}] em ordem; prefs: preferências do aparelho.
export function loadState(base, doc, entries, prefs) {
  const S = Object.assign({}, base);
  const fresh = !doc || !doc.scr;
  if (fresh) {
    // família nova: começa pela configuração inicial; nada do exemplo do protótipo é guardado
    S.scr = 'onb'; S.step = 0;
  } else {
    Object.assign(S, pick(doc, FAMILY_KEYS));
  }
  Object.assign(S, pick(prefs || {}, PREF_KEYS));
  S.led = fresh ? [] : entries.map((e) => e.data);
  S.infDemo = false;
  // ao abrir o app, os avisos do dia (confirmação de receita, alertas) aparecem, como na virada de dia do protótipo
  if (S.scr === 'app') Object.assign(S, { rec: true, alertOn: true, pdefOn: true });
  return S;
}

// Diferença entre o extrato gravado e o atual.
// saved: Map id -> JSON gravado; seqs: Map id -> seq; nextSeq: próximo número de ordem.
export function diffLed(saved, seqs, nextSeq, led) {
  const upserts = [];
  const seen = new Set();
  let seq = nextSeq;
  for (const e of led) {
    seen.add(e.id);
    const j = canon(e);
    if (saved.get(e.id) === j) continue;
    let s = seqs.get(e.id);
    if (s == null) { s = seq++; }
    upserts.push({ id: e.id, seq: s, data: e });
  }
  const deletes = [];
  for (const id of saved.keys()) if (!seen.has(id)) deletes.push(id);
  return { upserts, deletes, nextSeq: seq };
}

// JSON com as chaves em ordem: o banco (jsonb) devolve os objetos com as chaves reordenadas,
// então comparar o texto puro acusaria mudança onde não há
export function canon(v) {
  if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
  if (v && typeof v === 'object') {
    return '{' + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
  }
  return JSON.stringify(v === undefined ? null : v);
}
