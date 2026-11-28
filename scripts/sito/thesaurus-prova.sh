#!/usr/bin/env bash
# Records the real thesaurus answers for the words of the demo's story, into
# src/demo/seed/thesaurus.json (Italian) and thesaurus.en.json (the English
# story, ?lang=en). Run it again after changing the chapters or the thesaurus
# data (src-tauri/resources/thesaurus).
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

# lang, chapters folder, output file, the words the scenes use beyond the chapters.
record() {
  local lang="$1" chapters="$2" out="$3" extra="$4"
  # Every word of four letters or more in the chapters, plus the extra ones.
  cat "$chapters"/*.md |
    tr '[:upper:]' '[:lower:]' | tr -cs "a-zàèéìòù" '\n' | awk 'length >= 4' |
    cat - <(tr ' ' '\n' <<< "$extra") |
    sort -u > "$tmp/parole-$lang.txt"
  (cd "$root/src-tauri" &&
    DEMO_WORDS_FILE="$tmp/parole-$lang.txt" DEMO_THESAURUS_OUT="$out" DEMO_THESAURUS_LANG="$lang" \
      cargo test --lib dump_for_demo -- --ignored --quiet)
  echo "Parole registrate ($lang): $(python3 -c "import json,sys;print(len(json.load(open(sys.argv[1]))))" "$out")"
}

seed="$root/src/demo/seed"
record it "$seed/racconto/Capitoli" "$seed/thesaurus.json" "cantavamo scrivere sognavamo pioggia ritardo silenzio parole"
record en "$seed/racconto-en/Chapters" "$seed/thesaurus.en.json" "sang write dreamed rain late silence words"
