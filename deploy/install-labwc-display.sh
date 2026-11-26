#!/usr/bin/env bash
# Wird von install-raspi.sh und update.sh als root aufgerufen.
set -euo pipefail

APP_DIR="${1:?App-Verzeichnis fehlt.}"
DESKTOP_USER="${SUDO_USER:-}"

if [[ -z "$DESKTOP_USER" || "$DESKTOP_USER" == "root" ]]; then
  echo "Bitte als Desktop-Benutzer mit sudo ausführen, nicht direkt als root."
  exit 1
fi

DESKTOP_HOME="$(getent passwd "$DESKTOP_USER" | cut -d: -f6)"
if [[ -z "$DESKTOP_HOME" ]]; then
  echo "Home-Verzeichnis für $DESKTOP_USER konnte nicht ermittelt werden."
  exit 1
fi

LABWC_DIR="$DESKTOP_HOME/.config/labwc"
LABWC_AUTOSTART="$LABWC_DIR/autostart"
DISPLAY_SCRIPT="/usr/local/bin/projekt-tars-display.sh"

install -d -m 0755 -o "$DESKTOP_USER" -g "$DESKTOP_USER" "$LABWC_DIR"
install -m 0755 -o root -g root "$APP_DIR/deploy/labwc-display.sh" "$DISPLAY_SCRIPT"

touch "$LABWC_AUTOSTART"
chown "$DESKTOP_USER:$DESKTOP_USER" "$LABWC_AUTOSTART"

if ! grep -Fqx "$DISPLAY_SCRIPT &" "$LABWC_AUTOSTART"; then
  printf '\n# Projekt Tars: Displayausrichtung überwachen\n%s &\n' "$DISPLAY_SCRIPT" >> "$LABWC_AUTOSTART"
fi
