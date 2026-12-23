#!/usr/bin/env bash
# Backup criptografado do banco do Real.
# Copia os dados (não a estrutura, que está nas migrações) de todas as tabelas do app e das
# contas de login (usuários, identidades e autenticadores), comprime e criptografa com "age"
# para a chave pública do administrador. Só quem tem a chave privada (guardada fora do GitHub)
# consegue abrir o arquivo.
#
# Uso: DB_URL=... AGE_RECIPIENT=age1... bash scripts/backup.sh <pasta-de-saída>
# Sai: <pasta>/real-AAAA-MM-DD.sql.gz.age e o resumo SHA-256 ao lado.
set -euo pipefail
: "${DB_URL:?defina DB_URL}"
: "${AGE_RECIPIENT:?defina AGE_RECIPIENT (chave pública age)}"
OUT=${1:?informe a pasta de saída}
mkdir -p "$OUT"
DIA=$(date -u +%F)
ARQ="$OUT/real-$DIA.sql.gz.age"
PG_DUMP=${PG_DUMP:-pg_dump}

# o arquivo sem criptografia nunca vai para o disco: tudo passa por um encadeamento
$PG_DUMP "$DB_URL" --data-only --no-owner --no-privileges --quote-all-identifiers \
  --table='public.*' --table=auth.users --table=auth.identities --table=auth.mfa_factors \
  --exclude-table=public.auth_cleanup \
  | gzip -9 | age -r "$AGE_RECIPIENT" -o "$ARQ"

[ -s "$ARQ" ] || { echo "backup vazio" >&2; exit 1; }
(cd "$OUT" && sha256sum "$(basename "$ARQ")" > "$(basename "$ARQ").sha256")
echo "$ARQ"
