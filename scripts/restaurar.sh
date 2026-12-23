#!/usr/bin/env bash
# Restaura um backup do Real num banco com as migrações já aplicadas e sem dados
# (projeto novo do Supabase, ou "supabase db reset" no teste).
#
# Uso: DB_URL=... AGE_KEY_FILE=chave-privada.txt bash scripts/restaurar.sh real-AAAA-MM-DD.sql.gz.age
set -euo pipefail
: "${DB_URL:?defina DB_URL do banco de destino}"
: "${AGE_KEY_FILE:?defina AGE_KEY_FILE (arquivo da chave privada age)}"
ARQ=${1:?informe o arquivo do backup}
if [ -f "$ARQ.sha256" ]; then (cd "$(dirname "$ARQ")" && sha256sum -c --quiet "$(basename "$ARQ").sha256"); fi
PSQL=${PSQL:-psql}
# a estrutura já existe; só os dados entram, numa transação: ou tudo, ou nada
age -d -i "$AGE_KEY_FILE" "$ARQ" | gunzip | $PSQL "$DB_URL" -v ON_ERROR_STOP=1 -q --single-transaction -f -
echo "restaurado: $ARQ"
