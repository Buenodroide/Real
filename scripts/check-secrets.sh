#!/usr/bin/env bash
# Falha se alguma chave secreta aparecer no código: chaves do Supabase (service_role/sb_secret),
# tokens de acesso pessoais e chaves privadas. A chave pública do app (anon/publishable) é a única
# que pode existir nas telas, e mesmo ela fica fora do repositório (variável de ambiente no build).
set -euo pipefail
cd "$(dirname "$0")/.."
PAT='(eyJhbGciOi[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{20,})|(sb_secret_[A-Za-z0-9_-]{10,})|(sbp_[A-Za-z0-9]{20,})|(ghp_[A-Za-z0-9]{20,})|(-----BEGIN [A-Z ]*PRIVATE KEY-----)|(service_role_key *[=:] *["'"'"']?[A-Za-z0-9])'
if git ls-files -z 2>/dev/null | xargs -0 grep -nIE "$PAT" -- 2>/dev/null; then
  echo "Encontrei algo parecido com uma chave secreta (acima). Remova antes de enviar." >&2
  exit 1
fi
echo "Nenhuma chave secreta encontrada."
