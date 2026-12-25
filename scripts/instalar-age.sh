#!/usr/bin/env bash
# Instala o age 1.3.2 (aceita as chaves pós-quânticas "age1pq1..." que o age-keygen novo gera).
# O pacote do Ubuntu (1.1.x) não aceita essas chaves.
set -euo pipefail
V=v1.3.2
T=$(mktemp -d)
curl -sSLf --retry 4 -o "$T/age.tgz" "https://github.com/FiloSottile/age/releases/download/$V/age-$V-linux-amd64.tar.gz"
tar xzf "$T/age.tgz" -C "$T"
sudo install -m 0755 "$T/age/age" "$T/age/age-keygen" /usr/local/bin/
age --version
