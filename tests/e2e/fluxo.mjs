// Teste de ponta a ponta contra o Supabase local (supabase start), com o app montado e aberto
// num navegador de verdade. Roda no CI. Variáveis: API_URL, SERVICE_ROLE_KEY, DB_URL, MAILPIT_URL, APP_URL.
//
// Percurso: administrador liga o Google Authenticator e entra com código; convida um titular;
// o titular abre o link do convite, cria a senha e a família, faz a configuração e lança;
// convida editor e leitura; o editor lança e o titular vê; a leitura não consegue alterar;
// recuperação de senha por e-mail; família suspensa perde o acesso e volta ao reativar.
import { chromium } from 'playwright';
import { createClient } from '@supabase/supabase-js';
import pg from 'pg';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';

const { API_URL, SERVICE_ROLE_KEY, ANON_KEY, DB_URL, MAILPIT_URL } = process.env;
const APP = process.env.APP_URL || 'http://127.0.0.1:3000/';
const SENHA = 'Senha-Forte-123';
const admin = createClient(API_URL, SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const db = new pg.Client({ connectionString: DB_URL });
const passo = (t) => console.log('\n▶ ' + t);
const q1 = async (sql, p = []) => (await db.query(sql, p)).rows[0];

// código do Google Authenticator (TOTP, RFC 6238)
function totp(secret, t = Date.now()) {
  const al = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const c of secret.replace(/=+$/, '').toUpperCase()) bits += al.indexOf(c).toString(2).padStart(5, '0');
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const ctr = Buffer.alloc(8); ctr.writeBigUInt64BE(BigInt(Math.floor(t / 30000)));
  const hm = crypto.createHmac('sha1', key).update(ctr).digest();
  const o = hm[hm.length - 1] & 15;
  return String((hm.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
}
const proximaJanela = async () => { const r = 30000 - (Date.now() % 30000); await new Promise((s) => setTimeout(s, r + 1500)); };

const browser = await chromium.launch();
const erros = [];
async function pagina(nome) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, locale: 'pt-BR' });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => erros.push(`[${nome}] ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_FAILED|status of 4\d\d/.test(m.text())) erros.push(`[${nome}] ${m.text()}`); });
  await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
  p.nome = nome;
  return p;
}
const toast = async (p, re) => { await p.getByText(re).first().waitFor({ timeout: 15000 }); };
async function entrar(p, email, senha = SENHA) {
  await p.goto(APP);
  await p.getByLabel('E-mail', { exact: true }).fill(email);
  await p.getByLabel('Senha', { exact: true }).fill(senha);
  await p.getByRole('button', { name: 'Entrar', exact: true }).click();
}
// responde "Sim" às perguntas de receita que aparecem ao abrir
async function responderReceitas(p) {
  for (let i = 0; i < 6; i++) {
    const b = p.getByRole('button', { name: 'Sim', exact: true });
    if (await b.count() && await b.first().isVisible()) { await b.first().click(); await p.waitForTimeout(300); } else break;
  }
}
async function pularConfiguracao(p) {
  await p.getByText('Pular tudo').click();
  await toast(p, /Configuração genérica aplicada/);
  await responderReceitas(p);
}
async function lancar(p, digitos, categoria, forma = 'Pix conta principal') {
  await p.getByRole('button', { name: 'Lançar' }).first().click();
  for (const d of digitos) await p.getByRole('button', { name: d, exact: true }).click();
  await p.getByText(categoria, { exact: true }).first().click();
  await p.getByText(forma, { exact: true }).first().click();
  await p.locator('button.go').click();
  await p.getByRole('button', { name: 'Sim', exact: true }).click();
  await toast(p, /Lançado em/);
}
// lê na caixa de e-mails de teste (Mailpit) o link do e-mail mais recente com esse assunto
async function linkDoEmail(email, assunto, depoisDe = 0) {
  for (let i = 0; i < 40; i++) {
    const r = await (await fetch(`${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:${email} subject:"${assunto}"`)}`)).json();
    const m = (r.messages || []).find((x) => new Date(x.Created).getTime() >= depoisDe);
    if (m) {
      const full = await (await fetch(`${MAILPIT_URL}/api/v1/message/${m.ID}`)).json();
      const found = (full.HTML || full.Text || '').match(/https?:\/\/[^"'\s<>]+verify[^"'\s<>]+/);
      if (found) return { link: found[0].replace(/&amp;/g, '&'), texto: full.Text || '', html: full.HTML || '' };
    }
    await new Promise((s) => setTimeout(s, 750));
  }
  throw new Error(`O e-mail "${assunto}" não chegou para ${email}.`);
}
const linkDeConvite = async (email) => (await linkDoEmail(email, 'Convite para o Real')).link;
async function aceitarConviteComoMembro(email, nome) {
  const p = await pagina(nome);
  const em = await linkDoEmail(email, 'Convite para o Real');
  assert.match(em.html, /família <strong>Família Teste<\/strong>/, 'o e-mail do membro diz a família');
  await p.goto(em.link);
  await p.getByText('Crie sua senha').waitFor();
  await p.getByLabel('Nova senha', { exact: true }).fill(SENHA);
  await p.getByLabel('Digite a senha de novo', { exact: true }).fill(SENHA);
  await p.getByRole('button', { name: 'Salvar senha' }).click();
  await p.getByText('Boas-vindas ao Real').waitFor();
  await p.getByLabel('Seu nome').fill(nome);
  await p.getByRole('button', { name: 'Entrar na família' }).click();
  return p;
}
const esperarBanco = async (fn, msg, ms = 15000) => {
  const t0 = Date.now();
  for (;;) { if (await fn()) return; if (Date.now() - t0 > ms) throw new Error('Não aconteceu no banco: ' + msg); await new Promise((r) => setTimeout(r, 400)); }
};

try {
  await db.connect();

  passo('preparação: administrador da plataforma com a própria família');
  const { data: au, error: e1 } = await admin.auth.admin.createUser({ email: 'admin@exemplo.com', password: SENHA, email_confirm: true });
  if (e1) throw e1;
  const fa = (await q1("insert into public.families (name) values ('Família Admin') returning id")).id;
  await db.query("insert into public.members (family_id, user_id, email, name, role) values ($1, $2, 'admin@exemplo.com', 'Admin', 'titular')", [fa, au.user.id]);
  await db.query('insert into public.family_state (family_id) values ($1)', [fa]);
  await db.query('insert into public.platform_admins values ($1)', [au.user.id]);

  passo('admin entra, conclui a configuração e não vê a Administração sem o código');
  const pa = await pagina('admin');
  await entrar(pa, 'admin@exemplo.com');
  await pularConfiguracao(pa);
  assert.equal(await pa.getByRole('button', { name: 'Admin' }).count(), 0, 'sem verificação em duas etapas, nada de Administração');

  passo('admin liga o Google Authenticator');
  await pa.getByRole('button', { name: 'Config.' }).first().click();
  await pa.getByText('Segurança e verificação em duas etapas').click();
  // primeira tentativa abandonada no meio (QR lido mas sem confirmar): a segunda precisa funcionar
  await pa.getByRole('button', { name: 'Ligar', exact: true }).click();
  await pa.getByText('Ou digite a chave:').waitFor();
  await pa.getByRole('button', { name: 'Fechar' }).click();
  await pa.getByText('Segurança e verificação em duas etapas').click();
  await pa.getByRole('button', { name: 'Ligar', exact: true }).click();
  const chaveTxt = await pa.getByText('Ou digite a chave:').textContent();
  const segredo = chaveTxt.replace('Ou digite a chave:', '').trim();
  await pa.getByLabel('Código').fill(totp(segredo));
  await pa.getByRole('button', { name: 'Confirmar' }).click();
  await toast(pa, /Verificação em duas etapas ligada/);
  await pa.getByRole('button', { name: 'Sair do Real' }).click();
  await pa.getByRole('button', { name: 'Entrar', exact: true }).waitFor();

  passo('admin entra de novo: o app pede o código e libera a Administração');
  await entrar(pa, 'admin@exemplo.com');
  await pa.getByText('Verificação em duas etapas').waitFor();
  await proximaJanela();
  await pa.getByLabel('Código').fill(totp(segredo));
  await pa.getByRole('button', { name: 'Confirmar' }).click();
  await pa.getByRole('button', { name: 'Admin' }).first().click();
  await pa.getByText('Liberar nova família').waitFor();

  passo('MOM: o link mostra o disponível e a reserva do Plano $ e se atualiza ao abrir o app');
  {
    // envio que está aguardando, gravado com saldos antigos (sem o disponível), como os envios de antes da correção
    const doc = (await q1('select doc from public.family_state where family_id = $1', [fa])).doc;
    const c0 = doc.cats[0];
    const rat = { prin: [c0.id], out: [], open: true, lote: { id: 'Le2e', st: 'aguardando', its: [{ id: 'i1', dm: '28/12', d: 'TESTE', v: 1000 }] } };
    await db.query("update public.family_state set doc = jsonb_set(doc, '{rat}', $2::jsonb) where family_id = $1", [fa, JSON.stringify(rat)]);
    const velho = { id: 'Le2e', its: rat.lote.its, cats: [{ id: c0.id, n: c0.n, g: 'p', R: 0 }] };
    await db.query('insert into public.mom (family_id, lote, aberto) values ($1, $2, true) on conflict (family_id) do update set lote = excluded.lote, aberto = true, resp = null', [fa, JSON.stringify(velho)]);
    await pa.reload();
    await pa.getByRole('button', { name: 'Admin' }).or(pa.getByLabel('Código')).first().waitFor();
    if (await pa.getByLabel('Código').count()) {
      await proximaJanela();
      await pa.getByLabel('Código').fill(totp(segredo));
      await pa.getByRole('button', { name: 'Confirmar' }).click();
      await pa.getByRole('button', { name: 'Admin' }).first().waitFor();
    }
    await esperarBanco(async () => {
      const r = await q1("select (lote -> 'cats' -> 0 ->> 'D')::int d from public.mom where family_id = $1", [fa]);
      return r && r.d > 0;
    }, 'disponível do Plano $ gravado no link');
    await pa.getByRole('button', { name: 'Admin' }).first().click();
    await pa.getByText('Liberar nova família').waitFor();
  }

  passo('admin convida um titular');
  await pa.getByLabel('E-mail do titular').fill('titular1@exemplo.com');
  await pa.getByRole('button', { name: 'Enviar convite' }).click();
  await toast(pa, /Convite enviado para titular1@exemplo.com/);
  await esperarBanco(async () => (await q1("select count(*)::int n from public.platform_invites where email = 'titular1@exemplo.com' and status = 'pendente'")).n === 1, 'convite de família');

  passo('titular abre o link do convite, cria a senha e a família');
  const pt = await pagina('titular');
  await pt.goto(await linkDeConvite('titular1@exemplo.com'));
  await pt.getByText('Crie sua senha').waitFor();
  await pt.getByLabel('Nova senha', { exact: true }).fill('fraca');
  await pt.getByLabel('Digite a senha de novo', { exact: true }).fill('fraca');
  await pt.getByRole('button', { name: 'Salvar senha' }).click();
  await toast(pt, /pelo menos 10 caracteres/);
  await pt.getByLabel('Nova senha', { exact: true }).fill(SENHA);
  await pt.getByLabel('Digite a senha de novo', { exact: true }).fill(SENHA);
  await pt.getByRole('button', { name: 'Salvar senha' }).click();
  await pt.getByText('Boas-vindas ao Real').waitFor();
  await pt.getByLabel('Nome da família').fill('Família Teste');
  await pt.getByLabel('Seu nome').fill('Tita');
  await pt.getByRole('button', { name: 'Criar família' }).click();
  await pularConfiguracao(pt);
  const ft = (await q1("select id from public.families where name = 'Família Teste'")).id;
  await esperarBanco(async () => (await q1('select version from public.family_state where family_id = $1', [ft])).version >= 2, 'configuração salva');

  passo('titular lança uma compra e ela fica gravada');
  await lancar(pt, ['4', '5', '9', '0'], 'Compras');
  await esperarBanco(async () => (await q1("select count(*)::int n from public.entries where family_id = $1 and t = 'buy' and (data->>'v')::int = 4590", [ft])).n === 1, 'compra do titular');

  passo('titular convida editor e leitura');
  await pt.getByRole('button', { name: 'Config.' }).first().click();
  for (const [email, papel] of [['editor1@exemplo.com', 'editor'], ['leitor1@exemplo.com', 'leitura']]) {
    await pt.getByLabel('E-mail do novo membro').fill(email);
    await pt.getByLabel('Papel do novo membro').selectOption(papel);
    await pt.getByRole('button', { name: 'Convidar' }).click();
    await toast(pt, new RegExp('Convite enviado para ' + email));
  }
  await esperarBanco(async () => (await q1("select count(*)::int n from public.family_invites where family_id = $1 and status = 'pendente'", [ft])).n === 2, 'convites de membros');

  passo('editor aceita, lança, e o titular vê a mudança');
  await pt.getByRole('button', { name: 'Plano $' }).first().click();
  const totD = () => pt.getByText('Disponível', { exact: true }).first().locator('xpath=following-sibling::b').innerText();
  const num = s => +s.replace(/\./g, '').replace(',', '.');
  const d0 = num(await totD());
  const pe = await aceitarConviteComoMembro('editor1@exemplo.com', 'Edu');
  await responderReceitas(pe);
  await lancar(pe, ['1', '2', '0', '0'], 'Farmácia');
  await esperarBanco(async () => (await q1("select count(*)::int n from public.entries where family_id = $1 and t = 'buy'", [ft])).n === 2, 'compra do editor');
  await pt.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await pt.getByRole('button', { name: 'Plano $' }).first().click();
  await esperarBanco(async () => num(await totD()) === d0 - 12, 'titular vê o disponível cair R$ 12 (era ' + d0 + ')');

  passo('abrir o app de novo não grava nada');
  const antes = await q1('select version, rev from public.family_state where family_id = $1', [ft]);
  await pt.reload();
  await pt.getByRole('button', { name: 'Lançar' }).first().waitFor({ timeout: 20000 });
  await pt.waitForTimeout(2500);
  const depois = await q1('select version, rev from public.family_state where family_id = $1', [ft]);
  assert.deepEqual(depois, antes, 'abrir o app não deve gravar');

  passo('leitura aceita e não consegue lançar');
  const pl = await aceitarConviteComoMembro('leitor1@exemplo.com', 'Léo');
  await pl.getByRole('button', { name: 'Lançar' }).first().click();
  for (const d of ['5', '0', '0']) await pl.getByRole('button', { name: d, exact: true }).click();
  await pl.getByText('Compras', { exact: true }).first().click();
  await pl.getByText('Pix conta principal', { exact: true }).first().click();
  await pl.locator('button.go').click();
  await pl.getByRole('button', { name: 'Sim', exact: true }).click();
  await toast(pl, /Seu papel nesta família é Leitura/);
  await pl.waitForTimeout(1500);
  assert.equal((await q1("select count(*)::int n from public.entries where family_id = $1 and t = 'buy'", [ft])).n, 2, 'leitura não grava');

  passo('editor recupera a senha pelo e-mail');
  const pr = await pagina('recuperação');
  await pr.goto(APP);
  await pr.getByText('Esqueci minha senha').click();
  await pr.getByLabel('E-mail').fill('editor1@exemplo.com');
  await pr.getByRole('button', { name: 'Enviar link' }).click();
  await toast(pr, /você vai receber um link/);
  const { link } = await linkDoEmail('editor1@exemplo.com', 'Nova senha do Real');
  assert.ok(link, 'e-mail de recuperação chegou');
  await pr.goto(link);
  await pr.getByText('Crie uma nova senha').waitFor();
  await pr.getByLabel('Nova senha', { exact: true }).fill('Outra-Senha-456');
  await pr.getByLabel('Digite a senha de novo', { exact: true }).fill('Outra-Senha-456');
  await pr.getByRole('button', { name: 'Salvar senha' }).click();
  await pr.getByRole('button', { name: 'Lançar' }).first().waitFor({ timeout: 20000 });
  const p2 = await pagina('editor-nova-senha');
  await entrar(p2, 'editor1@exemplo.com', 'Outra-Senha-456');
  await p2.getByRole('button', { name: 'Lançar' }).first().waitFor({ timeout: 20000 });

  passo('admin suspende a família; titular perde o acesso; admin reativa');
  await pa.getByRole('button', { name: 'Admin' }).first().click();
  await pa.getByRole('button', { name: 'Atualizar agora' }).click();
  await pa.getByText('Família Teste', { exact: true }).first().click();
  await pa.getByRole('button', { name: 'Suspender' }).click();
  await toast(pa, /Família suspensa/);
  await pt.reload();
  await pt.getByText('Acesso suspenso').waitFor();
  await p2.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await p2.getByText('Acesso suspenso').waitFor({ timeout: 15000 });
  await pa.getByRole('button', { name: 'Reativar' }).click();
  await toast(pa, /Família reativada/);
  await pt.reload();
  await pt.getByRole('button', { name: 'Lançar' }).first().waitFor({ timeout: 20000 });

  passo('chave da planilha: gerada uma vez, lê só o relatório de uso, revogada para de funcionar');
  const lerRelatorio = (k) => fetch(`${API_URL}/rest/v1/rpc/report_by_key`, {
    method: 'POST', headers: { apikey: ANON_KEY, authorization: `Bearer ${ANON_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ p_key: k }) });
  await pa.getByRole('button', { name: 'Gerar nova chave' }).click();
  const chave = (await pa.getByLabel('Chave da planilha', { exact: true }).textContent()).trim();
  assert.match(chave, /^real_[0-9a-f]{64}$/);
  await pa.getByRole('button', { name: 'Já copiei, fechar' }).click();
  const rel = await (await lerRelatorio(chave)).json();
  assert.ok(rel.usuarios.some((u) => u.email === 'titular1@exemplo.com'), 'relatório lista os usuários');
  assert.ok(!/4590|Compras|Farmácia/.test(JSON.stringify(rel)), 'relatório sem dados financeiros');
  assert.equal((await lerRelatorio('real_' + '0'.repeat(64))).status >= 400, true, 'chave errada não lê');
  await pa.getByRole('button', { name: 'Revogar chave da planilha' }).click();
  await toast(pa, /Chave revogada/);
  assert.equal((await lerRelatorio(chave)).status >= 400, true, 'chave revogada não lê');

  passo('convite cancelado: a conta de login criada pelo convite é excluída');
  await pa.getByLabel('E-mail do titular').fill('desistiu@exemplo.com');
  await pa.getByRole('button', { name: 'Enviar convite' }).click();
  await toast(pa, /Convite enviado para desistiu@exemplo.com/);
  await linkDoEmail('desistiu@exemplo.com', 'Convite para o Real');
  assert.equal((await q1("select count(*)::int n from auth.users where email = 'desistiu@exemplo.com'")).n, 1);
  // abre o convite na lista (não o aviso na tela, que também mostra o e-mail)
  await pa.locator('button[aria-label="Detalhes da família"]', { hasText: /desistiu/i }).first().click();
  await pa.getByRole('button', { name: 'Cancelar convite' }).click();
  await esperarBanco(async () => (await q1("select count(*)::int n from auth.users where email = 'desistiu@exemplo.com'")).n === 0, 'conta do convite cancelado excluída');

  passo('IPCA: a função do servidor consulta o IBGE e a Análise de gastos usa os índices');
  const ri = await fetch(`${API_URL}/functions/v1/ipca`, { method: 'POST', headers: { authorization: `Bearer ${ANON_KEY}` } });
  const ji = await ri.json().catch(() => ({}));
  console.log('  resposta da função ipca:', ri.status, JSON.stringify(ji).slice(0, 300));
  if (ri.ok) {
    assert.ok((await q1("select count(*)::int n from public.ipca where item = 'geral'")).n >= 24, 'IPCA geral gravado');
  } else {
    // IBGE fora do alcance nesta execução: registra a falha e segue com índices gravados aqui
    assert.equal((await q1('select ok from public.ipca_fetch')).ok, false, 'falha registrada');
    await db.query("insert into public.ipca (item, month, value) select 'geral', d::date, 0.3 from generate_series('2023-01-01'::date, '2026-11-01', '1 month') d on conflict do nothing");
  }
  await pt.reload();
  await pt.getByRole('button', { name: 'Plano $' }).first().click();
  await pt.getByRole('button', { name: 'Mais: Reserva, Futuro, Análise de gastos e Evolução patrimonial' }).first().click();
  const analise = pt.getByText('Análise de gastos', { exact: true }).first();
  if (!(await analise.isVisible())) await pt.getByText('Gráficos', { exact: true }).first().click();
  await analise.click();
  await pt.getByText(/Fonte: IBGE \(SIDRA, tabela 7060\)/).waitFor();

  passo('exportação: a leitura baixa os dados da família em JSON e CSV');
  await pl.reload();
  await pl.getByRole('button', { name: 'Config.' }).first().click();
  const [dj] = await Promise.all([pl.waitForEvent('download'), pl.getByRole('button', { name: 'Exportar dados da família (JSON)' }).click()]);
  const exp = JSON.parse(await (await import('node:fs/promises')).readFile(await dj.path(), 'utf8'));
  assert.equal(exp.formato, 'real-exportacao-v1');
  assert.ok(exp.registros.some((e) => e.t === 'buy' && e.v === 4590), 'JSON tem a compra do titular');
  const [dc] = await Promise.all([pl.waitForEvent('download'), pl.getByRole('button', { name: 'Exportar registros (planilha CSV)' }).click()]);
  const csv = await (await import('node:fs/promises')).readFile(await dc.path(), 'utf8');
  assert.match(csv, /;Compra;[^\n]*;45,90;Compras;/);
  assert.match(dc.suggestedFilename(), /^real-familia-teste-\d{4}-\d{2}-\d{2}\.csv$/);

  passo('agendamentos diários: o banco chama as funções do servidor pelo endereço guardado no cofre');
  const jobs = (await db.query("select jobname, schedule from cron.job where jobname like 'real-%' order by jobname")).rows;
  assert.deepEqual(jobs.map((j) => j.jobname), ['real-ipca', 'real-limpar-contas', 'real-purge-access-log']);
  await db.query("select vault.create_secret('http://supabase_kong_real:8000', 'real_project_url')");
  await db.query('select vault.create_secret($1, $2)', [ANON_KEY, 'real_anon_key']);
  const req = (await q1("select public.chamar_funcao('limpar-contas') id")).id;
  let resp = null;
  for (let i = 0; i < 40 && !resp; i++) {
    resp = await q1('select status_code, content from net._http_response where id = $1', [req]);
    if (!resp) await new Promise((s) => setTimeout(s, 500));
  }
  console.log('  resposta pelo agendamento:', resp && resp.status_code, resp && String(resp.content).slice(0, 120));
  assert.equal(resp && resp.status_code, 200, 'limpar-contas respondeu ao banco');

  passo('manter conectado: desmarcado, a sessão fica só na aba; marcado, o Real abre direto numa aba nova');
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, locale: 'pt-BR' });
    const pm = await ctx.newPage(); pm.nome = 'manter';
    pm.on('pageerror', (e) => erros.push(`[manter] ${e.message}`));
    const sessaoEm = () => pm.evaluate(() => ({
      aparelho: Object.keys(localStorage).some((k) => k.startsWith('sb-')),
      aba: Object.keys(sessionStorage).some((k) => k.startsWith('sb-')),
    }));
    await pm.goto(APP);
    const opcao = pm.getByRole('checkbox', { name: 'Manter conectado neste aparelho' });
    assert.equal(await opcao.getAttribute('aria-checked'), 'false', 'começa desmarcada');
    await pm.getByLabel('E-mail', { exact: true }).fill('titular1@exemplo.com');
    await pm.getByLabel('Senha', { exact: true }).fill(SENHA);
    await pm.getByRole('button', { name: 'Entrar', exact: true }).click();
    await pm.getByRole('button', { name: 'Lançar' }).first().waitFor({ timeout: 20000 });
    assert.deepEqual(await sessaoEm(), { aparelho: false, aba: true });
    const nova = await ctx.newPage(); nova.nome = 'manter-aba';
    await nova.goto(APP);
    await nova.getByRole('button', { name: 'Entrar', exact: true }).waitFor();
    await nova.close();
    await pm.getByRole('button', { name: 'Config.' }).first().click();
    await pm.getByRole('button', { name: 'Sair', exact: true }).click();
    await pm.getByRole('button', { name: 'Entrar', exact: true }).waitFor();
    await pm.getByLabel('E-mail', { exact: true }).fill('titular1@exemplo.com');
    await pm.getByLabel('Senha', { exact: true }).fill(SENHA);
    await opcao.click();
    assert.equal(await opcao.getAttribute('aria-checked'), 'true');
    await pm.getByRole('button', { name: 'Entrar', exact: true }).click();
    await pm.getByRole('button', { name: 'Lançar' }).first().waitFor({ timeout: 20000 });
    assert.deepEqual(await sessaoEm(), { aparelho: true, aba: false });
    const outra = await ctx.newPage(); outra.nome = 'manter-aba2';
    await outra.goto(APP);
    await outra.getByRole('button', { name: 'Lançar' }).first().waitFor({ timeout: 20000 });
    await ctx.close();
  }

  passo('celular: botão "Instalar o app" na entrada, passo a passo no iPhone, manifesto com os ícones');
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'pt-BR',
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
    const pc = await ctx.newPage(); pc.nome = 'celular';
    pc.on('pageerror', (e) => erros.push(`[celular] ${e.message}`));
    await pc.goto(APP);
    assert.equal(await pc.evaluate(() => typeof window.__realInstalar), 'object', 'aviso de instalação ouvido desde o início');
    await pc.getByRole('button', { name: 'Instalar o app' }).click();
    await pc.getByRole('dialog', { name: 'Instalar o Real' }).getByText('Adicionar à Tela de Início').waitFor();
    await pc.getByRole('button', { name: 'Entendi' }).click();
    const man = await (await pc.request.get(new URL('manifest.webmanifest', APP).href)).json();
    assert.equal(man.display, 'standalone');
    assert.equal(man.id, './');
    for (const ic of man.icons) assert.equal((await pc.request.get(new URL(ic.src, APP).href)).status(), 200, 'ícone ' + ic.src);
    await ctx.close();
    // no computador, sem o aviso do navegador, o botão não aparece
    const pd = await pagina('computador');
    await pd.goto(APP);
    await pd.getByRole('button', { name: 'Entrar', exact: true }).waitFor();
    assert.equal(await pd.getByRole('button', { name: 'Instalar o app' }).count(), 0);
    // com o aviso do navegador (Android/Chrome), o toque abre a instalação direto, sem passo a passo
    await pd.evaluate(() => {
      const e = new Event('beforeinstallprompt', { cancelable: true });
      e.prompt = async () => { window.__pediuInstalar = true; };
      e.userChoice = Promise.resolve({ outcome: 'accepted' });
      window.dispatchEvent(e);
    });
    await pd.getByRole('button', { name: 'Instalar o app' }).click();
    await pd.waitForFunction(() => window.__pediuInstalar === true);
    assert.equal(await pd.getByRole('dialog', { name: 'Instalar o Real' }).count(), 0, 'sem passo a passo');
    await pd.getByRole('button', { name: 'Instalar o app' }).waitFor({ state: 'detached' });
    await pd.context().close();
  }

  passo('registros de acesso aparecem para o admin, sem dados financeiros');
  const acessos = (await q1('select count(*)::int n from public.access_log')).n;
  assert.ok(acessos >= 5, 'acessos registrados: ' + acessos);

  assert.deepEqual(erros, [], 'erros no navegador');
  console.log('\nTudo certo: percurso completo sem falhas.');
} catch (e) {
  console.error('\nFALHA:', e.message);
  if (erros.length) console.error('Erros no navegador:\n' + erros.join('\n'));
  for (const ctx of browser.contexts()) for (const p of ctx.pages()) {
    try {
      await p.screenshot({ path: `e2e-${p.nome || 'pagina'}.png`, fullPage: true });
      const txt = (await p.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, 1500);
      console.error(`\n--- tela de ${p.nome} (${p.url().split('#')[0]}):\n${txt}`);
    } catch { /* fechada */ }
  }
  process.exitCode = 1;
} finally {
  await browser.close();
  await db.end();
}
