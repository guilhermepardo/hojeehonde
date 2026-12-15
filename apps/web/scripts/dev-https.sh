#!/bin/sh
# next dev em HTTPS, para abrir o site por um host que não é localhost: o Google só aceita
# voltar por HTTP para localhost. O host vem de NEXT_LOCALHOST, no .env.
set -eu
cd "$(dirname "$0")/.."

host=${NEXT_LOCALHOST:-$(sed -n 's/^NEXT_LOCALHOST=//p' .env 2>/dev/null | tail -n 1 | tr -d "\"'\r")}
host=${host:-localhost}
key=certificates/$host-key.pem
cert=certificates/$host.pem

# Cria o certificado na primeira vez e quando ele vence.
if [ ! -f "$key" ] || ! openssl x509 -checkend 86400 -noout -in "$cert" >/dev/null 2>&1; then
  mkdir -p certificates
  (umask 077 && openssl req -x509 -newkey rsa:2048 -nodes -days 397 \
    -keyout "$key" -out "$cert" -subj "/CN=$host" \
    -addext "subjectAltName=DNS:$host,DNS:localhost" \
    -addext "basicConstraints=critical,CA:FALSE" \
    -addext "extendedKeyUsage=serverAuth" 2>/dev/null)
  echo "Certificado criado em apps/web/$cert"
fi

exec next dev --experimental-https --experimental-https-key "$key" --experimental-https-cert "$cert" "$@"
