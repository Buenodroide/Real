// Leitura do IPCA no formato da API do SIDRA (sem rede: respostas imitadas).
// O teste "ao vivo" contra o IBGE roda à parte no CI (scripts/ibge-ao-vivo.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mapearCodigos, linhas, baixarIpca, ITENS } from '../../supabase/functions/_shared/sidra.js';

const H = { NC: 'Nível Territorial (Código)', NN: 'Nível Territorial', MC: 'Unidade de Medida (Código)', MN: 'Unidade de Medida', V: 'Valor',
  D1C: 'Brasil (Código)', D1N: 'Brasil', D2C: 'Variável (Código)', D2N: 'Variável', D3C: 'Mês (Código)', D3N: 'Mês',
  D4C: 'Geral, grupo, subgrupo, item e subitem (Código)', D4N: 'Geral, grupo, subgrupo, item e subitem' };
const nomes = [['7169', 'Índice geral'], ['7170', '1.Alimentação e bebidas'], ['7171', '11.Alimentação no domicílio'], ['7432', '12.Alimentação fora do domicílio'],
  ['7445', '2.Habitação'], ['7448', '2101001.Aluguel residencial'], ['7449', '2101002.Condomínio'], ['7455', '2102.Reparos'],
  ['7479', '2202.Energia elétrica residencial'], ['7461', '2103001.Água e esgoto'], ['7470', '2201003.Gás de botijão'],
  ['7486', '3.Artigos de residência'], ['7558', '4.Vestuário'], ['7625', '5.Transportes'], ['7629', '5104001.Gasolina'],
  ['12396', '5101051.Transporte por aplicativo'], ['7640', '5102020.Seguro voluntário de veículo'], ['7641', '5102021.Conserto de automóvel'],
  ['7643', '5102024.Emplacamento e licença'], ['7660', '61.Produtos farmacêuticos e óticos'], ['7661', '6101.Produtos farmacêuticos'],
  ['7695', '6203001.Plano de saúde'], ['7714', '7201.Recreação'], ['7712', '7101076.Serviço bancário'], ['7766', '8.Educação'],
  ['7786', '9.Comunicação'], ['7791', '9101002.Telefone móvel'],
  // mesmo nome em outro grupo: não pode confundir
  ['9999', '1105.Reparos']];
const resposta = (mes, linhasN) => [H, ...linhasN.map(([c, n, v]) => ({ NC: '1', NN: 'Brasil', MC: '2', MN: '%', V: v, D1C: '1', D1N: 'Brasil', D2C: '63', D2N: 'IPCA - Variação mensal', D3C: mes, D3N: 'x', D4C: c, D4N: n }))];

test('todos os itens do app são encontrados no IBGE, cada um no seu grupo', () => {
  const { mapa, faltam } = mapearCodigos(resposta('202611', nomes.map(([c, n]) => [c, n, '0.10'])));
  assert.deepEqual(faltam, []);
  assert.equal(Object.keys(mapa).length, Object.keys(ITENS).length);
  assert.equal(mapa.geral, '7169'); assert.equal(mapa.reparos, '7455'); assert.equal(mapa.farma, '7661');
});

test('valores: meses, vírgula decimal e células sem dado', () => {
  const mapa = { geral: '7169', aluguel: '7448' };
  const r = linhas([H, ...resposta('202610', [['7169', 'Índice geral', '0.09'], ['7448', 'x', '0,55'], ['7171', 'x', '1.2']]).slice(1),
    ...resposta('202611', [['7169', 'Índice geral', '...'], ['7448', 'x', '-']]).slice(1)], mapa);
  assert.deepEqual(r, [{ item: 'geral', month: '2026-10-01', value: 0.09 }, { item: 'aluguel', month: '2026-10-01', value: 0.55 }]);
});

test('formato inesperado do IBGE vira erro claro', () => {
  assert.throws(() => mapearCodigos([{ x: 1 }]), /Formato inesperado/);
});

test('download completo em duas consultas (categorias, depois só os códigos usados)', async () => {
  const pedidos = [];
  const fake = async (u) => {
    pedidos.push(u);
    const body = u.includes('/c315/all') ? resposta('202611', nomes.map(([c, n]) => [c, n, '0.10'])) : resposta('202611', [['7169', 'Índice geral', '0.39'], ['7448', 'x', '0.50']]);
    return { ok: true, json: async () => body };
  };
  const { rows, faltam } = await baixarIpca(fake, 48);
  assert.equal(pedidos.length, 2);
  assert.match(pedidos[1], /p\/last%2048\/c315\/7169,7171,/);
  assert.deepEqual(faltam, []);
  assert.deepEqual(rows.map((r) => r.item), ['geral', 'aluguel']);
  let n = 0;
  await assert.rejects(baixarIpca(async () => { n++; return { ok: false, status: 500 }; }, 48, { tentativas: 3, espera: 1 }), /IBGE respondeu 500/);
  assert.equal(n, 3, 'tenta de novo quando o IBGE recusa');
  n = 0;
  await assert.rejects(baixarIpca(async () => { n++; return { ok: false, status: 404 }; }, 48, { tentativas: 3, espera: 1 }), /404/);
  assert.equal(n, 1, 'erro definitivo não insiste');
  // recusa passageira, depois responde
  let k = 0;
  const instavel = async (u) => { k++; if (k === 1) return { ok: false, status: 403 }; return fake(u); };
  pedidos.length = 0;
  assert.equal((await baixarIpca(instavel, 48, { tentativas: 3, espera: 1 })).rows.length, 2);
});
