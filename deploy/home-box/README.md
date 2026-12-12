# Box maison : Matter + accès LAN pour Orion hébergé sur OCI

Orion tourne dans le cloud (Oracle Cloud / VPS), mais **Matter ne peut pas être
piloté à distance**. Matter s'appuie sur mDNS et IPv6 link-local : le contrôleur
doit être **sur le même réseau local** que les appareils. Un subnet router
Tailscale ne suffit pas pour Matter (il fonctionne très bien pour Kasa, Hue,
Yeelight, Midea et la TV, qui sont du TCP classique).

D'où cette box, toujours allumée à la maison :

```
MAISON                                        OCI
┌──────────────────────────────┐              ┌───────────────────────────┐
│ <hôte>                       │              │ Orion                     │
│  • matter-server (host net)  │◄─Tailscale──►│  UI/PWA + cloud           │
│  • Tailscale subnet router   │              │  MATTER_SERVER_URL=       │
│    192.168.1.0/24            │              │   ws://100.x.y.z:5580/ws  │
└──────────────────────────────┘              └───────────────────────────┘
```

Le serveur Matter et les appareils restent sur le LAN : Orion ne fait que
transporter du WebSocket dans le tunnel. Aucun port n'est ouvert sur Internet,
ni sur la box, ni sur OCI.

## 1. Matériel

| Besoin | Choix conseillé | Ordre de prix |
|---|---|---|
| Box principale | **Raspberry Pi 5 8 Go** + alim officielle + SSD NVMe (ou SD haute endurance) | 120-150 € |
| Alternative x86 | mini-PC N100 fanless (plus confortable pour Docker) | 140-190 € |
| Déjà disponible | NAS Synology/QNAP avec Docker | 0 € |
| Bluetooth (si l'hôte n'en a pas) | dongle USB BT 5.0 (le Pi 5 a le BT intégré) | ~10 € |
| *Plus tard* — appareils sans neutre / capteurs Zigbee | SONOFF ZBDongle-E + Zigbee2MQTT | ~25 € |
| *Plus tard* — capteurs Thread | dongle Thread (ex. SONOFF Dongle-M PoE) | ~35 € |

À éviter : les **ZBBridge** (passerelle cloud eWeLink, API locale faible) et
l'**iHost** (ARM, 1 Go de RAM — trop juste pour faire tourner plusieurs services).

> Les appareils Matter over WiFi (prise `WS01TPE-E`, `Orb-MW1`, `MINI-2GS-E`)
> n'ont besoin **ni de dongle, ni de bridge, ni de hub**. Uniquement d'un
> contrôleur sur le LAN, c'est-à-dire de cette box.

## 2. Système

- Raspberry Pi OS Lite 64 bits / Debian 12, ou l'OS du NAS.
- Donne à la box une **IP fixe** (bail DHCP réservé sur le routeur).
- Vérifie que le routeur distribue bien de l'**IPv6** (SLAAC) : Matter en a besoin,
  même en local.
- Docker + plugin compose installés.

## 3. Tailscale (accès depuis OCI)

Sur la box :

```bash
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up --advertise-routes=192.168.1.0/24 --accept-routes
```

Puis approuve la route dans la console Tailscale (Admin → Machines → la box →
Edit route settings → `192.168.1.0/24`).

Sur OCI :

```bash
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up --accept-routes
```

Récupère l'IP Tailscale de la box :

```bash
tailscale ip -4        # 100.x.y.z
```

## 4. Serveur Matter

```bash
cd deploy/home-box
cp .env.example .env
nano .env              # BOX_LISTEN_ADDRESS=100.x.y.z, BOX_PRIMARY_INTERFACE=eth0
docker compose up -d
docker compose logs -f
```

Ce que fait le `compose.yaml` :

- `network_mode: host` — indispensable pour mDNS ;
- `LISTEN_ADDRESS` sur l'IP Tailscale — le serveur n'a **aucune authentification**,
  il ne doit jamais être joignable depuis Internet ;
- volume `./data` — les clés des fabrics Matter (à sauvegarder).

### Bluetooth (commissioning BLE)

Un appareil neuf s'appaire en BLE. Sur un Pi 5 c'est intégré ; sur un NAS/mini-PC
il faut un dongle USB. Dans `compose.yaml`, décommente :

```yaml
    environment:
      BLUETOOTH_ADAPTER: 0
      NOBLE_BINDINGS: dbus
    volumes:
      - /run/dbus:/run/dbus:ro
```

Puis `bluetoothctl power on` sur l'hôte et `docker compose up -d`.

Sans Bluetooth sur la box : appaire depuis un téléphone (Apple Home / Google
Home) qui ouvre un « pairing mode », et utilise le code à 11 chiffres dans
`POST /api/matter/commission` **sans** `ssid` (commissioning IP).

## 4bis. Zigbee (têtes thermostatiques) — optionnel

Même box, un dongle en plus. Les têtes `TRVZB` ne parlent pas Matter : elles
passent par **Zigbee2MQTT**, qui publie leur état sur MQTT.

```bash
# 1. dongle branché (ZBDongle-E recommandé), chemin stable :
ls -l /dev/serial/by-id/
# 2. dans deploy/home-box/.env : ZIGBEE_SERIAL_PORT=/dev/serial/by-id/usb-…
# 3. démarrer le profil zigbee
docker compose --profile zigbee up -d
docker compose logs -f zigbee2mqtt
```

- Interface d'appairage : `http://<ip-tailscale-box>:8080` (tailnet uniquement).
- Appaire la tête (molette à fond + bouton), puis **renomme-la** : le nom
  « friendly name » doit correspondre à `ZIGBEE_DEVICES`.
- Le broker n'écoute que sur l'IP Tailscale (port publié dans `compose.yaml`).

Côté Orion (OCI) :

```dotenv
MQTT_URL=mqtt://100.x.y.z:1883
ZIGBEE_DEVICES=trv-chambre1:trv_chambre1,trv-chambre2:trv_chambre2
```

> Le dossier `zigbee2mqtt-data/` contient la **clé réseau Zigbee**. Sans lui,
> toutes les têtes sont à ré-appairer. À sauvegarder comme `data/` pour Matter.

> Un dongle sur un NAS n'est pas toujours possible (passthrough USB limité) :
> c'est le point qui pousse le plus vers une Raspberry Pi.

## 5. Côté Orion (OCI)

Dans le `.env` d'Orion sur OCI :

```dotenv
MATTER_SERVER_URL=ws://100.x.y.z:5580/ws
MATTER_DEVICES=matter-prise:12,matter-salon:14
```

(MagicDNS : `ws://<nom-box>.<tailnet>.ts.net:5580/ws` — plus lisible, mais l'IP
`100.x` est stable elle aussi.)

Redémarre Orion puis vérifie :

```bash
curl -s http://127.0.0.1:4000/api/matter/status
# {"configured":true,"connected":true,"nodeCount":1,"devices":["matter-prise"],...}
```

## 6. Appairer les appareils

Depuis Orion (le BLE est sur la box, la requête passe par le tunnel) :

```bash
curl -X POST http://127.0.0.1:4000/api/matter/commission \
  -H "Content-Type: application/json" \
  -d '{"code":"2025-123-4567","ssid":"MonWifi","password":"secret"}'
```

Puis liste les nœuds pour remplir `MATTER_DEVICES` :

```bash
curl -s http://127.0.0.1:4000/api/matter/nodes
```

Le dashboard du serveur Matter (`http://<ip-box>:5580/`) est aussi accessible
depuis le tailnet, pratique pour voir les nœuds et les clusters exposés.

## 7. Partager avec Alexa (multi-admin)

```bash
curl -X POST http://127.0.0.1:4000/api/matter/devices/matter-prise/pairing-window
# → { "code": "12345678901", "timeout": 900 }
```

App Alexa → **Appareil → Autres assistants et applis → Add Another** → saisir le
code (15 min). L'appareil reste dans les deux fabrics : si la box tombe, Alexa
continue de piloter l'éclairage.

## 8. Sécurité

- Aucun port publié : ni sur la box, ni sur OCI (Security List Oracle inchangée).
- Le serveur Matter n'a pas d'authentification → `LISTEN_ADDRESS` sur l'IP
  Tailscale, et ACL restrictives. Exemple :

```json
{
  "tagOwners": { "tag:orion-cloud": [], "tag:home-box": [] },
  "acls": [
    { "action": "accept", "src": ["tag:orion-cloud"], "dst": ["tag:home-box:5580"] }
  ]
}
```

- Tague la VM OCI `tag:orion-cloud` et la box `tag:home-box`
  (`tailscale up --advertise-tags=...`).
- Ne mets **pas** le serveur Matter derrière un reverse proxy public.

## 9. Sauvegarde

Le volume `./data` contient les clés des fabrics. Sans lui, tous les appareils
sont à ré-appairer :

```bash
docker compose stop matter-server
tar czf matter-data-$(date +%F).tgz -C deploy/home-box data
docker compose start matter-server
```

## 10. Dépannage

- **`connected:false` dans `/api/matter/status`** : teste depuis OCI
  `curl -v http://100.x.y.z:5580/` puis `nc -vz 100.x.y.z 5580`. Si le port
  répond mais pas Orion, vérifie `MATTER_SERVER_URL` et l'ACL.
- **Le conteneur Orion ne joint pas l'IP Tailscale** : même cause que pour Kasa
  (voir `deploy/oracle/README.md` §5) — passer Orion en `network_mode: host`.
- **Appareil non détecté à l'appairage** : `--network=host` bien actif,
  `PRIMARY_INTERFACE` correct (`ip -br addr`), IPv6 activé sur le routeur,
  pare-feu de l'hôte ouvert pour mDNS (5353/udp) et Matter (5540/tcp).
- **Erreur de certificat au commissioning** : la box doit avoir accès à Internet
  (DCL de la CSA), ou lancer avec `DCL_OFFLINE=true`.
- **L'appareil passe hors ligne après 20-30 min** : pare-feu à états (conntrack)
  qui expire les sessions UDP — désactive le suivi d'état sur le trafic Matter.

## 11. Limites assumées

- Si la box est éteinte ou si la fibre tombe, Orion perd les appareils LAN
  (Matter, Kasa, Hue, TV…). Alexa garde sa propre fabric Matter.
- Le relevé d'énergie (30 s) tourne encore dans le serveur Orion. En OCI, chaque
  relevé traverse le tunnel : à terme, le déplacer sur la box (agent
  `orion-edge`) — sinon ça fonctionne, mais le trafic est inutile.
- Les réglages avancés des Sonoff (inching, relais détachable, Power-on state) ne
  sont pas exposés par Matter : ils restent dans l'app eWeLink.
