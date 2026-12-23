// Consulta o IBGE de verdade e confere se todos os itens do app são encontrados.
// Roda no CI (a rede daqui de desenvolvimento não alcança o IBGE).
import { baixarIpca } from '../supabase/functions/_shared/sidra.js';
const { rows, faltam } = await baixarIpca(fetch, 24);
const meses = [...new Set(rows.filter((r) => r.item === 'geral').map((r) => r.month))].sort();
console.log(`${rows.length} valores; IPCA geral de ${meses[0]} a ${meses.at(-1)}`);
for (const r of rows.filter((x) => x.month === meses.at(-1))) console.log(`  ${r.item}: ${r.value}%`);
if (faltam.length) { console.error('Itens não encontrados no IBGE: ' + faltam.join(', ')); process.exit(1); }
if (meses.length < 20) { console.error('Poucos meses devolvidos.'); process.exit(1); }
