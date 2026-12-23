// Leitura do IPCA na API do SIDRA (IBGE), tabela 7060: variação mensal (variável 63)
// por grupo, item e subitem (classificação 315). Usado pela função "ipca" e pelos testes.

export const SIDRA = 'https://apisidra.ibge.gov.br/values/t/7060/n1/all/v/63';

// itens do app -> nome no IBGE (grupo = 1º dígito do código do IBGE)
export const ITENS = {
  geral: { g: null, n: ['Índice geral'] },
  alimdom: { g: 1, n: ['Alimentação no domicílio'] },
  alimfora: { g: 1, n: ['Alimentação fora do domicílio'] },
  aluguel: { g: 2, n: ['Aluguel residencial'] },
  cond: { g: 2, n: ['Condomínio'] },
  reparos: { g: 2, n: ['Reparos'] },
  energia: { g: 2, n: ['Energia elétrica residencial'] },
  agua: { g: 2, n: ['Água e esgoto', 'Taxa de água e esgoto'] },
  gas: { g: 2, n: ['Gás de botijão'] },
  artres: { g: 3, n: ['Artigos de residência'] },
  vest: { g: 4, n: ['Vestuário'] },
  gasolina: { g: 5, n: ['Gasolina'] },
  app: { g: 5, n: ['Transporte por aplicativo'] },
  seguro: { g: 5, n: ['Seguro voluntário de veículo'] },
  conserto: { g: 5, n: ['Conserto de automóvel'] },
  emplac: { g: 5, n: ['Emplacamento e licença'] },
  farma: { g: 6, n: ['Produtos farmacêuticos'] },
  plano: { g: 6, n: ['Plano de saúde'] },
  recre: { g: 7, n: ['Recreação'] },
  banco: { g: 7, n: ['Serviço bancário', 'Serviços bancários'] },
  educ: { g: 8, n: ['Educação'] },
  comun: { g: 9, n: ['Comunicação'] },
  celular: { g: 9, n: ['Telefone móvel', 'Plano de telefonia móvel'] },
};

const norm = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

// acha as colunas pelo cabeçalho (primeira linha da resposta)
function colunas(dados) {
  const h = dados[0] || {};
  const k = (re) => Object.keys(h).find((c) => re.test(String(h[c])));
  const mes = k(/^M[eê]s \(C[oó]digo\)$/), cat = k(/^Geral, grupo.*\(C[oó]digo\)$/), catN = k(/^Geral, grupo[^()]*$/);
  if (!mes || !cat || !catN || !('V' in h)) throw new Error('Formato inesperado da resposta do IBGE.');
  return { mes, cat, catN };
}

// a partir de uma resposta com todas as categorias, devolve item do app -> código do IBGE
export function mapearCodigos(dados) {
  const { cat, catN } = colunas(dados);
  const cats = new Map();
  for (const r of dados.slice(1)) {
    const nome = String(r[catN]); const m = nome.match(/^(\d+)\.(.*)$/);
    cats.set(String(r[cat]), { prefixo: m ? m[1] : '', nome: norm(m ? m[2] : nome) });
  }
  const mapa = {}, faltam = [];
  for (const [it, def] of Object.entries(ITENS)) {
    const nomes = def.n.map(norm);
    const cand = [...cats.entries()].filter(([, c]) => nomes.includes(c.nome));
    const noGrupo = cand.filter(([, c]) => def.g == null ? c.prefixo === '' : c.prefixo.startsWith(String(def.g)));
    const esc = (noGrupo.length ? noGrupo : cand).sort((a, b) => a[1].prefixo.length - b[1].prefixo.length)[0];
    if (esc) mapa[it] = esc[0]; else faltam.push(it);
  }
  return { mapa, faltam };
}

// linhas {item, month: 'AAAA-MM-01', value} a partir da resposta com os códigos escolhidos
export function linhas(dados, mapa) {
  const { mes, cat } = colunas(dados);
  const porCodigo = new Map(Object.entries(mapa).map(([it, c]) => [String(c), it]));
  const out = [];
  for (const r of dados.slice(1)) {
    const it = porCodigo.get(String(r[cat])); const v = Number(String(r.V).replace(',', '.'));
    const p = String(r[mes]);
    if (!it || !/^\d{6}$/.test(p) || !Number.isFinite(v) || /^[.\-X]+$/.test(String(r.V))) continue;
    out.push({ item: it, month: `${p.slice(0, 4)}-${p.slice(4)}-01`, value: v });
  }
  return out;
}

export const urlCategorias = () => `${SIDRA}/p/last%201/c315/all`;
export const urlValores = (mapa, meses = 48) => `${SIDRA}/p/last%20${meses}/c315/${[...new Set(Object.values(mapa))].join(',')}`;

// busca e converte; fetchFn permite testar sem rede
export async function baixarIpca(fetchFn = fetch, meses = 48, { tentativas = 4, espera = 5000 } = {}) {
  // o IBGE às vezes recusa (403/429/5xx) quando recebe muitas consultas: tenta de novo com espera
  const get = async (u) => {
    let ultimo;
    for (let t = 0; t < tentativas; t++) {
      if (t) await new Promise((s) => setTimeout(s, espera * 2 ** (t - 1)));
      try {
        const r = await fetchFn(u, { headers: { accept: 'application/json', 'user-agent': 'Real (app de financas familiares; IPCA diario)' } });
        if (r.ok) return r.json();
        ultimo = new Error(`IBGE respondeu ${r.status}.`);
        if (![403, 408, 429, 500, 502, 503, 504].includes(r.status)) break;
      } catch (e) { ultimo = e instanceof Error ? e : new Error(String(e)); }
    }
    throw ultimo;
  };
  const { mapa, faltam } = mapearCodigos(await get(urlCategorias()));
  if (!mapa.geral) throw new Error('Índice geral não encontrado na resposta do IBGE.');
  const rows = linhas(await get(urlValores(mapa, meses)), mapa);
  return { rows, faltam };
}
