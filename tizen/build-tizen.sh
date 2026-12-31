#!/usr/bin/env bash
# build-tizen.sh — Build and optionally install the Famitenly Cinema Tizen app.
# Usage:
#   ./tizen/build-tizen.sh                 # build only → tizen/FamitelyCinema.wgt
#   ./tizen/build-tizen.sh <TV_IP>         # build + connect + install
#   TIZEN_PROFILE=MyProfile ./tizen/build-tizen.sh   # custom cert profile

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
TIZEN_PROFILE="${TIZEN_PROFILE:-FamitelyCinema}"
TV_IP="${1:-}"

echo "==> Building web app…"
cd "$ROOT_DIR"
# VITE_SERVER_URL must point directly at the NAS (the Tizen app has no proxy).
# Example: VITE_SERVER_URL=http://10.0.0.23 ./tizen/build-tizen.sh
if [ -z "${VITE_SERVER_URL:-}" ]; then
  echo "WARNING: VITE_SERVER_URL is not set. The app will try /jf which won't work"
  echo "         on the TV. Set it to the NAS address, e.g.:"
  echo "           VITE_SERVER_URL=http://10.0.0.23 ./tizen/build-tizen.sh <TV_IP>"
fi
VITE_SERVER_URL="${VITE_SERVER_URL:-}" npm run build

echo "==> Assembling Tizen project…"
# Copy built assets into tizen/ (overwrite everything except config.xml, icon.png, *.sh, README.md)
rsync -av --exclude="config.xml" --exclude="icon.png" --exclude="*.sh" --exclude="README.md" \
  "$ROOT_DIR/dist/" "$SCRIPT_DIR/"

echo "==> Generating icon.png…"
ICON="$SCRIPT_DIR/icon.png"
SVG="$SCRIPT_DIR/famitenly.svg"
if [ ! -f "$ICON" ]; then
  if command -v rsvg-convert &>/dev/null; then
    rsvg-convert -w 512 -h 512 "$SVG" -o "$ICON"
    echo "    icon.png generated via rsvg-convert"
  elif command -v inkscape &>/dev/null; then
    inkscape --export-width=512 --export-height=512 --export-filename="$ICON" "$SVG"
    echo "    icon.png generated via inkscape"
  elif command -v convert &>/dev/null; then
    convert -background none -resize 512x512 "$SVG" "$ICON"
    echo "    icon.png generated via ImageMagick"
  else
    echo "WARNING: No SVG converter found (rsvg-convert, inkscape or convert)."
    echo "         Create tizen/icon.png manually (512×512 PNG) before packaging."
    echo "         On macOS: brew install librsvg  then re-run this script."
  fi
else
  echo "    icon.png already exists, skipping"
fi

echo "==> Packaging .wgt…"
tizen package -t wgt -s "$TIZEN_PROFILE" -- "$SCRIPT_DIR/"

WGT="$SCRIPT_DIR/FamitelyCinema.wgt"
echo "==> Package created: $WGT"

if [ -n "$TV_IP" ]; then
  echo "==> Connecting to TV at $TV_IP…"
  sdb connect "$TV_IP"
  sleep 2
  DEVICE=$(sdb devices | grep "$TV_IP" | awk '{print $1}')
  if [ -z "$DEVICE" ]; then
    echo "ERROR: Could not find TV device. Check that Developer Mode is enabled on the TV."
    exit 1
  fi
  echo "==> Installing on device $DEVICE…"
  tizen install -n "$WGT" -t "$DEVICE"
  echo "==> Done!"
else
  echo "==> Tip: run with TV IP to auto-install: ./tizen/build-tizen.sh 10.0.0.X"
fi
