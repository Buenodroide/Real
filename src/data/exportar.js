// Exportação dos dados da família (portabilidade, LGPD art. 18, V): qualquer membro pode baixar.
// JSON: tudo o que a família guardou (configuração e todos os registros), para guardar ou levar a outro app.
// CSV: os registros em formato de planilha (separador ";" e vírgula decimal, como o Excel em português).
import { familyDoc } from './split.js';

const TIPOS = { buy: 'Compra', est: 'Estorno', rec: 'Recebimento', fat: 'Pagamento de fatura', vir: 'Virada do mês',
  tr: 'Transferência', adj: 'Ajuste', rini: 'Reserva inicial', bini: 'Saldo inicial', fini: 'Fatura inicial', xr: 'Movimento de reserva' };

export function exportJson(S, meta) {
  return JSON.stringify({
    formato: 'real-exportacao-v1',
    exportado_em: meta.agora,
    familia: meta.familia,
    exportado_por: meta.email,
    configuracao: familyDoc(S),
    registros: S.led || [],
  }, null, 2);
}

const cel = (v) => {
  const s = v == null ? '' : String(v);
  return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
const reais = (c) => (typeof c === 'number' ? (c / 100).toFixed(2).replace('.', ',') : '');

export function exportCsv(S) {
  const nome = (lista, id) => ((lista || []).find((x) => x.id === id) || {}).n || '';
  const cartoes = [...(S.pays || []), ...(S.cards || [])];
  const linhas = [['Data', 'Tipo', 'Descrição', 'Valor (R$)', 'Categoria', 'Conta', 'Cartão', 'Parcelas', 'Identificador']];
  for (const e of [...(S.led || [])].sort((a, b) => (a.dt < b.dt ? -1 : a.dt > b.dt ? 1 : 0))) {
    linhas.push([e.dt, TIPOS[e.t] || e.t, e.d || e.n || '', reais(e.v), nome(S.cats, e.c), nome(S.banks, e.b),
      nome(cartoes, e.card || e.p), e.np || e.n_p || '', e.id]);
  }
  return '\ufeff' + linhas.map((l) => l.map(cel).join(';')).join('\r\n') + '\r\n';
}

export function baixar(nomeArquivo, conteudo, tipo) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const a = document.createElement('a');
  a.href = url; a.download = nomeArquivo; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
