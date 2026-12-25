#!/usr/bin/env bash
# Teste de restauração: faz o backup com uma chave de teste, apaga os dados, restaura
# e confere que cada tabela voltou idêntica. Uso: DB_URL=... bash scripts/test-backup.sh
set -euo pipefail
cd "$(dirname "$0")/.."
: "${DB_URL:?defina DB_URL}"
PSQL=${PSQL:-psql}
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
# usa a chave pós-quântica (a que o age-keygen novo gera no Windows) quando o age instalado aceita
if age-keygen -pq -o "$T/chave.txt" 2>/dev/null; then echo "chave de teste: pós-quântica"; else age-keygen -o "$T/chave.txt" 2>/dev/null; fi
PUB=$(age-keygen -y "$T/chave.txt")

TABELAS=$($PSQL "$DB_URL" -At -c "select string_agg(format('%I.%I', schemaname, tablename), ' ' order by schemaname, tablename)
  from pg_tables where (schemaname = 'public' and tablename <> 'auth_cleanup')
  or (schemaname = 'auth' and tablename in ('users', 'identities', 'mfa_factors'))")
digital() {
  for t in $TABELAS; do
    echo "$t $($PSQL "$DB_URL" -At -c "select count(*) || ' ' || coalesce(md5(string_agg(x::text, '|' order by x::text)), '-') from $t x")"
  done
}
digital > "$T/antes.txt"
[ "$(awk '{s+=$2} END {print s}' "$T/antes.txt")" -gt 0 ] || { echo "banco sem dados para testar" >&2; exit 1; }

DB_URL="$DB_URL" AGE_RECIPIENT="$PUB" bash scripts/backup.sh "$T/saida" >/dev/null
ARQ=$(ls "$T"/saida/*.age)
if gunzip -c < "$ARQ" >/dev/null 2>&1 || grep -aq 'COPY\|INSERT\|@exemplo' "$ARQ"; then echo "backup não está criptografado!" >&2; exit 1; fi

# apaga os dados (as contas por último, como num projeto novo)
$PSQL "$DB_URL" -q -v ON_ERROR_STOP=1 <<'SQL'
delete from public.families; delete from public.platform_admins; delete from public.platform_invites;
delete from public.access_log; delete from public.ipca; delete from public.ipca_fetch; delete from public.report_keys;
delete from auth.users;
SQL
DB_URL="$DB_URL" AGE_KEY_FILE="$T/chave.txt" bash scripts/restaurar.sh "$ARQ" >/dev/null
digital > "$T/depois.txt"
if ! diff -u "$T/antes.txt" "$T/depois.txt"; then echo "restauração diferente do original" >&2; exit 1; fi
echo "backup e restauração conferidos: $(wc -l < "$T/antes.txt") tabelas idênticas ($(awk '{s+=$2} END {print s}' "$T/antes.txt") linhas)"
