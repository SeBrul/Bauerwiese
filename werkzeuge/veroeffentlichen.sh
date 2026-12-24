#!/bin/bash
# Bringt den Ordner app/ in das GitHub-Repository der Webseite. Gemeinsame Fotos (gemeinsam/) bleiben unangetastet.
#   werkzeuge/veroeffentlichen.sh https://github.com/NAME/bauerwiese.git          nur zeigen, was sich ändern würde
#   werkzeuge/veroeffentlichen.sh https://github.com/NAME/bauerwiese.git --los    wirklich hochladen (öffentlich!)
set -euo pipefail
ZIEL="${1:?Adresse des Repositorys fehlt}"; LOS="${2:-}"; HIER="$(cd "$(dirname "$0")/.." && pwd)"; KOPIE="$(mktemp -d)"; trap 'rm -rf "$KOPIE"' EXIT
WER="$(printf %s "$ZIEL" | sed -E 's#^.*[:/]([^/]+)/[^/]+$#\1#')"
git clone --quiet "$ZIEL" "$KOPIE/repo" 2>&1 | grep -v "empty repository" || true
cd "$KOPIE/repo"; git symbolic-ref HEAD >/dev/null; git rev-parse --verify HEAD >/dev/null 2>&1 || git symbolic-ref HEAD refs/heads/main
rsync -a --delete --exclude=.git --exclude=/gemeinsam --exclude=.DS_Store --exclude='/_*' "$HIER/app/" ./
touch .nojekyll; printf '# Bauerwiese\n\nWebseite zur Obstwiese. Der Ordner `gemeinsam/` enthält Fotos und Änderungen, die die Seite selbst speichert.\nKarte: Geobasisdaten © Hessische Verwaltung für Bodenmanagement und Geoinformation. Fruchtbilder: Urheber und Lizenz stehen auf der Seite unter den Bildern, soweit angegeben.\n' > README.md
# Versionsnummer aus dem Inhalt, damit Handys neue Fassungen sicher bemerken
V="$(find . -type f -not -path './.git/*' -not -path './gemeinsam/*' -print0 | LC_ALL=C sort -z | xargs -0 shasum | shasum | cut -c1-10)"
sed -E "s/VERSION = \"[^\"]+\"/VERSION = \"bauerwiese-$V\"/" sw.js > sw.neu && mv sw.neu sw.js && grep -q "bauerwiese-$V" sw.js
git add -A; if git diff --cached --quiet; then echo "Nichts zu tun, alles aktuell."; exit 0; fi
git diff --cached --stat | tail -15
if [ "$LOS" != "--los" ]; then echo; echo "Nur Vorschau. Mit --los am Ende wird es öffentlich hochgeladen."; exit 0; fi
git -c user.name="$WER" -c user.email="$WER@users.noreply.github.com" commit --quiet -m "${NACHRICHT:-Webseite aktualisiert}"
git push --quiet origin HEAD && echo "Hochgeladen."
