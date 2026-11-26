#!/usr/bin/env bash
# Läuft innerhalb der Labwc-/Wayland-Sitzung und hält Chromium im Kioskmodus offen.
set -u

KIOSK_URL="${KIOSK_URL:-http://127.0.0.1:4173/}"
CHROMIUM_PROFILE_DIR="${CHROMIUM_PROFILE_DIR:-$HOME/.config/projekt-tars-chromium}"

if command -v chromium-browser >/dev/null 2>&1; then
  CHROMIUM_BIN="chromium-browser"
elif command -v chromium >/dev/null 2>&1; then
  CHROMIUM_BIN="chromium"
else
  echo "Chromium ist nicht installiert (erwartet: chromium oder chromium-browser)." >&2
  exit 1
fi

mkdir -p "$CHROMIUM_PROFILE_DIR"

while true; do
  "$CHROMIUM_BIN" \
    --kiosk \
    --no-first-run \
    --no-default-browser-check \
    --disable-session-crashed-bubble \
    --disable-infobars \
    --disable-translate \
    --disable-features=Translate,TranslateUI \
    --user-data-dir="$CHROMIUM_PROFILE_DIR" \
    "$KIOSK_URL"

  echo "Chromium wurde beendet; Neustart in 2 Sekunden." >&2
  sleep 2
done
