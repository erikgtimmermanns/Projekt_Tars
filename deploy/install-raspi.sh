#!/usr/bin/env bash
# Einmalig auf dem Raspberry Pi aus dem geklonten Repository mit sudo ausführen.
set -euo pipefail

APP_DIR="/opt/projekt-tars"
SERVICE_NAME="projekt-tars.service"
SERVICE_USER="projekt-tars"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

if [[ "${EUID}" -ne 0 ]]; then
  echo "Bitte mit sudo ausführen: sudo ./deploy/install-raspi.sh"
  exit 1
fi

DEPLOY_USER="${SUDO_USER:-}"
if [[ -z "$DEPLOY_USER" || "$DEPLOY_USER" == "root" ]]; then
  echo "Bitte als normaler Benutzer mit sudo ausführen, nicht direkt als root."
  exit 1
fi
DEPLOY_HOME="$(getent passwd "$DEPLOY_USER" | cut -d: -f6)"

if ! command -v node >/dev/null || [[ "$(node -p 'process.versions.node.split(".")[0]')" -lt 20 ]]; then
  echo "Node.js 20 oder neuer wird benötigt. Bitte installieren und erneut starten."
  exit 1
fi

bash "$SCRIPT_DIR/install-chromium.sh"

if ! id "$SERVICE_USER" >/dev/null 2>&1; then
  useradd --system --home-dir "$APP_DIR" --shell /usr/sbin/nologin "$SERVICE_USER"
fi

mkdir -p "$APP_DIR"
# Das Repository muss nach /opt/projekt-tars geklont sein. So bleiben .git und Updates erhalten.
if [[ "$REPO_DIR" != "$APP_DIR" ]]; then
  echo "Bitte das Repository direkt nach $APP_DIR klonen und das Skript dort ausführen."
  echo "Beispiel: sudo git clone <REPOSITORY-URL> $APP_DIR"
  exit 1
fi

cd "$APP_DIR"
# Das Repository bleibt im Besitz des Benutzers, der es aktualisiert.
# Der Dienstbenutzer erhält nur Lese- und Ausführungszugriff über seine Gruppe.
chown -R "$DEPLOY_USER:$SERVICE_USER" "$APP_DIR"
chmod -R g+rX "$APP_DIR"
runuser -u "$DEPLOY_USER" -- env HOME="$DEPLOY_HOME" npm ci --omit=dev
chown -R "$DEPLOY_USER:$SERVICE_USER" "$APP_DIR"
chmod -R g+rX "$APP_DIR"
bash "$APP_DIR/deploy/install-labwc-display.sh" "$APP_DIR"

install -m 0644 "$APP_DIR/deploy/$SERVICE_NAME" "/etc/systemd/system/$SERVICE_NAME"
if [[ ! -f /etc/projekt-tars.env ]]; then
  install -m 0640 -o root -g "$SERVICE_USER" "$APP_DIR/.env" /etc/projekt-tars.env
  echo "Konfiguration erstellt: /etc/projekt-tars.env"
fi

systemctl daemon-reload
systemctl enable --now "$SERVICE_NAME"
systemctl --no-pager status "$SERVICE_NAME"
