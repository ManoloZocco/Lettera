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

# One recording per ambient sound (the ids of DEMO_AMBIENT_IDS in src/demo/setup.ts),
# from the release the app downloads them from, checked against the catalog.
cache="$root/scripts/sito/.cache/ambient"
mkdir -p "$cache" dist-prova/ambient
release=$(python3 -c "import json;print(json.load(open('src-tauri/ambient-catalog.json'))['release'])")
ids=$(python3 -c "
import re
src=open('src/demo/setup.ts').read()
print(' '.join(re.findall(r'\"([a-z-]+)\"', re.search(r'DEMO_AMBIENT_IDS = \[(.*?)\]', src, re.S).group(1))))")
for id in $ids; do
  sha=$(python3 -c "import json,sys;print(next(s['sha256'] for s in json.load(open('src-tauri/ambient-catalog.json'))['sounds'] if s['id']==sys.argv[1]))" "$id")
  file="$cache/$id.ogg"
  if [ ! -f "$file" ] || [ "$(shasum -a 256 "$file" | cut -d' ' -f1)" != "$sha" ]; then
    curl -fsSL -o "$file" "https://github.com/ManoloZocco/lettera-releases/releases/download/$release/$id.ogg"
  fi
  [ "$(shasum -a 256 "$file" | cut -d' ' -f1)" = "$sha" ] || { echo "$id.ogg non corrisponde al catalogo" >&2; exit 1; }
  cp "$file" dist-prova/ambient/
done

rsync -a --delete dist-prova/ "$site/docs/prova/"
echo "Versione di prova copiata in $site/docs/prova ($(du -sh "$site/docs/prova" | cut -f1))."
