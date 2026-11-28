#!/usr/bin/env bash
# Records the real thesaurus answers for the words of the demo's story, into
# src/demo/seed/thesaurus.json. Run it again after changing the chapters or
# the thesaurus data (src-tauri/resources/thesaurus).
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

# Every word of four letters or more in the chapters, plus the ones the scenes use.
cat "$root"/src/demo/seed/racconto/Capitoli/*.md |
  tr '[:upper:]' '[:lower:]' | tr -cs "a-zàèéìòù" '\n' | awk 'length >= 4' |
  cat - <(printf '%s\n' cantavamo scrivere sognavamo pioggia ritardo silenzio parole) |
  sort -u > "$tmp/parole.txt"

cd "$root/src-tauri"
DEMO_WORDS_FILE="$tmp/parole.txt" DEMO_THESAURUS_OUT="$root/src/demo/seed/thesaurus.json" \
  cargo test --lib dump_for_demo -- --ignored --quiet
echo "Parole registrate: $(python3 -c "import json,sys;print(len(json.load(open(sys.argv[1]))))" "$root/src/demo/seed/thesaurus.json")"
