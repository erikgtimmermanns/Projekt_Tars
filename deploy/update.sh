#!/usr/bin/env bash
# Aktualisiert eine bereits eingerichtete Installation aus dem Git-Repository.
set -euo pipefail

APP_DIR="/opt/projekt-tars"
SERVICE_NAME="projekt-tars.service"
SERVICE_USER="projekt-tars"

if [[ "${EUID}" -ne 0 ]]; then
  echo "Bitte mit sudo ausführen: sudo /opt/projekt-tars/deploy/update.sh"
  exit 1
fi

cd "$APP_DIR"
git pull --ff-only
bash "$APP_DIR/deploy/install-chromium.sh"
npm ci --omit=dev
install -m 0644 "$APP_DIR/deploy/$SERVICE_NAME" "/etc/systemd/system/$SERVICE_NAME"
chown -R "$SERVICE_USER:$SERVICE_USER" "$APP_DIR"
bash "$APP_DIR/deploy/install-labwc-display.sh" "$APP_DIR"
systemctl daemon-reload
systemctl restart "$SERVICE_NAME"
systemctl --no-pager status "$SERVICE_NAME"
