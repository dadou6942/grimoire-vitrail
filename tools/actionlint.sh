#!/usr/bin/env bash
# Valide les workflows GitHub (.github/workflows/*.yml) avec actionlint, version épinglée et somme vérifiée.
# Un workflow au YAML invalide ne se lance pas du tout : la CI ne peut pas le signaler elle-même,
# d'où ce script, lancé aussi par le crochet .githooks/pre-push avant chaque envoi (second audit 9.2).
set -euo pipefail
VERSION=1.7.7
SHA256=023070a287cd8cccd71515fedc843f1985bf96c436b7effaecce67290e7e0757
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BIN="$ROOT/.tools/actionlint-$VERSION"
if [ ! -x "$BIN" ]; then
  mkdir -p "$ROOT/.tools"
  TMP="$(mktemp -d)"
  trap 'rm -rf "$TMP"' EXIT
  curl -sSfL -o "$TMP/al.tgz" "https://github.com/rhysd/actionlint/releases/download/v$VERSION/actionlint_${VERSION}_linux_amd64.tar.gz"
  echo "$SHA256  $TMP/al.tgz" | sha256sum -c --quiet -
  tar xzf "$TMP/al.tgz" -C "$TMP" actionlint
  mv "$TMP/actionlint" "$BIN"
fi
cd "$ROOT"
"$BIN" -no-color -shellcheck= -pyflakes=
echo "Workflows valides (actionlint $VERSION)."
