#!/bin/zsh
set -eu
cd "${0:A:h}"
for binary in "$HOME"/.nvm/versions/node/v22.*/bin/node(NOn) /opt/homebrew/bin/node /usr/local/bin/node; do
  if [[ -x "$binary" ]]; then
    file=$(/usr/bin/osascript -e 'POSIX path of (choose file with prompt "Preview an encrypted Still export" of type {"public.json"})') || exit 0
    exec "$binary" apps/local-ingestion/launch.cjs preview "$file"
  fi
done
echo "Still needs Node 22. Install it before opening this shortcut."
exit 1
