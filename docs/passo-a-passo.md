# Passo a passo: colocar o Real no ar

Siga na ordem. Cada parte diz **o que anotar** e **onde colar**. Regra de ouro: senhas e chaves
**nunca** vão para o chat nem para arquivos do repositório; vão só para o seu gerenciador de senhas
e para os cofres do GitHub. Sempre que este guia disser **"anote"**, guarde no seu gerenciador de senhas
(por exemplo, Bitwarden, 1Password ou o do Google), não num arquivo solto.

Tempo estimado: 1h30 sem a Brevo.

---

## Parte 1 — Supabase: dois projetos em São Paulo

O Supabase guarda o banco de dados, o login e as funções do servidor.

### 1.1 Criar a conta
1. Abra https://supabase.com e clique em **Start your project**.
2. Entre com **Continue with GitHub** (usa a conta Buenodroide; é o mais simples).
3. Se pedir para criar uma **organização**: nome `Real`, tipo **Personal**, plano **Free**.

### 1.2 Criar o projeto de homologação
1. Clique em **New project**.
2. Preencha:
   - **Project name:** `real-homologacao`
   - **Database Password:** clique em **Generate a password**, depois em copiar.
     **Anote** como "Supabase homologação — senha do banco".
   - **Region:** **South America (São Paulo)**. Confira bem: a região não pode ser mudada depois.
3. Clique em **Create new project** e espere uns 2 minutos até o painel abrir.

### 1.3 Anotar os dados do projeto de homologação
1. **Project ref:** é o código de letras no endereço do navegador, depois de `/project/`.
   Exemplo: em `supabase.com/dashboard/project/abcdefghijklmnop`, o ref é `abcdefghijklmnop`.
   Anote como "homologação — project ref" (não é secreto).
2. **Chave anon:** menu da esquerda, **Project Settings** (engrenagem) › **API Keys** › aba
   **Legacy API Keys**. Copie a chave **anon public** (texto longo que começa com `eyJ`).
   Anote como "homologação — anon key" (não é secreta: ela vai dentro do app).
   - **Não use** a chave `service_role` nem as chaves `sb_secret_...`: essas são administrativas.
     Se colar a errada, a publicação para e avisa.
   - Não use as chaves novas `sb_publishable_...`: as rotinas diárias precisam da chave antiga.

### 1.4 Criar e anotar o projeto de produção
Repita 1.2 e 1.3 com o nome **`real-producao`**, também em **São Paulo**. Anote com o prefixo
"produção" (senha do banco, project ref, anon key).

### 1.5 Endereço do banco de produção para o backup
1. No projeto **real-producao**, clique no botão **Connect** (no alto da tela).
2. Escolha **Session pooler** (não "Direct connection").
3. Copie o endereço, que tem esta forma:
   `postgresql://postgres.SEU_REF:[YOUR-PASSWORD]@aws-0-sa-east-1.pooler.supabase.com:5432/postgres`
4. Troque `[YOUR-PASSWORD]` (inclusive os colchetes) pela senha do banco de produção.
5. **Anote** como "produção — endereço do banco para backup". Este é secreto: contém a senha.

### 1.6 Token de acesso para o GitHub publicar
1. Clique no seu avatar (canto superior direito) › **Account preferences** › **Access Tokens**.
2. **Generate new token**, nome `github-real`, validade a mais longa oferecida.
3. Copie (ele só aparece uma vez) e **anote** como "Supabase — token do GitHub".
   Este é secreto e vale para os dois projetos.

---

## Parte 2 — Cloudflare Pages: onde as telas ficam

### 2.1 Criar a conta
1. Abra https://dash.cloudflare.com/sign-up, crie a conta com seu e-mail e confirme o e-mail recebido.
2. Plano **Free**. Se aparecer a pergunta sobre adicionar um domínio, pule ("Skip" ou "Explore on your own").

### 2.2 Anotar o Account ID
1. Na página inicial do painel, clique em **Workers & Pages** no menu da esquerda.
2. Na coluna da direita aparece **Account ID**: copie e anote como "Cloudflare — account ID"
   (não é secreto).

### 2.3 Criar o token para o GitHub publicar
1. Clique no ícone de pessoa (canto superior direito) › **My Profile** › **API Tokens**.
2. **Create Token** › no fim da lista, **Create Custom Token** › **Get started**.
3. Preencha:
   - **Token name:** `github-real`
   - **Permissions:** `Account` › `Cloudflare Pages` › `Edit`
   - **Account Resources:** `Include` › a sua conta
4. **Continue to summary** › **Create Token**. Copie (aparece uma vez) e **anote** como
   "Cloudflare — token do GitHub" (secreto).

### 2.4 Escolher os nomes dos endereços
Os endereços `*.pages.dev` são únicos no mundo; `real` provavelmente já existe. Escolha nomes
próprios, só com letras minúsculas, números e hífen, por exemplo:
- homologação: `real-familia-homolog`
- produção: `real-familia`

O endereço do app fica `https://NOME.pages.dev/`. Anote os dois nomes e os dois endereços.
(Não precisa criar nada na Cloudflare agora: a primeira publicação cria o projeto.)

---

## Parte 3 — GitHub: três ambientes e os segredos

### 3.1 Abrir a página de ambientes
1. Abra https://github.com/Buenodroide/Real › **Settings** (aba no alto) › **Environments** (menu da esquerda).

### 3.2 Ambiente `homologacao`
1. **New environment** › nome exatamente `homologacao` (sem acento) › **Configure environment**.
2. Não marque nenhuma regra de proteção.
3. Em **Environment secrets**, clique em **Add environment secret** para cada linha:

   | Name | Value |
   |---|---|
   | `SUPABASE_ACCESS_TOKEN` | Supabase — token do GitHub (1.6) |
   | `SUPABASE_DB_PASSWORD` | homologação — senha do banco (1.2) |
   | `CLOUDFLARE_API_TOKEN` | Cloudflare — token do GitHub (2.3) |

4. Em **Environment variables**, clique em **Add environment variable** para cada linha:

   | Name | Value |
   |---|---|
   | `SUPABASE_PROJECT_REF` | homologação — project ref (1.3) |
   | `SUPABASE_ANON_KEY` | homologação — anon key (1.3) |
   | `APP_URL` | `https://real-familia-homolog.pages.dev/` (o seu nome de 2.4, com a barra no fim) |
   | `CLOUDFLARE_ACCOUNT_ID` | Cloudflare — account ID (2.2) |
   | `CLOUDFLARE_PROJECT` | `real-familia-homolog` (o seu nome de 2.4) |

### 3.3 Ambiente `producao` (com a sua aprovação)
1. Volte a **Environments** › **New environment** › `producao` › **Configure environment**.
2. Marque **Required reviewers**, digite `Buenodroide` e selecione. Deixe **desmarcado**
   "Prevent self-review" (senão você não consegue aprovar a sua própria publicação). **Save protection rules**.
3. Em **Deployment branches and tags**, escolha **Selected branches and tags** › **Add deployment
   branch or tag rule** › `main`.
4. Cadastre os mesmos 3 segredos e 5 variáveis de 3.2, agora com os dados de **produção**
   (senha do banco, ref e anon key de produção; `APP_URL` e `CLOUDFLARE_PROJECT` com o nome de produção).

### 3.4 Ambiente `backup`
Crie o ambiente `backup` **sem** revisor (o backup roda sozinho de madrugada). Os segredos dele
vêm na Parte 4.

### 3.5 Primeira publicação (homologação)
1. Aba **Actions** › **Publicar** (à esquerda) › **Run workflow** › ambiente `homologacao` › **Run workflow**.
2. Espere uns 5 minutos. Verde = publicado. Se ficar vermelho, me avise: eu leio o registro e corrijo.
3. Abra o endereço de homologação: deve aparecer a tela **Entrar** do Real.
4. Na Cloudflare (**Workers & Pages**), confira se o endereço do projeto é exatamente o seu `APP_URL`.
   Se a Cloudflare tiver acrescentado algo ao nome, corrija `APP_URL` e rode a publicação de novo.

Para criar o primeiro administrador (você), siga a seção 6 de `docs/operacao.md` no projeto de
homologação. Sem a Brevo, o Supabase envia e-mails só para os membros da equipe do projeto — você é
membro, então o seu convite chega.

Produção: quando a homologação estiver aprovada por você, rode **Publicar** com `producao`.
O GitHub mostra **Review deployments**: clique, marque `producao` e **Approve and deploy**.

---

## Parte 4 — Backups: repositório privado e chave de criptografia

### 4.1 Repositório privado
1. https://github.com/new › **Repository name:** `real-backups` › marque **Private** ›
   marque **Add a README file** › **Create repository**.

### 4.2 Token só para esse repositório
1. GitHub › seu avatar › **Settings** › no fim do menu, **Developer settings** ›
   **Personal access tokens** › **Fine-grained tokens** › **Generate new token**.
2. Preencha:
   - **Token name:** `backup-real`
   - **Expiration:** 1 ano (anote a data para renovar)
   - **Repository access:** **Only select repositories** › `real-backups`
   - **Permissions** › **Repository permissions** › **Contents:** `Read and write`
3. **Generate token**, copie e **anote** como "GitHub — token do backup" (secreto).

### 4.3 Chave de criptografia (no SEU computador)
A chave privada não pode passar pela nuvem nem por mim. Ela é a única forma de abrir os backups.

**Windows:**
1. Abra o **Terminal** (ou PowerShell) e rode: `winget install --id FiloSottile.age`
2. Feche e abra o Terminal de novo. Vá para a pasta Documentos: `cd $HOME\Documents`
3. Rode: `age-keygen -o real-backup-chave.txt`

**Mac:**
1. Com o Homebrew instalado (https://brew.sh), abra o Terminal e rode: `brew install age`
2. `cd ~/Documents` e depois `age-keygen -o real-backup-chave.txt`

O comando mostra uma linha `Public key: age1...`. **Essa é a chave pública** (não é secreta).
Nas versões novas do age ela começa com `age1pq1` e é bem longa (criptografia pós-quântica): é normal,
copie a linha inteira.

O arquivo `real-backup-chave.txt` tem a **chave privada** (linha `AGE-SECRET-KEY-...`):
- copie o conteúdo para o seu gerenciador de senhas;
- copie o arquivo para um pen drive guardado em casa;
- depois apague o arquivo da pasta Documentos.
Sem essa chave, nenhum backup pode ser aberto. Ninguém consegue recuperá-la.

### 4.4 Cadastrar no ambiente `backup`
GitHub › Real › Settings › Environments › `backup`:

| Tipo | Name | Value |
|---|---|---|
| segredo | `SUPABASE_DB_URL` | produção — endereço do banco para backup (1.5) |
| segredo | `BACKUP_TOKEN` | GitHub — token do backup (4.2) |
| variável | `BACKUP_REPO` | `Buenodroide/real-backups` |
| variável | `AGE_RECIPIENT` | a chave pública `age1...` (4.3) |

### 4.5 Testar o backup
Depois da primeira publicação em **produção**: Actions › **Backup diário** › **Run workflow**.
Em alguns minutos aparece um arquivo `backups/real-AAAA-MM-DD.sql.gz.age` no `real-backups`.

---

## Parte 5 — Brevo (quando puder)

Sem a Brevo, os convites para outras famílias não saem.

### 5.1 Conta e remetente
1. https://www.brevo.com › **Sign up free**. Responda o cadastro (uso: e-mails transacionais).
2. Remetente:
   - **Melhor:** um domínio próprio (por exemplo, `seunome.com.br`). Brevo › **Senders, Domains &
     Dedicated IPs** › **Domains** › **Add a domain**, e copie os registros DNS (SPF, DKIM, DMARC)
     que a Brevo mostra para onde o domínio foi comprado. Assim os e-mails não caem no spam.
   - **Para começar:** Brevo › **Senders** › **Add a sender** com um e-mail seu, e confirme o código
     recebido. Funciona, mas e-mails de Gmail enviados por terceiros caem mais no spam.
3. Anote o e-mail remetente (por exemplo, `nao-responda@seunome.com.br`).

### 5.2 Chave SMTP
1. Brevo › seu nome (canto superior direito) › **SMTP & API** › aba **SMTP**.
2. Anote o **Login** (algo como `xxxx@smtp-brevo.com`; não é o seu e-mail).
3. **Generate a new SMTP key**, nome `real`, copie e **anote** (secreto; aparece uma vez).

### 5.3 Cadastrar no GitHub (nos ambientes `homologacao` e `producao`)

| Tipo | Name | Value |
|---|---|---|
| segredo | `SMTP_USER` | login SMTP (5.2) |
| segredo | `SMTP_PASS` | chave SMTP (5.2) |
| variável | `EMAIL_REMETENTE` | e-mail remetente (5.1) |

Depois rode **Publicar** de novo em cada ambiente: o envio pela Brevo passa a valer.

---

## Quando terminar
Me avise **"contas criadas"** (sem colar nenhum valor). Eu confiro os registros das publicações no
GitHub e sigo com a Etapa 5: o primeiro administrador, o uso pela sua família e depois o piloto.
