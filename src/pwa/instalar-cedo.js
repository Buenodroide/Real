// Carregado no <head>, antes do app: o Chrome e o Samsung Internet mandam o aviso de instalação
// logo ao abrir a página, e se ninguém estiver ouvindo o aviso se perde (aí o botão não instala direto).
(function () {
  var r = window.__realInstalar = { pedido: null, instalado: false };
  var avisar = function () { try { window.dispatchEvent(new Event('real-instalar')); } catch (e) { /* navegador antigo */ } };
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); r.pedido = e; avisar(); });
  window.addEventListener('appinstalled', function () { r.pedido = null; r.instalado = true; avisar(); });
})();
