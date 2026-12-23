# Etapas do código

Cada etapa é enviada para revisão e só entra depois de aprovada.

## Etapa 1 — Base (concluída)
- Motor financeiro aprovado como módulo, com os 120 testes da simulação.
- Banco: famílias, membros (titular, editor, leitura), convites, configuração com controle de versão, registros financeiros sem duplicação, registros de acesso (45 dias), IPCA, relatório da planilha.
- RLS em todas as tabelas e 19 testes de acesso indevido.
- CI no GitHub e verificação de chaves no código.

## Etapa 2 — Telas ligadas ao banco (esta)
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

## Etapa 3 — Rotinas no servidor
- Envio dos convites por e-mail (hoje o convite fica registrado, mas o e-mail ainda não sai)
  e exclusão das contas de login junto com a família.
- IPCA real do IBGE (SIDRA, tabela 7060), diário, no lugar dos índices simulados da Análise de gastos.
- Chave própria e revogável para a planilha "real app" e a função que ela lê.
- Fontes servidas pelo próprio app (sem depender do Google Fonts).

## Etapa 4 — Operação
- Backup diário criptografado e teste de restauração.
- Aplicação das mudanças do banco pelo GitHub, com aprovação.
- Planilha "real app", hospedagem das telas, envio de e-mails.
- Rascunho da política de privacidade e dos termos de uso, para revisão jurídica.

## Etapa 5 — Validação
- Uso pela família do administrador; depois, piloto com até cerca de 20 famílias.
