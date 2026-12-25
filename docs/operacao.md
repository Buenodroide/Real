# Operação do Real: contas, segredos e rotinas

Este guia é para você, administrador. **Primeira vez? Siga `docs/passo-a-passo.md`**, que explica tela por tela. **Nenhuma senha ou chave passa pelo chat nem entra no
repositório.** Os valores secretos vão só para os cofres do GitHub (Settings › Environments) e do
Supabase. Os itens marcados como *variável* não são secretos (endereços, chave pública do app);
os marcados como *segredo* são.

Enquanto um item não estiver configurado, a publicação e o backup **avisam e não fazem nada**.

## 1. Supabase (banco, login e funções do servidor)

1. Crie dois projetos no plano gratuito, região **South America (São Paulo)**:
   `real-homologacao` e `real-producao`. Guarde a senha do banco de cada um no seu gerenciador de senhas.
2. Em cada projeto, Project Settings › API Keys › Legacy API Keys: anote o **Project ref** e a chave **anon public** (começa com `eyJ`).
   Nunca use a chave `service_role` fora do Supabase.
3. Na sua conta do Supabase, Account › Access Tokens: crie um token para o GitHub publicar.
4. Para o backup (só produção): Settings › Database › Connection string › **Session pooler**
   (o GitHub não alcança o endereço direto, que é só IPv6). Troque `[YOUR-PASSWORD]` pela senha do banco.

## 2. Cloudflare Pages (telas do app)

1. Crie a conta e anote o **Account ID** (página inicial do painel).
2. My Profile › API Tokens › Create Token › modelo "Edit Cloudflare Workers" ou permissão
   **Account › Cloudflare Pages › Edit**.
3. Nomes sugeridos dos projetos: `real-homologacao` e `real` (a publicação cria o projeto se não existir).
   O endereço fica `https://real.pages.dev` (ou um domínio próprio, se você quiser).

## 3. GitHub: ambientes e aprovação

Settings › Environments do repositório `buenodroide/real`:

- Crie **homologacao** (publica sozinho a cada mudança aprovada na `main`).
- Crie **producao** e marque **Required reviewers** com o seu usuário: toda publicação em produção
  pede a sua aprovação no GitHub.
- Crie **backup** (sem revisor, para rodar sozinho todo dia) só com os itens de backup abaixo.

Em cada ambiente:

| Nome | Tipo | Valor |
|---|---|---|
| `SUPABASE_ACCESS_TOKEN` | segredo | token do item 1.3 |
| `SUPABASE_DB_PASSWORD` | segredo | senha do banco do projeto daquele ambiente |
| `SUPABASE_PROJECT_REF` | variável | Project ref daquele projeto |
| `SUPABASE_ANON_KEY` | variável | chave anon public daquele projeto |
| `APP_URL` | variável | endereço das telas, por exemplo `https://real.pages.dev/` |
| `CLOUDFLARE_API_TOKEN` | segredo | token do item 2.2 |
| `CLOUDFLARE_ACCOUNT_ID` | variável | Account ID |
| `CLOUDFLARE_PROJECT` | variável | `real-homologacao` ou `real` |

No ambiente **backup**:

| Nome | Tipo | Valor |
|---|---|---|
| `SUPABASE_DB_URL` | segredo | endereço do Session pooler (item 1.4) |
| `BACKUP_TOKEN` | segredo | token do item 5.2 |
| `BACKUP_REPO` | variável | `buenodroide/real-backups` |
| `AGE_RECIPIENT` | variável | chave **pública** do item 5.3 (começa com `age1`) |

Para publicar em produção: Actions › Publicar › Run workflow › `producao`, e aprove.

## 4. Brevo (envio dos e-mails)

Sem a Brevo, o Supabase só envia e-mails de teste: poucos por hora e **apenas para os e-mails da
equipe do projeto no Supabase**. Os convites para outras famílias só funcionam com a Brevo.
Além disso, no plano gratuito os textos em português dos e-mails só entram com a Brevo; sem ela,
os e-mails saem com o texto padrão do Supabase, em inglês.

1. Crie a conta e confirme o remetente (de preferência um domínio próprio, com SPF e DKIM).
2. SMTP & API › SMTP: gere uma chave SMTP.
3. Em cada ambiente do GitHub: `SMTP_USER` (segredo, o login SMTP), `SMTP_PASS` (segredo, a chave SMTP)
   e `EMAIL_REMETENTE` (variável, por exemplo `nao-responda@seudominio.com.br`).
4. Rode a publicação de novo: ela liga o envio pela Brevo.

## 5. Backups

1. Crie o repositório **privado** `buenodroide/real-backups` (vazio).
2. GitHub › Settings › Developer settings › Fine-grained tokens: acesso **só** a `real-backups`,
   permissão Contents: Read and write. Validade de 1 ano (anote para renovar).
3. No **seu computador**, gere o par de chaves do age (instale o age antes:
   https://github.com/FiloSottile/age):
   `age-keygen -o real-backup-chave.txt`
   O arquivo tem a chave **privada**: guarde em dois lugares seguros fora da internet
   (por exemplo, pen drive e gerenciador de senhas). **Sem ela, nenhum backup pode ser aberto.**
   A linha `# public key: age1...` é a chave pública, que vai em `AGE_RECIPIENT`.
4. O backup roda todo dia às 3h23 (Brasília). Guarda 35 dias e o 1º de cada mês por 12 meses.

**Restaurar** (em um projeto novo do Supabase, depois de publicar nele):
`DB_URL="<session pooler do projeto novo>" AGE_KEY_FILE=real-backup-chave.txt bash scripts/restaurar.sh real-AAAA-MM-DD.sql.gz.age`
O CI testa backup e restauração a cada mudança.

## 6. Primeiro administrador (uma vez, em produção)

1. Supabase › Authentication › Users › **Invite user** com o seu e-mail.
2. Supabase › SQL Editor:
   `insert into public.platform_invites (email) values ('seu-email@exemplo.com');`
3. Abra o convite, crie a senha, dê nome à sua família.
4. SQL Editor:
   `insert into public.platform_admins select id from auth.users where email = 'seu-email@exemplo.com';`
5. Entre no Real, ligue a verificação em duas etapas (Config. › Sua conta) e entre de novo com o
   código: a aba Admin aparece. A partir daí, convide as famílias pelo app.

## 7. Planilha "real app"

1. Na Administração, **Gerar nova chave**: copie os três valores mostrados.
2. Siga as instruções no topo de `apps-script/real-app.gs` (planilha nova, colar o script,
   propriedades, executar `instalar`).

## Rotinas automáticas

| Rotina | Quando (Brasília) | Onde |
|---|---|---|
| IPCA do IBGE | todo dia, 9h17 | Supabase (pg_cron → função `ipca`) |
| Exclusão de contas na fila | todo dia, 0h37 | Supabase (pg_cron → função `limpar-contas`) |
| Apagar acessos com mais de 45 dias | todo dia, 0h17 | Supabase (pg_cron) |
| Backup criptografado | todo dia, 3h23 | GitHub Actions |
| Planilha "real app" | a cada hora | Google Apps Script |
| Publicação em homologação | a cada mudança aprovada | GitHub Actions |
