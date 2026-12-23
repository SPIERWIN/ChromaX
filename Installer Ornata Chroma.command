#!/bin/zsh
set -eu
cd "$(dirname "$0")/Native"
PYTHON=${ORNATA_PYTHON:-$(command -v python3 || true)}
if [[ -x /opt/homebrew/bin/python3 ]]; then PYTHON=${ORNATA_PYTHON:-/opt/homebrew/bin/python3}; fi
if [[ -z "$PYTHON" ]]; then echo 'Python 3.11 ou plus récent est nécessaire. Consultez le guide.'; exit 1; fi
"$PYTHON" -c 'import sys; assert sys.version_info >= (3,11), "Python 3.11+ requis"'
DEST="$HOME/Library/Application Support/OrnataChroma"
if [[ -e "$DEST" || -e "$HOME/Library/LaunchAgents/local.ornata.chroma.plist" || -e "$HOME/Applications/Chroma Ornata.app" ]]; then
  echo 'Installation existante détectée. Aucune modification. Consultez le guide pour reprendre ou désinstaller.'; exit 1
fi
"$PYTHON" setup_launch.py --check
printf '\nFermez Razer Chroma/Synapse, OpenRGB, Hypercolor et tout Bridge ; laissez le clavier USB branché.\nL’installation récupère environ 50 Mo auprès de Razer, vérifie les empreintes et installe un lanceur utilisateur au démarrage.\nContinuer ? [o/N] '
read -r answer
[[ "$answer" == [oOyY] ]] || exit 0
"$PYTHON" bootstrap/install.py "$DEST"
cp runtime.py "$DEST/runtime.py"
"$PYTHON" setup_launch.py --destination "$DEST"
/bin/launchctl bootstrap gui/$(id -u) "$HOME/Library/LaunchAgents/local.ornata.chroma.plist"
echo 'Installation terminée. Ouvrez Chroma Ornata depuis Applications, puis Studio ; connectez-vous en invité uniquement.'
echo 'Journal : ~/Library/Application Support/OrnataChroma/runtime.log'
