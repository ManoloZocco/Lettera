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

rsync -a --delete dist-prova/ "$site/docs/prova/"
echo "Versione di prova copiata in $site/docs/prova ($(du -sh "$site/docs/prova" | cut -f1))."
