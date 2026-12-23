#!/bin/zsh
set -eu
cd "$(dirname "$0")"
PYTHON=${ORNATA_PYTHON:-$(command -v python3 || true)}
if [[ -x /opt/homebrew/bin/python3 ]]; then PYTHON=${ORNATA_PYTHON:-/opt/homebrew/bin/python3}; fi
if [[ -z "$PYTHON" ]]; then echo "Python 3.11+ nécessaire ; consultez Guide.html."; exit 1; fi
exec "$PYTHON" Native/install_picker.py "$@"
