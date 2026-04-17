#!/usr/bin/env bash
set -euo pipefail

REPO="ManoloZocco/Lettera"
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

DMG_NAME="lettera_0.1.1_aarch64.dmg"
if [[ "$TAG" == "latest" ]]; then
  DOWNLOAD_URL="https://github.com/${REPO}/releases/latest/download/${DMG_NAME}"
else
  DOWNLOAD_URL="https://github.com/${REPO}/releases/download/${TAG}/${DMG_NAME}"
fi

TMP_DIR="$(mktemp -d)"
cleanup() {
  if mount | grep -q "${TMP_DIR}/mnt"; then
    hdiutil detach "${TMP_DIR}/mnt" >/dev/null 2>&1 || true
  fi
  rm -rf "${TMP_DIR}" >/dev/null 2>&1 || true
}
trap cleanup EXIT

DMG_PATH="${TMP_DIR}/lettera.dmg"
MOUNT_POINT="${TMP_DIR}/mnt"
TARGET_APP="/Applications/${APP_NAME}.app"

echo "Downloading: ${DOWNLOAD_URL}"
curl -fL --retry 3 --retry-delay 2 -o "${DMG_PATH}" "${DOWNLOAD_URL}"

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
