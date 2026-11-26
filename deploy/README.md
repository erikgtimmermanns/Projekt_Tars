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

## Update

```bash
sudo bash /opt/projekt-tars/deploy/update.sh
```

Nützliche Status- und Logbefehle:

```bash
sudo systemctl status projekt-tars
sudo journalctl -u projekt-tars -f
```
