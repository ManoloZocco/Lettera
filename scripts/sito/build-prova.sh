#!/usr/bin/env bash
# Builds the demo version of Lettera for the website and copies it into the
# site's repository, next to this one: ../lettera-releases/docs/prova/.
# SITE=<path to lettera-releases> to use another checkout.
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
site="${SITE:-$root/../lettera-releases}"
[ -d "$site/docs" ] || { echo "Non trovo la pagina del sito in $site/docs" >&2; exit 1; }

cd "$root"
npx vite build --mode demo --logLevel warn
if find dist-prova -name '*.map' | grep -q .; then
  echo "La versione di prova contiene mappe dei sorgenti: non la pubblico." >&2
  exit 1
fi

# One recording per ambient sound (src/demo/ambient-ids.json), from the
# release the app downloads them from, checked against the catalog.
cache="$root/scripts/sito/.cache/ambient"
mkdir -p "$cache" dist-prova/ambient
{
  read -r release
  while read -r id sha; do
    file="$cache/$id.ogg"
    if [ ! -f "$file" ] || [ "$(shasum -a 256 "$file" | cut -d' ' -f1)" != "$sha" ]; then
      curl -fsSL -o "$file" "https://github.com/ManoloZocco/lettera-releases/releases/download/$release/$id.ogg"
      [ "$(shasum -a 256 "$file" | cut -d' ' -f1)" = "$sha" ] || { echo "$id.ogg non corrisponde al catalogo" >&2; exit 1; }
    fi
    cp -p "$file" dist-prova/ambient/
  done
} < <(python3 -c '
import json
catalog = json.load(open("src-tauri/ambient-catalog.json"))
sha = {s["id"]: s["sha256"] for s in catalog["sounds"]}
print(catalog["release"])
for i in json.load(open("src/demo/ambient-ids.json")): print(i, sha[i])
')

rsync -a --delete dist-prova/ "$site/docs/prova/"
echo "Versione di prova copiata in $site/docs/prova ($(du -sh "$site/docs/prova" | cut -f1))."
