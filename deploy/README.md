# Raspberry-Pi-Deployment

## Neue Installation

Node.js 20+ und Git installieren, dann das Repository nach `/opt/projekt-tars` klonen:

```bash
sudo apt update
sudo apt install -y git nodejs npm
sudo git clone <REPOSITORY-URL> /opt/projekt-tars
cd /opt/projekt-tars
sudo bash ./deploy/install-raspi.sh
```

Die Zugangsdaten liegen lokal in `/etc/projekt-tars.env` und werden nicht von Git verwaltet. Die Datei nach der Installation befüllen und danach den Dienst neu starten:

```bash
sudo nano /etc/projekt-tars.env
sudo systemctl restart projekt-tars
```

## Display-Ausrichtung mit Labwc

Die Installation ergänzt den Labwc-Autostart des Benutzers, der den Installer mit `sudo` aufruft. Das Skript prüft alle fünf Sekunden `HDMI-A-1` und setzt die Drehung bei Bedarf auf `90` Grad. Es läuft erst nach dem nächsten Labwc-Start, beispielsweise nach einem Neustart.

Für einen anderen Ausgang oder Winkel die Standardwerte am Anfang von `deploy/labwc-display.sh` anpassen. Den verfügbaren Ausgang zeigt dieser Befehl innerhalb der grafischen Labwc-Sitzung:

```bash
wlr-randr
```

Chromium wird bei Bedarf installiert und startet beim Labwc-Start automatisch im Kioskmodus mit `http://127.0.0.1:4173/`. Wird das Browser-Fenster geschlossen oder stürzt Chromium ab, startet das Autostart-Skript den Browser nach zwei Sekunden erneut. Der Mauszeiger wird auf der Kioskseite ausgeblendet. Chromium erhält außerdem eine lokale Richtlinie, die Übersetzungsangebote deaktiviert.

## Update

Das Repository gehört dem normalen Desktop-Benutzer; der Dienstbenutzer `projekt-tars` erhält nur Lesezugriff. Updates daher als dieser Benutzer ausführen, nicht nach `sudo -i`:

```bash
sudo bash /opt/projekt-tars/deploy/update.sh
```

Nützliche Status- und Logbefehle:

```bash
sudo systemctl status projekt-tars
sudo journalctl -u projekt-tars -f
```
