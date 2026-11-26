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

DEPLOY_USER="${SUDO_USER:-}"
if [[ -z "$DEPLOY_USER" || "$DEPLOY_USER" == "root" ]]; then
  echo "Bitte als normaler Benutzer mit sudo ausführen, nicht direkt als root."
  exit 1
fi
DEPLOY_HOME="$(getent passwd "$DEPLOY_USER" | cut -d: -f6)"

chown -R "$DEPLOY_USER:$SERVICE_USER" "$APP_DIR"
chmod -R g+rX "$APP_DIR"
runuser -u "$DEPLOY_USER" -- env HOME="$DEPLOY_HOME" git -C "$APP_DIR" pull --ff-only
bash "$APP_DIR/deploy/install-chromium.sh"
runuser -u "$DEPLOY_USER" -- env HOME="$DEPLOY_HOME" npm --prefix "$APP_DIR" ci --omit=dev
install -m 0644 "$APP_DIR/deploy/$SERVICE_NAME" "/etc/systemd/system/$SERVICE_NAME"
chown -R "$DEPLOY_USER:$SERVICE_USER" "$APP_DIR"
chmod -R g+rX "$APP_DIR"
bash "$APP_DIR/deploy/install-labwc-display.sh" "$APP_DIR"
systemctl daemon-reload
systemctl restart "$SERVICE_NAME"
systemctl --no-pager status "$SERVICE_NAME"
