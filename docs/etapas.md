# Etapas do código

Cada etapa é enviada para revisão e só entra depois de aprovada.

## Etapa 1 — Base (concluída)
- Motor financeiro aprovado como módulo, com os 120 testes da simulação.
- Banco: famílias, membros (titular, editor, leitura), convites, configuração com controle de versão, registros financeiros sem duplicação, registros de acesso (45 dias), IPCA, relatório da planilha.
- RLS em todas as tabelas e 19 testes de acesso indevido.
- CI no GitHub e verificação de chaves no código.

## Etapa 2 — Telas ligadas ao banco (concluída)
- Telas aprovadas rodando como app (mesmo modelo do protótipo, desenhado com Preact).
- Entrar, recuperar senha por e-mail, criar senha pelo link do convite, Google Authenticator
  (ligar, desligar, código ao entrar). Administração exige o código também no banco.
- Boas-vindas do convite: o titular cria a família; o membro entra na família com o papel do convite.
- Carga do histórico completo; gravação automática só da diferença; lançamentos simultâneos
  de vários membros sem perda; aviso e recarga quando outro membro mudou a configuração antes;
  reenvio quando a conexão volta; mudanças de outros membros aparecem sozinhas.
- Papel Leitura não altera nada; família suspensa mostra o aviso (também com o app aberto).
- Administração e membros ligados às funções do banco (convidar, suspender, excluir, papéis).
- Família nova começa sem os exemplos da simulação; "Pular tudo" aplica a configuração genérica.
- Somem os controles que só existiam no protótipo; ditado com o microfone de verdade.
- Testes: regras (120), estado e sincronização (19), acesso indevido (24) e percurso completo
  no navegador contra o Supabase local.

## Etapa 3 — Rotinas no servidor (concluída)
- Funções do servidor no Supabase (a chave administrativa fica só no cofre do Supabase):
  - **convite**: envia o e-mail de nova família ou de novo membro, só para quem enxerga o
    convite pelas regras do banco (admin com código; titular da família);
  - **limpar-contas**: exclui as contas de login de família excluída, membro removido ou
    convite cancelado (o banco nunca põe na fila um membro ou administrador);
  - **ipca**: lê o IPCA no IBGE (SIDRA, tabela 7060) e grava no banco, no máximo a cada 6 horas.
- E-mails em português: convite, nova senha e aviso de senha alterada.
- Análise de gastos com o IPCA real; sem índices gravados, nada é simulado.
- Chave própria e revogável da planilha "real app" (mostrada uma vez; o banco guarda só o hash)
  e a função que a planilha lê (só nomes, e-mails, papéis e acessos).
- Fontes servidas pelo próprio app e política de conteúdo: o app só fala com o próprio Supabase.
- Testes: banco 28, app 25 (inclui leitura do IBGE com respostas imitadas), percurso completo
  com os e-mails de verdade na caixa de teste, e leitura ao vivo do IBGE no CI.

## Etapa 4 — Operação (esta)
- Exportação dos dados da família por qualquer membro (JSON completo e registros em CSV).
- Agendamentos diários no Supabase: IPCA, exclusão das contas na fila e limpeza dos acessos.
- Backup diário criptografado (age) num repositório privado; 35 dias e um por mês por 12 meses;
  restauração testada no CI a cada mudança.
- Publicação pelo GitHub: homologação a cada mudança aprovada; produção só com aprovação.
  Banco, funções do servidor, login (só convite, senha forte, autenticador, e-mails em português,
  Brevo quando configurada), cofre dos agendamentos e telas na Cloudflare Pages com cabeçalhos de segurança.
- Planilha "real app": script do Google Apps Script (`apps-script/real-app.gs`).
- Rascunhos da política de privacidade e dos termos de uso, para revisão jurídica.
- Guia das contas, segredos e rotinas: `docs/operacao.md`.

## Etapa 5 — Validação
- Uso pela família do administrador; depois, piloto com até cerca de 20 famílias.
