#!/bin/zsh
set -eu
DEST="$HOME/Library/Application Support/OrnataChroma"
LABEL=local.ornata.chroma
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
printf 'Fermez Chroma entièrement (menu Razer Chroma > Quitter), puis appuyez sur Entrée : '
read -r _
if /bin/launchctl print gui/$(id -u)/$LABEL >/dev/null 2>&1; then /bin/launchctl bootout gui/$(id -u)/$LABEL; fi
PYTHON=${ORNATA_PYTHON:-$(command -v python3 || true)}
if [[ -x /opt/homebrew/bin/python3 ]]; then PYTHON=${ORNATA_PYTHON:-/opt/homebrew/bin/python3}; fi
if [[ -f "$DEST/runtime-state.json" ]]; then "$PYTHON" "$DEST/runtime.py" --recover-only; fi
if [[ -e "$DEST/original" || -e "$DEST/runtime-state.json" ]]; then echo 'Restauration non confirmée. Ne déplacez rien ; consultez le guide.'; exit 1; fi
if [[ -f "$PLIST" ]]; then mv "$PLIST" "$DEST/LaunchAgent.disabled.plist"; fi
if [[ -d "$HOME/Applications/Chroma Ornata.app" ]]; then mv "$HOME/Applications/Chroma Ornata.app" "$DEST/Chroma Ornata (désactivé).app"; fi
echo 'Portage désactivé ; données et profils conservés. Vous pouvez ouvrir Razer Chroma officiel.'
