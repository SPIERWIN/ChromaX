#!/bin/zsh
set -eu
cd "$(dirname "$0")"
DEST="$HOME/Library/Application Support/OrnataChroma/experiments/cache-trial"
if [[ "$PWD" != "$DEST" ]]; then echo "Installez les scripts au chemin indiqué dans Wiki/03-cache.md."; exit 1; fi
PYTHON=${ORNATA_PYTHON:-$(command -v python3)}
case "${1:-}" in
  seed|persist|cache-only) exec "$PYTHON" runtime_cache.py "$1" ;;
  recover) exec "$PYTHON" runtime_cache.py --recover-only ;;
  *) echo "Usage : zsh run-cache.command seed|persist|cache-only|recover"; exit 1 ;;
esac
