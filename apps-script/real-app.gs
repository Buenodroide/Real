/**
 * Planilha "real app" — relatório de uso do Real, atualizado sozinho a cada hora.
 * Só leitura: nomes, e-mails, família, papel, situação e acessos dos últimos 45 dias.
 * Nenhum dado financeiro, nenhum endereço de internet (IP).
 *
 * Como instalar (uma vez):
 * 1. Crie uma planilha NOVA no Google Drive com o nome "real app".
 * 2. Extensões › Apps Script. Apague o conteúdo e cole este arquivo inteiro. Salve.
 * 3. Configurações do projeto (engrenagem) › Propriedades do script › adicione:
 *      REAL_URL    = endereço do Real   (mostrado ao gerar a chave na Administração)
 *      REAL_ANON   = chave pública do app (idem)
 *      REAL_CHAVE  = chave da planilha    (idem; mostrada uma única vez)
 * 4. No editor, escolha a função "instalar" e clique em Executar. Autorize o acesso.
 *    Ela cria as abas, atualiza agora e agenda a atualização de hora em hora.
 * Para trocar a chave: gere outra na Administração e substitua REAL_CHAVE.
 */

var ABAS = {
  usuarios: { nome: 'Usuários', cab: ['Nome', 'E-mail', 'Família', 'Papel', 'Situação', 'Último acesso', 'Acessos (45 dias)'] },
  acessos: { nome: 'Acessos', cab: ['Data e hora', 'Nome', 'E-mail', 'Família'] },
};

function instalar() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'atualizar') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('atualizar').timeBased().everyHours(1).create();
  atualizar();
}

function atualizar() {
  var p = PropertiesService.getScriptProperties();
  var url = p.getProperty('REAL_URL'), anon = p.getProperty('REAL_ANON'), chave = p.getProperty('REAL_CHAVE');
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!url || !anon || !chave) return aviso(ss, 'Faltam as propriedades REAL_URL, REAL_ANON e REAL_CHAVE (veja as instruções no topo do script).');
  var r = UrlFetchApp.fetch(url.replace(/\/$/, '') + '/rest/v1/rpc/report_by_key', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { apikey: anon, Authorization: 'Bearer ' + anon },
    payload: JSON.stringify({ p_key: chave }),
  });
  if (r.getResponseCode() !== 200) {
    var msg = r.getContentText();
    try { msg = JSON.parse(msg).message || msg; } catch (e) { /* texto puro */ }
    return aviso(ss, 'Não atualizou: ' + msg);
  }
  var d = JSON.parse(r.getContentText());
  var tz = 'America/Sao_Paulo';
  var dt = function (s) { return s ? Utilities.formatDate(new Date(s), tz, 'dd/MM/yyyy HH:mm') : '—'; };
  escrever(ss, ABAS.usuarios, (d.usuarios || []).map(function (u) {
    return [u.nome, u.email, u.familia, u.papel, u.situacao, dt(u.ultimo_acesso), Number(u.acessos_45d || 0)];
  }));
  escrever(ss, ABAS.acessos, (d.acessos || []).map(function (a) { return [dt(a.data_hora), a.nome, a.email, a.familia]; }));
  aviso(ss, 'Atualizada em ' + dt(d.atualizado) + ' (horário de Brasília).');
}

function escrever(ss, aba, linhas) {
  var sh = ss.getSheetByName(aba.nome) || ss.insertSheet(aba.nome);
  sh.clearContents();
  sh.getRange(1, 1, 1, aba.cab.length).setValues([aba.cab]).setFontWeight('bold');
  if (linhas.length) sh.getRange(2, 1, linhas.length, aba.cab.length).setValues(linhas);
  sh.setFrozenRows(1);
  sh.autoResizeColumns(1, aba.cab.length);
}

function aviso(ss, texto) {
  var sh = ss.getSheetByName(ABAS.usuarios.nome) || ss.insertSheet(ABAS.usuarios.nome);
  sh.getRange(1, ABAS.usuarios.cab.length + 2).setValue(texto).setFontColor('#5b6778');
}
