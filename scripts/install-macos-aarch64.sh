#!/usr/bin/env bash
set -euo pipefail

REPO="ManoloZocco/lettera-releases"
TAG="latest"
APP_NAME="Lettera"
TMP_DIR=""

usage() {
  cat <<'EOF'
Install Lettera (Apple Silicon) from GitHub Releases.

Usage:
  install-macos-aarch64.sh [--repo owner/name] [--tag vX.Y.Z] [--app AppName]

Options:
  --repo   GitHub repo slug. Default: ManoloZocco/Lettera
  --tag    Release tag. Use "latest" (default) or explicit tag (for example v0.1.1).
  --app    App bundle name in /Applications. Default: Lettera
  -h, --help  Show this help

Notes:
  - This script is meant for non-notarized beta builds.
  - It removes com.apple.quarantine from /Applications/<App>.app.
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --repo)
      REPO="${2:-}"
      shift 2
      ;;
    --tag)
      TAG="${2:-}"
      shift 2
      ;;
    --app)
      APP_NAME="${2:-}"
      shift 2
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "Unknown argument: $1" >&2
      usage
      exit 1
      ;;
  esac
done

if [[ -z "$REPO" || -z "$TAG" || -z "$APP_NAME" ]]; then
  echo "Invalid arguments." >&2
  usage
  exit 1
fi

require_cmd() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "Missing required command: $1" >&2
    exit 1
  fi
}

require_cmd curl
require_cmd hdiutil
require_cmd ditto
require_cmd xattr
require_cmd uname
require_cmd mktemp

ARCH="$(uname -m)"
if [[ "$ARCH" != "arm64" ]]; then
  echo "This installer supports Apple Silicon only (arm64). Current arch: $ARCH" >&2
  exit 1
fi

# Determine DMG name dynamically by querying the GitHub API or CLI
API_HEADERS=()
if [[ -n "${GITHUB_TOKEN:-}" ]]; then
  API_HEADERS=(-H "Authorization: token $GITHUB_TOKEN")
fi

API_URL="https://api.github.com/repos/${REPO}/releases"

TMP_DIR="$(mktemp -d)"
cleanup() {
  if mount | grep -q "${TMP_DIR}/mnt"; then
    hdiutil detach "${TMP_DIR}/mnt" >/dev/null 2>&1 || true
  fi
  rm -rf "${TMP_DIR}" >/dev/null 2>&1 || true
}
trap cleanup EXIT

MOUNT_POINT="${TMP_DIR}/mnt"
TARGET_APP="/Applications/${APP_NAME}.app"

echo "Resolving release assets..."
RESOLVED_TAG=""
DMG_NAME=""
ASSET_ID=""

if command -v gh >/dev/null 2>&1 && gh auth status >/dev/null 2>&1; then
  if [[ "$TAG" == "latest" ]]; then
    PARSED=$(gh api "repos/${REPO}/releases" --jq 'sort_by(.published_at) | reverse | .[] | select(.draft == false) | "\(.tag_name)\n\(.assets[] | select(.name | endswith("_aarch64.dmg")) | "\(.name)\n\(.id)")"' 2>/dev/null | head -n 3 || true)
  else
    PARSED=$(gh api "repos/${REPO}/releases" --jq ".[] | select(.tag_name == \"$TAG\") | \"\(.tag_name)\n\(.assets[] | select(.name | endswith(\"_aarch64.dmg\")) | \"\(.name)\n\(.id)\")\"" 2>/dev/null | head -n 3 || true)
  fi
  
  if [[ -n "$PARSED" ]]; then
    RESOLVED_TAG=$(echo "$PARSED" | sed -n '1p')
    DMG_NAME=$(echo "$PARSED" | sed -n '2p')
    ASSET_ID=$(echo "$PARSED" | sed -n '3p')
  fi
else
  # Use curl + python3 parser
  if ! RELEASE_JSON=$(curl -fsSL "${API_HEADERS[@]+"${API_HEADERS[@]}"}" "$API_URL" 2>/dev/null); then
    echo "Error: Failed to fetch release info. If this is a private repository, make sure GITHUB_TOKEN is set or gh CLI is authenticated." >&2
    exit 1
  fi
  
  PARSED=$(echo "$RELEASE_JSON" | TAG_TO_FIND="$TAG" python3 -c '
import os, sys, json
tag = os.environ.get("TAG_TO_FIND", "latest")
try:
    releases = json.load(sys.stdin)
    if isinstance(releases, dict):
        sys.exit(1)
    releases.sort(key=lambda x: x.get("published_at", ""), reverse=True)
    for r in releases:
        match = False
        if tag == "latest":
            if not r.get("draft", False):
                match = True
        else:
            if r.get("tag_name") == tag:
                match = True
        if match:
            dmg_assets = [a for a in r.get("assets", []) if a.get("name", "").endswith("_aarch64.dmg")]
            if dmg_assets:
                print(r["tag_name"])
                print(dmg_assets[0]["name"])
                print(dmg_assets[0]["id"])
                sys.exit(0)
except Exception:
    pass
sys.exit(1)
' 2>/dev/null || true)

  if [[ -n "$PARSED" ]]; then
    RESOLVED_TAG=$(echo "$PARSED" | sed -n '1p')
    DMG_NAME=$(echo "$PARSED" | sed -n '2p')
    ASSET_ID=$(echo "$PARSED" | sed -n '3p')
  fi
fi

if [[ -z "$DMG_NAME" ]]; then
  echo "Error: Could not find any suitable release or DMG asset." >&2
  exit 1
fi

echo "Target release: $RESOLVED_TAG"
echo "Target DMG asset: $DMG_NAME"

DMG_PATH="${TMP_DIR}/${DMG_NAME}"

if command -v gh >/dev/null 2>&1 && gh auth status >/dev/null 2>&1; then
  echo "Downloading ${DMG_NAME} using gh CLI..."
  gh release download "$RESOLVED_TAG" --repo "$REPO" -p "$DMG_NAME" -D "$TMP_DIR" --clobber >/dev/null
else
  DOWNLOAD_URL="https://github.com/${REPO}/releases/download/${RESOLVED_TAG}/${DMG_NAME}"
  
  if [[ -n "${GITHUB_TOKEN:-}" && -n "$ASSET_ID" ]]; then
    DOWNLOAD_URL="https://api.github.com/repos/${REPO}/releases/assets/${ASSET_ID}"
    API_HEADERS+=(-H "Accept: application/octet-stream")
  fi
  
  echo "Downloading: ${DMG_NAME}"
  curl -fL "${API_HEADERS[@]+"${API_HEADERS[@]}"}" --retry 3 --retry-delay 2 -o "${DMG_PATH}" "${DOWNLOAD_URL}"
fi

echo "Mounting DMG..."
hdiutil attach "${DMG_PATH}" -nobrowse -readonly -mountpoint "${MOUNT_POINT}" >/dev/null

SOURCE_APP=""
for app in "${MOUNT_POINT}"/*.app; do
  if [[ -e "${app}" ]]; then
    SOURCE_APP="${app}"
    break
  fi
done
if [[ -z "${SOURCE_APP}" ]]; then
  echo "No .app bundle found inside DMG." >&2
  exit 1
fi

echo "Installing to ${TARGET_APP} (sudo may be required)..."
sudo rm -rf "${TARGET_APP}"
sudo ditto "${SOURCE_APP}" "${TARGET_APP}"

echo "Removing quarantine attribute..."
sudo xattr -dr com.apple.quarantine "${TARGET_APP}" || true

echo "Installed successfully: ${TARGET_APP}"
echo "You can now launch ${APP_NAME} from Applications."
