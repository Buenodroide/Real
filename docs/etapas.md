# Etapas do código

Cada etapa é enviada para revisão e só entra depois de aprovada.

## Etapa 1 — Base (esta)
- Motor financeiro aprovado como módulo, com os 120 testes da simulação.
- Banco: famílias, membros (titular, editor, leitura), convites, configuração com controle de versão, registros financeiros sem duplicação, registros de acesso (45 dias), IPCA, relatório da planilha.
- RLS em todas as tabelas e 19 testes de acesso indevido.
- CI no GitHub e verificação de chaves no código.

## Etapa 2 — Telas ligadas ao banco
- Mesmo layout aprovado, agora com login, convite, recuperação de senha e Google Authenticator.
- Carga do histórico completo da família e atualização com o que outro membro lançar.
- Gravação dos registros com identificadores únicos; aviso quando outro membro salvou antes.
- Aviso de família suspensa; remoção das partes que só existiam na simulação.

## Etapa 3 — Rotinas no servidor
- Envio dos convites por e-mail e exclusão das contas de login.
- IPCA diário do IBGE (SIDRA, tabela 7060).
- Eventos automáticos diários (virada, programados, parcelas, faturas), sem duplicar.
- Função do relatório da planilha "real app", com chave própria e revogável.

## Etapa 4 — Operação
- Backup diário criptografado e teste de restauração.
- Aplicação das mudanças do banco pelo GitHub, com aprovação.
- Planilha "real app", hospedagem das telas, envio de e-mails.
- Rascunho da política de privacidade e dos termos de uso, para revisão jurídica.

## Etapa 5 — Validação
- Uso pela família do administrador; depois, piloto com até cerca de 20 famílias.
