#!/bin/bash
# SPDX-License-Identifier: GPL-3.0-or-later
# Installs ChromaX from the Terminal:   /bin/bash -c "$(curl -fsSL <this file>)"
# To remove it:                         /bin/bash -c "$(curl -fsSL <this file>)" chromax uninstall
set -euo pipefail
VERSION='@VERSION@'
SHA256='@SHA256@'
URL="https://github.com/SPIERWIN/ChromaX/releases/download/v$VERSION/ChromaX-$VERSION.tar.gz"
main() {
  local action="${1:-install}" work
  if [[ "$action" != install && "$action" != uninstall ]]; then echo 'Choix possibles : install ou uninstall.' >&2; exit 2; fi
  if [[ "$(uname -sm)" != 'Darwin arm64' ]]; then echo 'ChromaX demande un Mac avec une puce Apple (M1 ou plus récente).' >&2; exit 2; fi
  work="$(mktemp -d /tmp/chromax-installer.XXXXXX)"
  trap "rm -rf '$work'" EXIT
  echo "Téléchargement de ChromaX $VERSION…"
  curl -q -fL --progress-bar --proto '=https' -o "$work/ChromaX.tar.gz" "${CHROMAX_PACKAGE_URL:-$URL}"
  echo "$SHA256  $work/ChromaX.tar.gz" | shasum -a 256 -c - >/dev/null || { echo 'Le fichier reçu n’est pas celui attendu. Rien n’a été installé.' >&2; exit 1; }
  tar -xzf "$work/ChromaX.tar.gz" -C "$work"
  "$work/ChromaX/python/bin/ChromaX" -B "$work/ChromaX/chromax_setup.py" "$action"
}
main "$@"
