# Real

Controle financeiro familiar. Cada família usa o app com logins individuais, e os dados de uma família ficam isolados das outras no banco (Supabase, região de São Paulo, com RLS).

As regras financeiras e as telas foram aprovadas num protótipo antes do código. O documento de regras aprovado é a referência para tudo o que está aqui.

## Estrutura

| Pasta | O que tem |
|---|---|
| `prototipo/` | Motor e telas aprovados no protótipo (fonte do motor usado pelo app) |
| `src/core/` | Motor gerado a partir do protótipo (`npm run build:core`) — não editar à mão |
| `supabase/migrations/` | Banco: tabelas, RLS, papéis, convites, registros de acesso, relatório da planilha |
| `supabase/config.toml` | Supabase local: cadastro só por convite, senha forte, confirmação de e-mail, Google Authenticator |
| `tests/engine/` | 120 testes das regras financeiras (os mesmos da simulação) |
| `tests/db/` | Testes de acesso indevido entre contas e famílias |
| `docs/etapas.md` | Plano de etapas do código |

## Testes

```bash
npm ci
npm run test:engine          # regras financeiras
bash scripts/test-db-local.sh  # acesso indevido, num PostgreSQL local
```

No GitHub, os testes rodam a cada envio: regras financeiras, acesso indevido contra o Supabase local e verificação de que nenhuma chave secreta está no código.

## Segurança

- Nenhuma chave secreta fica no repositório. A chave administrativa do Supabase existe só nos cofres de segredos (Supabase e GitHub).
- Toda tabela tem RLS. Famílias, membros e convites só mudam por funções que conferem as regras.
- O administrador da plataforma vê quem usa o app e quando, nunca os dados financeiros das famílias.
