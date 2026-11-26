#!/usr/bin/env bash
# Installiert Chromium, falls es für den Labwc-Kiosk noch fehlt.
set -euo pipefail

if command -v chromium >/dev/null 2>&1 || command -v chromium-browser >/dev/null 2>&1; then
  exit 0
fi

echo "Chromium wird installiert."
apt-get update
if apt-cache show chromium >/dev/null 2>&1; then
  apt-get install -y chromium
elif apt-cache show chromium-browser >/dev/null 2>&1; then
  apt-get install -y chromium-browser
else
  echo "Kein Chromium-Paket gefunden. Bitte Chromium manuell installieren."
  exit 1
fi
