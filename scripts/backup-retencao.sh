#!/usr/bin/env bash
# Guarda no repositório de backups os últimos 35 dias e o primeiro backup de cada mês por 12 meses.
set -euo pipefail
DIR=${1:?pasta}
LIMITE=$(date -u -d '35 days ago' +%F)
ANO=$(date -u -d '365 days ago' +%F)
for f in "$DIR"/real-????-??-??.sql.gz.age; do
  [ -e "$f" ] || continue
  d=$(basename "$f" | sed -E 's/real-([0-9-]{10}).*/\1/')
  if [[ "$d" < "$ANO" ]] || [[ "$d" < "$LIMITE" && "${d:8:2}" != "01" ]]; then rm -f "$f" "$f.sha256"; echo "removido $d"; fi
done
