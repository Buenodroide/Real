// Configura o projeto hospedado do Supabase pela API de gerenciamento:
// login (endereço do app, só convite, senha forte, autenticador, textos dos e-mails em português,
// envio pela Brevo quando configurado) e o cofre usado pelos agendamentos diários.
// Variáveis: SUPABASE_ACCESS_TOKEN, SUPABASE_PROJECT_REF, SUPABASE_ANON_KEY, APP_URL
// opcionais (Brevo): SMTP_USER, SMTP_PASS, EMAIL_REMETENTE
// Uso: node scripts/configurar-supabase.mjs [--mostrar]   (--mostrar só imprime, sem enviar)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const tpl = (f) => fs.readFileSync(path.join(raiz, 'supabase/templates', f), 'utf8');

export const temSmtp = (env) => !!(env.SMTP_USER && env.SMTP_PASS && env.EMAIL_REMETENTE);

export function configuracaoLogin(env) {
  const app = env.APP_URL.replace(/\/?$/, '/');
  const c = {
    site_url: app,
    uri_allow_list: app,
    disable_signup: true,                       // só por convite
    external_email_enabled: true,
    mailer_autoconfirm: false,
    mailer_secure_email_change_enabled: true,
    password_min_length: 10,
    password_required_characters: 'abcdefghijklmnopqrstuvwxyz:ABCDEFGHIJKLMNOPQRSTUVWXYZ:0123456789',
    mfa_totp_enroll_enabled: true,
    mfa_totp_verify_enabled: true,
    mailer_otp_exp: 3600,
  };
  // o plano gratuito só aceita textos próprios nos e-mails com servidor de e-mail próprio (Brevo):
  // sem ela, os e-mails saem com o texto padrão do Supabase (em inglês)
  if (temSmtp(env)) {
    Object.assign(c, {
      smtp_host: 'smtp-relay.brevo.com', smtp_port: '587',
      smtp_user: env.SMTP_USER.trim(), smtp_pass: env.SMTP_PASS.trim(),
      smtp_admin_email: env.EMAIL_REMETENTE.trim(), smtp_sender_name: 'Real',
      rate_limit_email_sent: 60,
    });
  }
  return c;
}
// textos em português: gravados DEPOIS da Brevo, numa segunda chamada. Mandados junto com ela, o
// Supabase gravava a Brevo e descartava os textos sem erro (o projeto ainda não tinha e-mail próprio).
export const configuracaoTextos = () => ({
  mailer_subjects_invite: 'Convite para o Real',
  mailer_templates_invite_content: tpl('convite.html'),
  mailer_subjects_recovery: 'Nova senha do Real',
  mailer_templates_recovery_content: tpl('recuperacao.html'),
});
// aviso de senha alterada: campos mais novos da API; se o projeto não aceitar, só avisa
export const configuracaoAviso = () => ({
  mailer_notifications_password_changed_enabled: true,
  mailer_subjects_password_changed_notification: 'Sua senha do Real foi alterada',
  mailer_templates_password_changed_notification_content: tpl('senha-alterada.html'),
});

const lit = (s) => "'" + String(s).replace(/'/g, "''") + "'";
export const sqlCofre = (env) => `
do $$ begin
  perform vault.update_secret(id, ${lit(env.SUPABASE_URL)}) from vault.secrets where name = 'real_project_url';
  if not found then perform vault.create_secret(${lit(env.SUPABASE_URL)}, 'real_project_url'); end if;
  perform vault.update_secret(id, ${lit(env.SUPABASE_ANON_KEY)}) from vault.secrets where name = 'real_anon_key';
  if not found then perform vault.create_secret(${lit(env.SUPABASE_ANON_KEY)}, 'real_anon_key'); end if;
end $$;`;

async function api(env, metodo, caminho, corpo) {
  const r = await fetch(`https://api.supabase.com/v1/projects/${env.SUPABASE_PROJECT_REF}${caminho}`, {
    method: metodo,
    headers: { authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, 'content-type': 'application/json' },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  const txt = await r.text();
  if (!r.ok) throw new Error(`${metodo} ${caminho}: ${r.status} ${txt.slice(0, 300)}`);
  return txt;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const env = { ...process.env };
  for (const v of ['SUPABASE_PROJECT_REF', 'SUPABASE_ANON_KEY', 'APP_URL']) if (!env[v]) throw new Error('defina ' + v);
  env.SUPABASE_URL = `https://${env.SUPABASE_PROJECT_REF}.supabase.co`;
  const login = configuracaoLogin(env);
  if (process.argv.includes('--mostrar')) {
    const vis = { ...login, ...(temSmtp(env) ? configuracaoTextos() : {}), smtp_pass: login.smtp_pass ? '***' : undefined };
    for (const k of Object.keys(vis)) if (/_content$/.test(k)) vis[k] = `(${vis[k].length} caracteres)`;
    console.log(JSON.stringify(vis, null, 2));
    process.exit(0);
  }
  if (!env.SUPABASE_ACCESS_TOKEN) throw new Error('defina SUPABASE_ACCESS_TOKEN');
  await api(env, 'PATCH', '/config/auth', login);
  console.log('login configurado' + (login.smtp_host ? ' (e-mails pela Brevo)' : ' (e-mails pelo servidor padrão do Supabase: só para testes, com limite baixo)'));
  if (temSmtp(env)) {
    const textos = configuracaoTextos();
    await api(env, 'PATCH', '/config/auth', textos);
    // confere o que ficou gravado: o Supabase já descartou os textos sem dar erro
    const gravado = JSON.parse(await api(env, 'GET', '/config/auth'));
    for (const k of ['mailer_subjects_invite', 'mailer_subjects_recovery']) {
      if (gravado[k] !== textos[k]) throw new Error(`o texto em português não ficou gravado (${k} = ${JSON.stringify(gravado[k])})`);
    }
    if (!gravado.mailer_templates_invite_content || !gravado.mailer_templates_invite_content.includes('real_tipo')) throw new Error('o modelo do convite em português não ficou gravado');
    console.log('textos dos e-mails em português gravados e conferidos (convite e nova senha)');
    try { await api(env, 'PATCH', '/config/auth', configuracaoAviso()); console.log('aviso de senha alterada ligado'); }
    catch (e) { console.log('::warning::aviso de senha alterada não configurado: ' + e.message); }
  } else {
    console.log('::warning::Sem a Brevo, os e-mails de convite e de nova senha saem com o texto padrão do Supabase (em inglês). Os textos em português entram quando a Brevo for configurada.');
  }
  await api(env, 'POST', '/database/query', { query: sqlCofre(env) });
  console.log('cofre dos agendamentos atualizado');
}
