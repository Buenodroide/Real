// Telas de entrada (fora do app): entrar, esqueci a senha, nova senha, código do autenticador,
// boas-vindas do convite, conta sem família, família suspensa e segurança da conta.
// Usam as mesmas classes visuais das telas aprovadas (card, inp, go, b2, mut).
import { h } from 'preact';
import { useState } from 'preact/hooks';
import { BotaoInstalar } from './instalar.js';

export const senhaFraca = (s) => {
  if (!s || s.length < 10) return 'A senha precisa ter pelo menos 10 caracteres.';
  if (!/[a-z]/.test(s) || !/[A-Z]/.test(s) || !/[0-9]/.test(s)) return 'Use letras maiúsculas, minúsculas e números.';
  return null;
};

const Shell = ({ children }) => h('div', { class: 'app', style: 'min-height:100vh' },
  h('div', { class: 'wrap', style: 'max-width:440px;padding-top:48px;padding-bottom:48px' },
    h('div', { style: 'display:flex;align-items:center;gap:10px;margin-bottom:22px' },
      h('img', { src: 'real-icon-app.webp', width: 34, height: 34, alt: '', style: 'border-radius:9px' }),
      h('span', { class: 'br', style: 'font-size:24px' }, 'Real')),
    children));

const Field = ({ label, type = 'text', value, onInput, auto, inputMode, semColar }) => h('label', null,
  h('span', { class: 'lbl2' }, label),
  h('input', { class: 'inp', type, value, autocomplete: auto, inputMode, onInput: (e) => onInput(e.target.value),
    onPaste: semColar ? (e) => e.preventDefault() : undefined, onDrop: semColar ? (e) => e.preventDefault() : undefined }));

const Msg = ({ err, ok }) => (err ? h('p', { role: 'alert', style: 'color:#ff6b6b;margin:12px 0 0;font-size:13px' }, err)
  : ok ? h('p', { role: 'status', style: 'color:#3ee0d0;margin:12px 0 0;font-size:13px' }, ok) : null);

const Link = ({ onClick, children }) => h('button', { type: 'button', onClick, style: 'margin-top:14px;color:#8696aa;font-size:13px;text-decoration:underline' }, children);

// executa uma ação mostrando "aguarde" e a mensagem de erro, se houver
function useAcao() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [ok, setOk] = useState(null);
  const run = async (fn) => {
    setBusy(true); setErr(null); setOk(null);
    try { const m = await fn(); if (typeof m === 'string') setOk(m); } catch (e) { setErr(traduz(e)); } finally { setBusy(false); }
  };
  return { busy, err, ok, run, setErr };
}

export function traduz(e) {
  const m = (e && e.message) || String(e);
  if (/Invalid login credentials/i.test(m)) return 'E-mail ou senha incorretos.';
  if (/Email not confirmed/i.test(m)) return 'Confirme seu e-mail pelo link que enviamos antes de entrar.';
  if (/rate limit|too many/i.test(m)) return 'Muitas tentativas. Aguarde alguns minutos e tente de novo.';
  if (/Invalid TOTP|invalid.*code|expired/i.test(m)) return 'Código incorreto ou vencido. Confira o app autenticador e tente de novo.';
  if (/same.*password|should be different/i.test(m)) return 'A nova senha precisa ser diferente da atual.';
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'Sem conexão com o servidor. Confira a internet e tente de novo.';
  return m;
}

// opção de marcar em bolinha, como as do app
const Bolinha = ({ marcado, onTroca, children }) => h('button', { type: 'button', role: 'checkbox', 'aria-checked': marcado ? 'true' : 'false', onClick: () => onTroca(!marcado),
  style: 'display:flex;gap:10px;align-items:center;text-align:left;margin-top:14px;padding:4px 0;font-size:14px' },
  h('span', { style: `flex:none;width:16px;height:16px;border-radius:50%;border:2px solid #3ee0d0;background:${marcado ? '#3ee0d0' : 'transparent'};transition:background .2s` }),
  h('span', null, children));

export function Entrar({ auth, onEsqueci, manterInicial = false }) {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [manter, setManter] = useState(manterInicial);
  const a = useAcao();
  const go = (e) => { e.preventDefault(); a.run(() => auth.entrar(email.trim(), senha, manter)); };
  return h(Shell, null, h('form', { class: 'card', onSubmit: go },
    h('b', { style: 'font-size:17px' }, 'Entrar'),
    h(Field, { label: 'E-mail', type: 'email', value: email, onInput: setEmail, auto: 'username', inputMode: 'email' }),
    h(Field, { label: 'Senha', type: 'password', value: senha, onInput: setSenha, auto: 'current-password' }),
    h(Bolinha, { marcado: manter, onTroca: setManter }, 'Manter conectado neste aparelho'),
    h('p', { class: 'mut', style: 'margin:2px 0 0 26px;font-size:12px' }, manter
      ? 'O Real abre direto, sem pedir a senha, até você tocar em Sair. Não use em aparelho compartilhado.'
      : 'Ao fechar o navegador ou o app, o Real pede a senha de novo.'),
    h(Msg, a),
    h('button', { class: 'go', disabled: a.busy || !email || !senha }, a.busy ? 'Entrando…' : 'Entrar'),
    h(Link, { onClick: onEsqueci }, 'Esqueci minha senha')),
  h('p', { class: 'mut', style: 'margin-top:14px' }, 'O Real é usado só por convite. Cada pessoa da família entra com o próprio e-mail e senha.'),
  h(BotaoInstalar));
}

export function Esqueci({ auth, onVoltar }) {
  const [email, setEmail] = useState('');
  const a = useAcao();
  const go = (e) => {
    e.preventDefault();
    a.run(async () => { await auth.esqueci(email.trim()); return 'Se este e-mail tiver uma conta no Real, você vai receber um link para criar uma nova senha.'; });
  };
  return h(Shell, null, h('form', { class: 'card', onSubmit: go },
    h('b', { style: 'font-size:17px' }, 'Recuperar a senha'),
    h('p', { class: 'mut', style: 'margin:4px 0 0' }, 'Enviaremos um link para o seu e-mail.'),
    h(Field, { label: 'E-mail', type: 'email', value: email, onInput: setEmail, auto: 'username', inputMode: 'email' }),
    h(Msg, a),
    h('button', { class: 'go', disabled: a.busy || !email }, a.busy ? 'Enviando…' : 'Enviar link'),
    h(Link, { onClick: onVoltar }, 'Voltar para entrar')));
}

export function NovaSenha({ auth, titulo, texto, onPronto }) {
  const [s1, set1] = useState('');
  const [s2, set2] = useState('');
  const [ver, setVer] = useState(false);
  const a = useAcao();
  const go = (e) => {
    e.preventDefault();
    const fraca = senhaFraca(s1);
    if (fraca) return a.setErr(fraca);
    if (s1 !== s2) return a.setErr('As duas senhas não são iguais.');
    a.run(async () => { await auth.novaSenha(s1); onPronto && onPronto(); });
  };
  return h(Shell, null, h('form', { class: 'card', onSubmit: go },
    h('b', { style: 'font-size:17px' }, titulo || 'Crie uma nova senha'),
    texto ? h('p', { class: 'mut', style: 'margin:4px 0 0' }, texto) : null,
    h('p', { role: 'note', style: 'margin:12px 0 0;padding:10px 12px;border-radius:12px;background:#2a2008;border:1px solid #f5b94266;color:#f5d58a;font-size:13px;line-height:1.45' },
      h('b', null, 'Digite uma senha que você vá lembrar. '),
      'Não use a “senha sugerida” ou “senha forte” que o navegador ou o celular oferece: ela fica guardada só neste navegador e você não consegue entrar pelo app em outro lugar.'),
    h(Field, { label: 'Nova senha', type: ver ? 'text' : 'password', value: s1, onInput: set1, auto: 'new-password' }),
    h(Field, { label: 'Digite a senha de novo', type: ver ? 'text' : 'password', value: s2, onInput: set2, auto: 'off', semColar: true }),
    h('button', { type: 'button', onClick: () => setVer(!ver), style: 'display:flex;align-items:center;gap:9px;margin-top:10px;font-size:13.5px;min-height:32px' },
      h('span', { class: 'dot' + (ver ? ' on' : '') }), 'Mostrar a senha'),
    h('p', { class: 'mut', style: 'margin:8px 0 0' }, 'Pelo menos 10 caracteres, com letras maiúsculas, minúsculas e números. A segunda vez precisa ser digitada (não dá para colar).'),
    h(Msg, a),
    h('button', { class: 'go', disabled: a.busy || !s1 || !s2 }, a.busy ? 'Salvando…' : 'Salvar senha')));
}

export function Codigo({ auth, onSair }) {
  const [code, setCode] = useState('');
  const a = useAcao();
  const go = (e) => { e.preventDefault(); a.run(() => auth.verificarCodigo(code.replace(/\D/g, ''))); };
  return h(Shell, null, h('form', { class: 'card', onSubmit: go },
    h('b', { style: 'font-size:17px' }, 'Verificação em duas etapas'),
    h('p', { class: 'mut', style: 'margin:4px 0 0' }, 'Digite o código de 6 dígitos do Google Authenticator.'),
    h(Field, { label: 'Código', value: code, onInput: setCode, auto: 'one-time-code', inputMode: 'numeric' }),
    h(Msg, a),
    h('button', { class: 'go', disabled: a.busy || code.replace(/\D/g, '').length !== 6 }, a.busy ? 'Conferindo…' : 'Confirmar'),
    h(Link, { onClick: onSair }, 'Sair')));
}

export function BoasVindas({ convite, auth, onSair }) {
  const [familia, setFamilia] = useState('');
  const [nome, setNome] = useState('');
  const a = useAcao();
  const nova = convite.kind === 'familia';
  if (convite.expired) {
    return h(Shell, null, h('div', { class: 'card' },
      h('b', { style: 'font-size:17px' }, 'Convite vencido'),
      h('p', { style: 'margin:6px 0 0' }, nova ? 'Peça ao administrador do Real para reenviar o convite.' : 'Peça ao titular da família para convidar você de novo.'),
      h(Link, { onClick: onSair }, 'Sair')));
  }
  const go = (e) => {
    e.preventDefault();
    a.run(() => (nova ? auth.criarFamilia(familia.trim(), nome.trim()) : auth.entrarNaFamilia(nome.trim())));
  };
  const papel = { titular: 'Titular', editor: 'Editor', leitura: 'Leitura' }[convite.role] || convite.role;
  return h(Shell, null, h('form', { class: 'card', onSubmit: go },
    h('b', { style: 'font-size:17px' }, 'Boas-vindas ao Real'),
    h('p', { style: 'margin:6px 0 0' }, nova ? 'Você foi convidado para criar a sua família no Real. Você será o titular.'
      : `Você foi convidado para a família ${convite.family_name}, com o papel ${papel}.`),
    nova ? h(Field, { label: 'Nome da família', value: familia, onInput: setFamilia }) : null,
    h(Field, { label: 'Seu nome', value: nome, onInput: setNome, auto: 'name' }),
    h(Msg, a),
    h('button', { class: 'go', disabled: a.busy || !nome.trim() || (nova && !familia.trim()) }, a.busy ? 'Aguarde…' : nova ? 'Criar família' : 'Entrar na família'),
    h(Link, { onClick: onSair }, 'Sair')));
}

export function Aviso({ titulo, texto, onSair }) {
  return h(Shell, null, h('div', { class: 'card' },
    h('b', { style: 'font-size:17px' }, titulo),
    h('p', { style: 'margin:6px 0 0' }, texto),
    onSair ? h(Link, { onClick: onSair }, 'Sair') : null));
}

// segurança da conta (aberta pelas Configurações): Google Authenticator e sair
export function Seguranca({ auth, fatores, onFechar }) {
  const [novo, setNovo] = useState(null); // {id, qr, secret}
  const [code, setCode] = useState('');
  const a = useAcao();
  const ativo = fatores.find((f) => f.status === 'verified');
  const iniciar = () => a.run(async () => setNovo(await auth.cadastrarAutenticador()));
  const confirmar = (e) => {
    e.preventDefault();
    a.run(async () => { await auth.confirmarAutenticador(novo.id, code.replace(/\D/g, '')); setNovo(null); setCode(''); return 'Verificação em duas etapas ligada.'; });
  };
  const remover = () => a.run(async () => { await auth.removerAutenticador(ativo.id); return 'Verificação em duas etapas desligada.'; });
  return h('div', { class: 'ov', style: 'position:fixed', onClick: (e) => { if (e.target === e.currentTarget) onFechar(); } },
    h('div', { class: 'sh', role: 'dialog', 'aria-label': 'Segurança da conta' },
      h('b', { style: 'font-size:17px' }, 'Segurança da conta'),
      h('p', { class: 'mut', style: 'margin:4px 0 0' }, auth.email),
      h('div', { class: 'card' },
        h('b', null, 'Verificação em duas etapas'),
        ativo && !novo ? [h('p', { style: 'margin:4px 0 8px' }, 'Ligada: ao entrar, o Real pede o código do Google Authenticator.'),
          h('button', { class: 'b2', style: 'color:#ff5a5a', onClick: remover, disabled: a.busy }, 'Desligar')]
          : !novo ? [h('p', { style: 'margin:4px 0 8px' }, 'Desligada. Ligue para pedir também um código do Google Authenticator ao entrar.'),
            h('button', { class: 'b2', onClick: iniciar, disabled: a.busy }, 'Ligar')]
            : h('form', { onSubmit: confirmar },
              h('p', { style: 'margin:4px 0 8px' }, 'No Google Authenticator, toque em + e leia o código abaixo. Depois digite o código de 6 dígitos que aparecer.'),
              h('img', { src: novo.qr, alt: 'Código QR para o Google Authenticator', width: 180, height: 180, style: 'background:#fff;border-radius:8px;padding:6px' }),
              h('p', { class: 'mut', style: 'margin:6px 0 0;word-break:break-all' }, 'Ou digite a chave: ', novo.secret),
              h(Field, { label: 'Código', value: code, onInput: setCode, auto: 'one-time-code', inputMode: 'numeric' }),
              h('button', { class: 'go', disabled: a.busy || code.replace(/\D/g, '').length !== 6 }, 'Confirmar'))),
      h(Msg, a),
      h('div', { style: 'display:flex;gap:8px;margin-top:14px' },
        h('button', { class: 'b2', style: 'flex:1', onClick: onFechar }, 'Fechar'),
        h('button', { class: 'b2', style: 'flex:1;color:#ff5a5a', onClick: () => auth.sair() }, 'Sair do Real'))));
}

// chave nova da planilha "real app": mostrada uma única vez
export function ChaveNova({ chave, url, anon, onFechar }) {
  const [copiado, setCopiado] = useState('');
  const copiar = (rotulo, txt) => navigator.clipboard?.writeText(txt).then(() => setCopiado(rotulo + ' copiada.'), () => setCopiado('Não foi possível copiar: selecione e copie à mão.'));
  const linha = (rotulo, txt) => h('div', { class: 'card', style: 'margin-top:8px' },
    h('b', null, rotulo),
    h('p', { class: 'num', style: 'margin:4px 0 8px;word-break:break-all;white-space:normal;font-size:12.5px', 'aria-label': rotulo }, txt),
    h('button', { class: 'b2', onClick: () => copiar(rotulo, txt) }, 'Copiar'));
  return h('div', { class: 'ov', style: 'position:fixed' },
    h('div', { class: 'sh', role: 'dialog', 'aria-label': 'Nova chave da planilha' },
      h('b', { style: 'font-size:17px' }, 'Nova chave da planilha “real app”'),
      h('p', { style: 'margin:6px 0 0' }, 'Copie a chave agora: por segurança, ela não será mostrada de novo. A chave anterior parou de funcionar.'),
      h('p', { class: 'mut', style: 'margin:6px 0 0' }, 'Na planilha, abra Extensões › Apps Script › Configurações do projeto › Propriedades do script e cole os três valores abaixo. Esta chave só lê o relatório de uso: nenhum dado financeiro.'),
      linha('Chave da planilha', chave),
      linha('Endereço do Real', url),
      linha('Chave pública do app', anon),
      copiado && h('p', { class: 'mut', role: 'status', style: 'margin:8px 0 0' }, copiado),
      h('button', { class: 'go', style: 'margin-top:14px', onClick: onFechar }, 'Já copiei, fechar')));
}
