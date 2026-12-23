#!/usr/bin/env bash
# Sobe um PostgreSQL temporário, aplica tests/db/auth-stub.sql + as migrações e roda os testes do banco.
# Uso: bash scripts/test-db-local.sh   (precisa de PostgreSQL 15+ instalado; no CI usamos o Supabase local)
set -euo pipefail
cd "$(dirname "$0")/.."
PGBIN=${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}
DIR=$(mktemp -d)
PORT=${PORT:-55432}
OWNER=$(whoami)
if [ "$OWNER" = root ]; then RUNAS="su postgres -s /bin/bash -c"; chown postgres "$DIR"; else RUNAS="bash -c"; fi
$RUNAS "$PGBIN/initdb -D $DIR/data -U postgres -A trust >/dev/null"
$RUNAS "$PGBIN/pg_ctl -D $DIR/data -o '-p $PORT -k $DIR' -l $DIR/log start >/dev/null"
trap '$RUNAS "$PGBIN/pg_ctl -D $DIR/data stop -m fast >/dev/null"; rm -rf "$DIR"' EXIT
sleep 1
PSQL="psql -v ON_ERROR_STOP=1 -q -h $DIR -p $PORT -U postgres"
$PSQL -c "create database real_teste"
$PSQL -d real_teste -f tests/db/auth-stub.sql
for f in supabase/migrations/*.sql; do $PSQL -d real_teste -f "$f"; done
DATABASE_URL="postgresql://postgres@localhost:$PORT/real_teste?host=$DIR" node --test tests/db/rls.test.mjs | tee $DIR/node.out | grep -E "^(not ok|# (pass|fail))"
PSQL="psql -h $DIR -p $PORT -U postgres" DB_URL="postgresql://postgres@localhost:$PORT/real_teste?host=$DIR" bash scripts/test-backup.sh
