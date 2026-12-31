// Ponto de entrada do app: login, família e telas aprovadas ligadas ao banco.
import { ligarVoltar } from './voltar.js';
import { Component as PreactComponent, Fragment, h, render } from 'preact';
import { makeCore } from '../core/real-core.cjs';
import { renderTemplate } from './render.js';
import TEMPLATE from './template.gen.json';
import { makeClient, familyApi, rpc, whoami, myInvite, funcao, carregarIpca, escolherManter, escolhaManter } from '../data/api.js';
import { prepararInstalacao, InstrucoesInstalar, instalar, podeInstalar } from './instalar.js';
import { FamilySync, reapply } from '../data/sync.js';
import { realSeed, hojeLocal } from '../data/real-seed.js';
import { loadState, familyDoc, prefsOf, FAMILY_KEYS, PREF_KEYS } from '../data/split.js';
import { montarLote } from '../mom/logica.js';
import { exportJson, exportCsv, baixar } from '../data/exportar.js';
import { montarPlat, carregarPlat, aplicarAcao, aposOperacao } from '../data/plat.js';
import { Entrar, Esqueci, NovaSenha, Codigo, BoasVindas, Aviso, Seguranca, ChaveNova, traduz } from './auth.js';
import { valorFalado, vozDisponivel, ouvir } from './voz.js';

class Tela extends PreactComponent {
  render() { return renderTemplate(TEMPLATE, this.renderVals()); }
}
const core = makeCore(Tela);

const URL_SB = process.env.REAL_SUPABASE_URL, CHAVE_SB = process.env.REAL_SUPABASE_ANON_KEY;
if (/service_role/.test(atob((CHAVE_SB.split('.')[1] || '').replace(/-/g, '+').replace(/_/g, '/')) || '')) {
  throw new Error('Chave administrativa no app: montagem recusada.');
}
const sb = URL_SB ? makeClient(URL_SB, CHAVE_SB) : null;
// sem os índices do IBGE carregados, nada de índice simulado: a Análise espera os dados
core.setIpca({});
const prefsKey = (uid) => 'real:prefs:' + uid;
const lerPrefs = (uid) => { try { return JSON.parse(localStorage.getItem(prefsKey(uid)) || '{}'); } catch { return {}; } };
const pick = (o, keys) => { const r = {}; for (const k of keys) if (o[k] !== undefined) r[k] = o[k]; return r; };
// troca a parte da família do estado (inclusive apagando campos que a outra versão não tem)
const comFamilia = (s, src, led) => {
  const r = Object.assign({}, s);
  for (const k of FAMILY_KEYS) { if (src[k] !== undefined) r[k] = src[k]; else delete r[k]; }
  r.led = led;
  return r;
};

// ---------------------------------------------------------------- telas aprovadas + banco

class RealApp extends core.Component {
  constructor(props) {
    super(props);
    this.state = props.inicial;
    this.sync = props.sync;
    this._sys = false;
    this._ro = null;
  }

  render() {
    const tela = super.render();
    if (!this.state.chaveNova) return tela;
    return h(Fragment, null, tela, h(ChaveNova, { chave: this.state.chaveNova, url: URL_SB, anon: CHAVE_SB, onFechar: () => this.setState({ chaveNova: null }) }));
  }

  get podeGravar() { return this.props.eu.role === 'titular' || this.props.eu.role === 'editor'; }

  componentDidMount() {
    if (super.componentDidMount) super.componentDidMount();
    this.sistema((s) => { s.today = hojeLocal(); });
    this._dia = setInterval(() => this.virarDia(), 60000);
    this._poll = setInterval(() => this.conferir(), 60000);
    this._vis = () => { if (document.visibilityState === 'visible') { this.virarDia(); this.conferir(); } else this.sync.flush(); };
    document.addEventListener('visibilitychange', this._vis);
    this._unload = (e) => { if (this.sync.hasPending()) { this.sync.flush(); e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', this._unload);
    this._inst = () => this.forceUpdate();
    window.addEventListener('real-instalar', this._inst);
    this._voltar = ligarVoltar(() => this.voltar());
    rpc(sb, 'log_access').catch(() => {});
    this.carregarPlat();
    this.carregarIpca();
    this.momCarregar();
  }

  // ---------------------------------------------------------- MOM: o link de verdade (só o administrador)
  // O envio, o link aberto ou fechado e as respostas ficam na tabela mom do banco (só da própria família).
  // categorias do envio com o disponível e a reserva de agora
  momCats(S) {
    const R = S.rat || {}, nome = (c) => ((S.cats || []).find((x) => x.id === c) || {}).n || '';
    const cats = (R.prin || []).map((id) => ({ id, n: nome(id), g: 'p' })).concat((R.out || []).map((id) => ({ id, n: nome(id), g: 'o' })));
    // os mesmos números do Plano $ (disponível e reserva)
    const DA = core.der(S);
    return { cats, saldo: (c) => (DA[c] ? { D: DA[c].D, R: DA[c].R } : null) };
  }
  // assinatura dos saldos mostrados no link (para mantê-los em dia enquanto ninguém respondeu)
  momSal(cats) { return JSON.stringify(cats.map((c) => [c.id, Math.round(c.D == null ? -1 : c.D), Math.round(c.R || 0)])); }

  momSig(S) {
    const R = S.rat || {}, L = R.lote;
    let sal = '';
    if (L && L.st === 'aguardando') { const { cats, saldo } = this.momCats(S); sal = this.momSal(montarLote(L, cats, saldo).cats); }
    return { lote: L ? JSON.stringify([L.id, L.its.length, R.prin || [], R.out || []]) : '', open: !!R.open, st: L ? L.st : null, sal };
  }

  async momCarregar() {
    if (!this.props.adminOk) return;
    try {
      const r = (await rpc(sb, 'mom_admin_get'))[0];
      this._mom = r;
      if (this.state.momTok !== r.token) this.setState({ momTok: r.token });
      this.momResp(r);
      if (!this._momSig) {
        // o link guarda os saldos do momento do envio: se mudaram (ou faltam), atualiza
        // (mom_admin_get não devolve o envio: lê o que o link mostra, pela mesma função da página)
        const sig = this.momSig(this.state), L = (this.state.rat || {}).lote;
        let guardado = sig.sal;
        if (L && L.st === 'aguardando' && r.lote_id === L.id && !r.resp) {
          guardado = '';
          try { const v = await rpc(sb, 'mom_ler', { p_token: r.token }); if (v && v.lote && v.lote.id === L.id && Array.isArray(v.lote.cats)) guardado = this.momSal(v.lote.cats); } catch { /* sem leitura: reenvia */ }
        }
        if (this._momSig) return;
        this._momSig = Object.assign({}, sig, { sal: guardado });
        this.momGravar();
      }
    } catch { /* sem conexão: tenta de novo na próxima conferência */ }
  }

  // respostas que chegaram pelo link entram no envio que está aguardando
  momResp(r) {
    const L = (this.state.rat || {}).lote;
    if (!L || !r || r.lote_id !== L.id || !r.resp || L.st === 'extraido') return;
    const igual = L.st === 'respondido' && JSON.stringify(L.resp) === JSON.stringify(r.resp) && JSON.stringify(L.cov || null) === JSON.stringify(r.cov || null);
    if (igual) return;
    this.ratUp((x) => { x.lote.resp = r.resp; x.lote.cov = r.cov || null; x.lote.quando = r.preenchido_dia || this.state.today; x.lote.st = 'respondido'; });
    this.toast('Chegaram as respostas do MOM. Toque em “Extrair respostas”.');
  }

  // novo envio ou link aberto/fechado: grava no banco
  async momGravar() {
    if (!this.props.adminOk || !this._momSig) return;
    const S = this.state, sig = this.momSig(S), antes = this._momSig;
    if (sig.lote === antes.lote && sig.open === antes.open && sig.sal === antes.sal) return;
    this._momSig = sig;
    const R = S.rat || {}, L = R.lote;
    let lote = null;
    if (L && (sig.lote !== antes.lote || sig.sal !== antes.sal) && L.st === 'aguardando') {
      // se a pessoa já respondeu este envio, não apaga as respostas: elas entram e o resto fica para depois
      try {
        const r = (await rpc(sb, 'mom_admin_get'))[0];
        if (r && r.lote_id === L.id && r.resp) { this.momResp(r); if (sig.lote !== antes.lote) this.toast('A pessoa já tinha respondido: os gastos novos ficam para o próximo envio.'); return; }
      } catch { /* segue: o envio abaixo avisa se não houver conexão */ }
      const { cats, saldo } = this.momCats(S);
      lote = montarLote(L, cats, saldo);
    }
    try { await rpc(sb, 'mom_admin_set', { p_lote: lote, p_aberto: sig.open }); } catch (e) { this._momSig = antes; this.toast('MOM: ' + traduz(e)); }
  }

  // IPCA do IBGE guardado no banco (a função do servidor atualiza uma vez por dia)
  async carregarIpca() {
    try {
      const { dados, status } = await carregarIpca(sb);
      core.setIpca(dados);
      this.setState({ ipcaSt: status || null });
    } catch { /* sem índices: a Análise mostra que ainda não há meses divulgados */ }
  }

  componentWillUnmount() {
    clearInterval(this._iv); clearInterval(this._dia); clearInterval(this._poll);
    document.removeEventListener('visibilitychange', this._vis);
    window.removeEventListener('beforeunload', this._unload);
    window.removeEventListener('real-instalar', this._inst);
    if (this._voltar) this._voltar();
  }

  // mudanças feitas pelo próprio app (data de hoje, eventos automáticos, recarga): não são do usuário
  sistema(f) { this._sys = true; this.up(f); }

  virarDia() {
    const h0 = hojeLocal();
    if (h0 === this.state.today) return;
    this.sistema((s) => {
      s.today = h0;
      s.recDate = core.addDays(h0, 3);
      Object.assign(s, { rec: true, alertOn: true, pdefOn: true, recMode: 'q' });
    });
  }

  componentDidUpdate(pp, ps) {
    if (this.state === ps) return;
    const sys = this._sys; this._sys = false;
    // preferências deste aparelho
    clearTimeout(this._pt);
    this._pt = setTimeout(() => { try { localStorage.setItem(prefsKey(this.props.eu.user_id), JSON.stringify(prefsOf(this.state))); } catch { /* sem espaço */ } }, 500);
    if (this.props.adminOk) { this.momGravar(); if (this.state.pg === 'rat' && ps.pg !== 'rat') this.momCarregar(); }
    if (this.podeGravar) {
      if (this.sync.hasPending(this.state)) this.sync.schedule(this.state);
      return;
    }
    // papel Leitura: o app pode atualizar sozinho (data, eventos automáticos), mas o que a pessoa
    // mudar na configuração ou nos registros volta ao que estava, com um aviso
    const chave = JSON.stringify([familyDoc(this.state), this.state.led]);
    if (sys || !this._ro) { this._ro = chave; return; }
    if (chave !== this._ro) {
      if (this._reverts > 3) return; // proteção: nunca entrar em repetição
      this._reverts = (this._reverts || 0) + 1;
      const [doc, led] = JSON.parse(this._ro);
      this.setState((s) => comFamilia(s, doc, led));
      this.toast('Seu papel nesta família é Leitura: você pode consultar, mas não alterar.');
    } else this._reverts = 0;
  }

  async conferir() {
    if (this.state.modal || document.visibilityState !== 'visible') return;
    if (this.props.adminOk && (this.state.rat || {}).lote && this.state.rat.lote.st === 'aguardando') this.momCarregar();
    try { await this.sync.check(); } catch { /* sem conexão: tenta na próxima */ }
  }

  // busca de novo tudo do banco, mantendo a tela onde está
  async recarregar(reaplicar) {
    const loaded = await this.props.api.load();
    this.sync.reset(loaded);
    const fresh = loadState(realSeed(core, hojeLocal()), loaded.doc, loaded.entries, prefsOf(this.state));
    let led = fresh.led;
    if (reaplicar) led = reapply(led, reaplicar.upserts, reaplicar.deletes);
    this._ro = null;
    this.sistema((s) => { const n = comFamilia(s, fresh, led); for (const k of Object.keys(s)) if (!(k in n)) delete s[k]; Object.assign(s, n); s.today = hojeLocal(); });
  }

  async carregarPlat(ui) {
    try {
      const [dados, chave] = await Promise.all([
        carregarPlat(sb, this.props.adminOk),
        this.props.adminOk ? rpc(sb, 'admin_report_key_status').then((r) => (Array.isArray(r) ? r[0] : r) || null) : null,
      ]);
      // monta depois de tudo chegar, para não perder o que a pessoa digitou enquanto isso
      const P = montarPlat(dados, this.props.eu, Object.assign({}, this.state.plat || {}, ui || {}));
      this.setState({ plat: P, chave });
    } catch (e) { this.toast(traduz(e)); }
  }

  pd(fn, ok) {
    return aplicarAcao(this, fn, ok, {
      executar: async (name, args) => {
        const r = await rpc(sb, name, args);
        let aviso = null;
        for (const [fn, body] of aposOperacao(name, args, r)) {
          if (fn === 'limpar-contas') { funcao(sb, fn, body).catch(() => {}); continue; }
          try {
            const d = await funcao(sb, fn, body);
            if (d && d.message) aviso = d.message;
          } catch (e) {
            aviso = 'O convite foi registrado, mas o e-mail não saiu: ' + e.message +
              (name === 'invite_member' ? ' Cancele o convite e convide de novo para tentar outra vez.' : ' Use “Reenviar” para tentar de novo.');
          }
        }
        return aviso;
      },
      recarregar: (ui) => this.carregarPlat(ui),
      traduz,
    });
  }

  // exportação: o que está aberto no app é o histórico completo da família (carregado inteiro)
  async exportar(tipo) {
    await this.sync.flush();
    const eu = this.props.eu, dia = hojeLocal();
    const base = 'real-' + (eu.family_name || 'familia').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase() + '-' + dia;
    if (tipo === 'json') baixar(base + '.json', exportJson(this.state, { agora: new Date().toISOString(), familia: eu.family_name, email: eu.email }), 'application/json');
    else baixar(base + '.csv', exportCsv(this.state), 'text/csv;charset=utf-8');
    this.toast('Arquivo gerado no seu aparelho. Ele contém os dados financeiros da família: guarde em local seguro.');
  }

  ditar(onValor) {
    if (!vozDisponivel()) return this.toast('Este navegador não oferece ditado. Digite o valor no teclado.');
    if (this._parar) this._parar();
    this.setState({ modal: 'voz', vozTxt: 'Ouvindo… fale o valor, por exemplo “quarenta e cinco e noventa”.', vozV: null });
    this._parar = ouvir({
      onTexto: (alts, final) => {
        const v = alts.map(valorFalado).find((x) => x != null);
        this.setState({ vozTxt: '“' + alts[0] + '”', vozV: v != null ? v : null });
        if (final && v == null) this.setState({ vozTxt: 'Não entendi um valor em “' + alts[0] + '”. Tente de novo ou digite no teclado.' });
      },
      onErro: (err) => this.setState({ vozTxt: err === 'not-allowed' ? 'O microfone não foi liberado. Permita o uso do microfone para este site.' : 'Não foi possível ouvir. Tente de novo ou digite no teclado.' }),
      onFim: () => { this._parar = null; },
    });
    this._vozOk = onValor;
  }

  renderVals() {
    const v = super.renderVals();
    const S = this.state;
    const eu = this.props.eu;
    // ditado real
    const brl = (c) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    v.vozTit = 'Fale o valor';
    v.vozTxt = S.vozTxt || '';
    v.vozBtn = S.vozV != null ? 'Usar ' + brl(S.vozV) : 'Aguardando…';
    v.vozOk = () => { if (S.vozV == null) return; const c = S.vozV; this.setState({ modal: null }); this._vozOk && this._vozOk(c); };
    const fecharVoz = v.close;
    v.close = () => { if (this._parar) { this._parar(); this._parar = null; } fecharVoz(); };
    if (Array.isArray(v.pad)) v.pad = v.pad.map((k) => (k.mic ? Object.assign({}, k, { p: () => this.ditar((c) => this.setState((s) => ({ L: Object.assign({}, s.L, { cents: c }) }))) }) : k));
    if (Array.isArray(v.rpad)) v.rpad = v.rpad.map((k) => (k.mic ? Object.assign({}, k, { p: () => this.ditar((c) => this.setState({ recCents: c, modal: null })) }) : k));
    // administração: chave da planilha de verdade; "Atualizar agora" busca de novo no banco
    if (v.plat) {
      const ch = S.chave, ativa = !!(ch && ch.ativa);
      const quando = (d) => new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
      Object.assign(v.plat, {
        key: ativa, noKey: !!ch && !ativa, keyC: ativa ? '#8696aa' : '#ff5a5a',
        keyTxt: !ch ? '' : ativa
          ? 'Chave da planilha ativa (só leitura deste relatório)' + (ch.usada ? ' · última leitura pela planilha em ' + quando(ch.usada) + '.' : ' · a planilha ainda não leu com esta chave.')
          : 'Nenhuma chave ativa: a planilha não recebe dados até você gerar uma chave.',
        revoke: async () => {
          try { await rpc(sb, 'admin_revoke_report_key'); this.toast('Chave revogada. A planilha não recebe mais dados.'); } catch (e) { this.toast(traduz(e)); }
          this.carregarPlat();
        },
        newKey: async () => {
          try { const k = await rpc(sb, 'admin_new_report_key'); this.setState({ chaveNova: k }); } catch (e) { this.toast(traduz(e)); }
          this.carregarPlat();
        },
        upd: async () => { await this.carregarPlat(); this.toast('Dados atualizados.'); },
      });
    }
    // MOM: link de verdade, com o código guardado no banco (depois do #: não vai para servidores nem registros)
    if (v.rat) {
      const url = S.momTok ? location.origin + '/mom/#' + S.momTok : '';
      Object.assign(v.rat, {
        url: url || 'carregando o link…',
        copy: async () => { if (!url) return; try { await navigator.clipboard.writeText(url); this.toast('Link copiado.'); } catch { this.toast('Não foi possível copiar. Toque e segure o link para copiar.'); } },
        fill: () => { if (url) window.open(url, '_blank', 'noopener'); },
      });
    }
    // "Pular tudo": no protótipo carregava a família de exemplo; aqui conclui a configuração
    // inicial com os valores genéricos (como diz o texto da primeira tela)
    v.skip = () => { this.finishOnb(true); this.toast('Configuração genérica aplicada. Você pode ajustar tudo depois em Receitas & Despesas, Padrão e Config.'); };
    const papel = { titular: 'Titular', editor: 'Editor', leitura: 'Leitura' }[eu.role];
    v.conta = {
      txt: `${eu.email} · ${papel} da ${eu.family_name}` + (this.props.adminSemCodigo ? ' · ligue a verificação em duas etapas para usar a Administração' : ''),
      seg: () => this.props.onSeguranca(),
      inst: () => this.props.onInstalar(),
      podeInst: podeInstalar(),
      json: () => this.exportar('json'),
      csv: () => this.exportar('csv'),
      sair: () => this.props.auth.sair(),
    };
    return v;
  }
}

// ---------------------------------------------------------------- entrada e escolha da tela

const veioDeConvite = /type=invite/.test(location.hash);
const veioDeRecuperacao = /type=recovery/.test(location.hash);

class Raiz extends PreactComponent {
  state = { tela: 'carregando', aviso: null, fatores: [], seg: false };

  componentDidMount() {
    sb.auth.onAuthStateChange((evento) => {
      if (evento === 'PASSWORD_RECOVERY') this.setState({ tela: 'novaSenha' });
      if (evento === 'SIGNED_OUT') this.setState({ tela: 'entrar', app: null });
    });
    this.iniciar();
  }

  auth = {
    entrar: async (email, senha, manter) => {
      escolherManter(!!manter);
      const { error } = await sb.auth.signInWithPassword({ email, password: senha });
      if (error) throw error;
      await this.iniciar();
    },
    esqueci: async (email) => {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      if (error && !/rate/i.test(error.message)) throw error;
      if (error) throw error;
    },
    novaSenha: async (senha) => {
      const { error } = await sb.auth.updateUser({ password: senha });
      if (error) throw error;
    },
    verificarCodigo: async (code) => {
      const f = this.state.fatores.find((x) => x.status === 'verified');
      const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: f.id, code });
      if (error) throw error;
      await this.iniciar();
    },
    cadastrarAutenticador: async () => {
      // a lista 'totp' só traz os já confirmados: os cadastros pela metade ficam em 'all'
      const todos = (await sb.auth.mfa.listFactors()).data?.all || [];
      const antigos = todos.filter((f) => f.factor_type === 'totp' && f.status !== 'verified');
      for (const f of antigos) await sb.auth.mfa.unenroll({ factorId: f.id });
      const { data, error } = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Google Authenticator' });
      if (error) throw error;
      return { id: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
    },
    confirmarAutenticador: async (factorId, code) => {
      const { error } = await sb.auth.mfa.challengeAndVerify({ factorId, code });
      if (error) throw error;
      await this.lerFatores();
    },
    removerAutenticador: async (factorId) => {
      const { error } = await sb.auth.mfa.unenroll({ factorId });
      if (error) throw error;
      await sb.auth.refreshSession();
      await this.lerFatores();
    },
    criarFamilia: async (familia, nome) => { await rpc(sb, 'accept_platform_invite', { p_family_name: familia, p_name: nome }); await this.iniciar(); },
    entrarNaFamilia: async (nome) => { await rpc(sb, 'accept_member_invite', { p_name: nome }); await this.iniciar(); },
    sair: async () => {
      const app = this.state.app;
      if (app && app.sync.hasPending()) await app.sync.flush();
      await sb.auth.signOut();
      this.setState({ tela: 'entrar', app: null, seg: false });
    },
    email: '',
  };

  async lerFatores() {
    const { data } = await sb.auth.mfa.listFactors();
    const fatores = (data && data.totp) || [];
    this.setState({ fatores });
    return fatores;
  }

  async iniciar() {
    try {
      const { data: { session } } = await sb.auth.getSession();
      if (!session) return this.setState({ tela: 'entrar' });
      this.auth.email = session.user.email;
      if (veioDeConvite && !this._senhaFeita) return this.setState({ tela: 'senhaConvite' });
      if (veioDeRecuperacao && !this._senhaFeita) return this.setState({ tela: 'novaSenha' });
      const fatores = await this.lerFatores();
      const { data: nivel } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
      if (nivel && nivel.nextLevel === 'aal2' && nivel.currentLevel !== 'aal2') return this.setState({ tela: 'codigo' });
      const w = await whoami(sb);
      if (!w.family_id) {
        const convite = await myInvite(sb);
        return this.setState(convite ? { tela: 'boasVindas', convite } : { tela: 'aviso', aviso: { titulo: 'Conta sem família', texto: 'Sua conta não está ligada a nenhuma família do Real. Peça um convite ao titular da sua família ou ao administrador.' } });
      }
      if (w.family_status !== 'ativa') {
        return this.setState({ tela: 'aviso', aviso: { titulo: 'Acesso suspenso', texto: 'O acesso desta família está suspenso. Fale com o administrador do Real. Os dados continuam guardados.' } });
      }
      const aal2 = nivel && nivel.currentLevel === 'aal2';
      const eu = Object.assign({}, w, { user_id: session.user.id });
      const api = familyApi(sb);
      const loaded = await api.load();
      const hoje = hojeLocal();
      const inicial = loadState(realSeed(core, hoje), loaded.doc, loaded.entries, lerPrefs(eu.user_id));
      inicial.today = hoje;
      const app = { eu, api, inicial, adminOk: w.is_admin && aal2, adminSemCodigo: w.is_admin && !aal2, fatores };
      // recarrega; se a família não estiver mais acessível (suspensa, removida), volta à entrada
      const recarregarOuReavaliar = async (c) => {
        try { await this.ref?.recarregar(c); return true; } catch { await this.iniciar(); return false; }
      };
      app.sync = new FamilySync(api, {
        onConflict: async (c) => {
          if (!(await recarregarOuReavaliar(c))) return;
          if (c.docChanged) this.ref?.toast('Outro membro salvou alterações antes de você. Os dados foram recarregados: confira e refaça a última alteração da configuração. Seus lançamentos foram mantidos.');
        },
        onRemote: () => recarregarOuReavaliar(),
        onLost: () => this.iniciar(),
        onOffline: (n) => { if (n === 1) this.ref?.toast('Sem conexão: suas alterações serão enviadas assim que a internet voltar.'); },
        onOnline: () => this.ref?.toast('Conexão de volta: alterações enviadas.'),
        onError: (m) => { this.ref?.toast(traduz({ message: m })); recarregarOuReavaliar(); },
      });
      app.sync.reset(loaded);
      this.setState({ tela: 'app', app });
    } catch (e) {
      this.setState({ tela: 'aviso', aviso: { titulo: 'Não foi possível abrir o Real', texto: traduz(e) + ' Tente de novo em instantes.' } });
    }
  }

  render(_, st) {
    return h(Fragment, null, this.tela(st),
      st.passosInstalar ? h(InstrucoesInstalar, { onFechar: () => this.setState({ passosInstalar: false }) }) : null);
  }

  tela(st) {
    const sair = () => this.auth.sair();
    switch (st.tela) {
      case 'carregando': return h(Aviso, { titulo: 'Abrindo o Real…', texto: 'Carregando os dados da sua família.' });
      case 'entrar': return h(Entrar, { auth: this.auth, manterInicial: escolhaManter(), onEsqueci: () => this.setState({ tela: 'esqueci' }) });
      case 'esqueci': return h(Esqueci, { auth: this.auth, onVoltar: () => this.setState({ tela: 'entrar' }) });
      case 'novaSenha': return h(NovaSenha, { auth: this.auth, onPronto: () => { this._senhaFeita = true; history.replaceState(null, '', location.pathname); this.iniciar(); } });
      case 'senhaConvite': return h(NovaSenha, { auth: this.auth, titulo: 'Crie sua senha', texto: 'Esta senha é só sua. Cada pessoa da família entra com o próprio e-mail.',
        onPronto: () => { this._senhaFeita = true; history.replaceState(null, '', location.pathname); this.iniciar(); } });
      case 'codigo': return h(Codigo, { auth: this.auth, onSair: sair });
      case 'boasVindas': return h(BoasVindas, { convite: st.convite, auth: this.auth, onSair: sair });
      case 'aviso': return h(Aviso, Object.assign({ onSair: sair }, st.aviso));
      case 'app': {
        const a = st.app;
        return h('div', null,
          h(RealApp, { ref: (r) => { this.ref = r; }, inicial: a.inicial, sync: a.sync, api: a.api, eu: a.eu, auth: this.auth,
            admin: a.adminOk, adminOk: a.adminOk, adminSemCodigo: a.adminSemCodigo, startOnboarding: a.inicial.scr === 'onb', frameH: '100vh',
            onSeguranca: async () => { await this.lerFatores(); this.setState({ seg: true }); },
            onInstalar: async () => { if ((await instalar()) === 'instrucoes') this.setState({ passosInstalar: true }); } }),
          st.seg ? h(Seguranca, { auth: this.auth, fatores: st.fatores, onFechar: () => this.setState({ seg: false }) }) : null);
      }
      default: return null;
    }
  }
}

prepararInstalacao();
render(sb ? h(Raiz) : h(Aviso, { titulo: 'Real sem servidor configurado', texto: 'Esta montagem do app não sabe o endereço do banco. Monte de novo com REAL_SUPABASE_URL e REAL_SUPABASE_ANON_KEY.' }),
  document.getElementById('app'));
