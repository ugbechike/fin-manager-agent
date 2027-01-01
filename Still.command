#!/bin/zsh
set -eu
cd "${0:A:h}"
for binary in "$HOME"/.nvm/versions/node/v22.*/bin/node(NOn) /opt/homebrew/bin/node /usr/local/bin/node; do
  if [[ -x "$binary" ]]; then
    folder=$(/usr/bin/osascript -e 'POSIX path of (choose folder with prompt "Choose the folder with your statement PDFs")') || exit 0
    exec "$binary" apps/local-ingestion/launch.cjs folder "$folder"
  fi
done
echo "Still needs Node 22. Install it before opening this shortcut."
exit 1
