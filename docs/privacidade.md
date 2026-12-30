# Política de Privacidade do Real — RASCUNHO PARA REVISÃO JURÍDICA

> Rascunho técnico, preparado a partir de como o app funciona de fato. **Não é aconselhamento
> jurídico** e precisa ser revisado por advogado antes de ser publicado. Trechos entre colchetes
> precisam ser preenchidos.

Última atualização: [data]

## 1. Quem somos
O Real é um aplicativo de organização das finanças da família, oferecido por [NOME COMPLETO OU
RAZÃO SOCIAL], [CPF/CNPJ], [endereço], que é o **controlador** dos dados pessoais tratados no app
(Lei nº 13.709/2018, LGPD). Contato do encarregado: [nome] — [e-mail].

O uso é **somente por convite**, em fase de teste com até cerca de 20 famílias.

## 2. Quais dados tratamos
| Dados | De quem | Para quê |
|---|---|---|
| Nome, e-mail, senha (guardada só de forma cifrada), família e papel (titular, editor, leitura) | cada membro | criar a conta, entrar, separar as famílias e controlar permissões |
| Código do autenticador (verificação em duas etapas), se ligado | cada membro | proteger a conta |
| Data e hora de cada acesso | cada membro | segurança e acompanhamento do uso; **sem endereço IP no relatório** |
| Dados financeiros que a família registra (receitas, despesas, categorias, saldos, cartões, instituições, reservas, planos) | a família | o funcionamento do app; **nunca vistos pelo administrador** |
| Índices de inflação do IBGE | público | Análise de gastos; nenhum dado pessoal é enviado ao IBGE |

Não coletamos documentos, números completos de cartão, senhas de banco nem localização.
Não usamos os dados para publicidade e **não os vendemos nem compartilhamos para marketing**.

## 3. Bases legais (art. 7º da LGPD)
- **Execução de contrato** (inciso V): conta, login, registros financeiros, convites e e-mails do serviço.
- **Legítimo interesse** (inciso IX): registros de acesso por 45 dias, para segurança e prevenção de abuso.
- **Cumprimento de obrigação legal** (inciso II), quando aplicável.
[Revisar: se o serviço passar a ser atividade empresarial, avaliar a guarda de registros de acesso por
6 meses prevista no art. 15 do Marco Civil da Internet.]

## 4. Quem nos ajuda a operar (operadores)
| Serviço | O que faz | Onde |
|---|---|---|
| Supabase | banco de dados, login e funções do servidor | servidores em São Paulo (Brasil) |
| Cloudflare | entrega das telas do app | rede global; não recebe dados financeiros |
| Brevo | envio dos e-mails de convite e de senha | União Europeia (transferência internacional) |
| GitHub (Microsoft) | guarda dos backups **criptografados** (sem a chave, ilegíveis) | Estados Unidos (transferência internacional) |
| Google | planilha de acompanhamento do uso do administrador (nomes, e-mails, papéis e acessos; nada financeiro) | Estados Unidos e outros (transferência internacional) |

Transferências internacionais: [revisar base do art. 33 — cláusulas contratuais padrão dos fornecedores].

**Ditado por voz:** quando você usa o microfone para ditar um valor, o reconhecimento de voz é feito
pelo navegador. No Google Chrome, o áudio é enviado ao Google para virar texto. O Real recebe apenas o
texto do valor. Se preferir, digite os valores.

## 5. Por quanto tempo guardamos
- Dados da conta e da família: enquanto a família usar o Real.
- Exclusão da família (pelo administrador, a pedido do titular): os dados financeiros e os membros são
  apagados na hora; as contas de login, em até 24 horas.
- Membro removido ou convite cancelado: a conta de login é apagada em até 24 horas.
- Registros de acesso: 45 dias.
- Backups criptografados: diários por 35 dias e um por mês por 12 meses; depois, apagados.
  Dados excluídos podem permanecer nos backups até esses prazos, sem uso.

## 6. Segurança
Login individual com senha forte e verificação em duas etapas opcional (obrigatória para o
administrador); isolamento dos dados de cada família no próprio banco; papéis com permissões
diferentes; chaves administrativas guardadas apenas nos cofres dos serviços; backups diários
criptografados; testes automáticos de acesso indevido entre contas a cada mudança do app.

**Link do MOM (só administrador).** O administrador pode enviar gastos do cartão adicional a um
link sem login. Quem abre o link vê apenas os gastos enviados (data, descrição, valor) e, das
categorias escolhidas para o formulário, o nome e o saldo da reserva no momento do envio. O link
usa um código aleatório longo, só funciona enquanto estiver aberto e fecha ao extrair as respostas.

## 7. Seus direitos (art. 18 da LGPD)
Você pode pedir confirmação e acesso aos dados, correção, anonimização ou exclusão, portabilidade,
informação sobre compartilhamento e revisão de decisões. **A exportação completa dos dados da família
(JSON e planilha CSV) está disponível no próprio app**, em Config. › Sua conta, para qualquer membro.
Para os demais pedidos: [e-mail do encarregado]. Você também pode reclamar à ANPD.

## 8. Crianças e adolescentes
O Real é destinado a maiores de 18 anos. [Revisar se haverá membros menores na família e, nesse caso,
o consentimento específico de um dos pais ou responsável (art. 14).]

## 9. Mudanças nesta política
Avisaremos no app e por e-mail antes de mudanças relevantes.
