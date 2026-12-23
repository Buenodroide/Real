// Consulta o IBGE de verdade e confere se todos os itens do app são encontrados.
// Roda no CI em Deno, o mesmo ambiente da função do servidor (a rede daqui não alcança o IBGE).
import { baixarIpca, urlCategorias, ITENS } from '../supabase/functions/_shared/sidra.js';
const { rows, faltam } = await baixarIpca(fetch, 24);
const meses = [...new Set(rows.filter((r) => r.item === 'geral').map((r) => r.month))].sort();
console.log(`${rows.length} valores; IPCA geral de ${meses[0]} a ${meses.at(-1)}`);
for (const r of rows.filter((x) => x.month === meses.at(-1))) console.log(`  ${r.item}: ${r.value}%`);
if (faltam.length) {
  console.error('Itens não encontrados no IBGE: ' + faltam.join(', '));
  // nomes do IBGE nos grupos desses itens, para corrigir a correspondência
  const cats = await (await fetch(urlCategorias())).json();
  const k = Object.keys(cats[0]).find((c) => /^Geral, grupo[^()]*$/.test(cats[0][c]));
  const grupos = new Set(faltam.map((f) => String(ITENS[f].g)));
  for (const r of cats.slice(1)) if (grupos.has(String(r[k]).charAt(0))) console.error('  ' + r[k]);
  process.exit(1);
}
if (meses.length < 20) { console.error('Poucos meses devolvidos.'); process.exit(1); }
