# Déploiement Orion sur Oracle Cloud / VPS Linux

Ce guide prépare Orion pour un serveur Oracle Cloud (ou tout VPS Linux) avec
Docker. Il couvre les deux cas :

- **Oracle Cloud distant** : le serveur n'est pas sur le réseau de la maison ;
- **machine Oracle locale** : le serveur est sur le même LAN que les appareils.

## 1. Le point important : les appareils LAN

Orion pilote des appareils **locaux** :

| Intégration | Accès | Joignable depuis Oracle Cloud distant ? |
|---|---|---|
| Midea PortaSplit | TCP 6444 + UDP unicast | ❌ sans tunnel |
| TP-Link Kasa | TCP 9999 | ❌ sans tunnel |
| Yeelight | TCP 55443 | ❌ sans tunnel |
| Philips Hue | HTTP bridge local | ❌ sans tunnel |
| Matter (Sonoff prise / interrupteurs) | mDNS + IPv6 link-local | ❌ **même avec un tunnel** — voir §1bis |
| Netatmo | Cloud | ✅ |
| Tuya (secours) | Cloud | ✅ |
| Alexa | Cloud | ✅ |

Si ton serveur Oracle est **dans le cloud**, il faut un tunnel vers la maison.
La solution la plus simple est **Tailscale** avec une machine de la maison
(ex. NAS, Raspberry Pi) en **subnet router** pour `192.168.1.0/24`.

### Tailscale : Oracle + maison

Sur la machine de la maison (celle qui voit les appareils) :

```bash
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up --advertise-routes=192.168.1.0/24
```

Puis, dans la console Tailscale (Admin → Machines → la machine → Edit route
settings), **approuve** la route `192.168.1.0/24`.

Sur le serveur Oracle :

```bash
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up --accept-routes
```

Teste depuis Oracle :

```bash
ping -c 2 192.168.1.125
nc -vz 192.168.1.125 6444     # Midea
nc -vz 192.168.1.53 9999      # prise Clim
```

Si ces commandes passent, Orion pourra utiliser les IP locales habituelles
(`MIDEA_HOST=192.168.1.125`, `KASA_DEVICES=...`).

> La découverte **broadcast** (Hue/Kasa/Yeelight) ne traverse pas le tunnel.
> Ce n'est pas grave : Orion utilise les **IP directes** de `.env`. Pour Midea,
> la découverte est un **unicast** vers `MIDEA_HOST`, qui passe par Tailscale.

### 1bis. Matter : le seul cas qui ne passe pas par le subnet router

Matter utilise mDNS et des adresses IPv6 **link-local**, qui ne sont pas routables.
Le contrôleur (serveur Matter) doit donc être **sur le même réseau local** que les
appareils — impossible depuis OCI, même avec `--advertise-routes`.

Architecture : une box à la maison fait tourner `matter-server` + Tailscale
subnet router, et Orion sur OCI s'y connecte en WebSocket :

```dotenv
# .env Orion (OCI)
MATTER_SERVER_URL=ws://100.x.y.z:5580/ws    # IP Tailscale de la box
```

Guide complet (matériel, compose, BLE, ACL, sauvegarde) :
[`deploy/home-box/README.md`](../home-box/README.md).

## 2. Récupérer le projet

```bash
git clone https://github.com/McFlymartinelo/Orion.git orion
cd orion
cp .env.example .env
nano .env
```

Renseigne au minimum : Netatmo, Hue, Midea, Kasa, Yeelight, Alexa/Tuya selon
tes équipements. Les secrets ne sont **jamais** dans Git.

## 3. Midea : appairage

Une fois le réseau Tailscale validé et l'image construite :

```bash
docker compose -f deploy/oracle/compose.yaml up -d --build
docker compose -f deploy/oracle/compose.yaml exec orion node server/get-midea-token.js
```

Le script écrit `token`/`key` dans le volume `orion-data`
(`/app/data/.midea-token.json`). Tu peux ensuite retirer `MIDEA_PASSWORD`
du `.env`.

Si l'appairage échoue depuis le conteneur alors que le `nc` fonctionne depuis
l'hôte, passe Orion en `network_mode: host` (voir plus bas) ou copie le fichier
`.midea-token.json` généré sur ton PC dans le volume.

## 4. Accès sécurisé : deux options

N'expose **jamais** le port 4000 directement sur Internet : l'application n'a
pas d'authentification intégrée et peut piloter tes appareils.

### Option A — Caddy + domaine + mot de passe (recommandé si domaine public)

1. Fais pointer un enregistrement DNS `A` vers l'IP publique Oracle.
2. Génère un hash de mot de passe :

   ```bash
   docker run --rm caddy:2-alpine caddy hash-password --plaintext 'ton-mot-de-passe'
   ```

3. Dans `.env` :

   ```bash
   ORION_DOMAIN=orion.example.com
   ORION_AUTH_USER=orion
   ORION_AUTH_HASH='$2a$14$...'
   ```

   Garde les guillemets simples autour du hash (il contient des `$`).

4. Ouvre uniquement les ports **80** et **443** dans la Security List Oracle
   (et dans `ufw`/`iptables` si actif). Ne pas ouvrir 4000.

5. Lance :

   ```bash
   docker compose -f deploy/oracle/compose.yaml up -d --build
   ```

Caddy obtient le certificat Let's Encrypt et protège l'accès par mot de passe.
Le conteneur Orion n'est joignable que par Caddy sur le réseau Docker.

### Option B — Tailscale Serve, sans port public (le plus privé)

Utilise le `compose.yaml` racine, en liant Orion à `127.0.0.1`, puis Tailscale
expose le service uniquement dans ton tailnet :

```bash
# .env
ORION_BIND=127.0.0.1
ORION_PORT=4000

docker compose up -d --build
sudo tailscale serve --bg --https=443 http://127.0.0.1:4000
```

Accès : `https://<nom-machine>.<ton-tailnet>.ts.net`

Aucun port n'est ouvert dans la Security List Oracle. L'authentification est
celle de Tailscale (appareils autorisés dans ton tailnet).

## 5. Si Orion ne joint pas le LAN depuis Docker

Le routage Tailscale est sur l'hôte ; le bridge Docker doit normalement sortir
par l'hôte. Vérifie sur Oracle :

```bash
sudo sysctl net.ipv4.ip_forward=1
```

Si le conteneur ne voit toujours pas `192.168.1.x`, deux solutions :

1. **Tailscale Serve** : Orion en `network_mode: host`, puis
   `tailscale serve --bg --https=443 http://127.0.0.1:4000`.
2. **Caddy sur l'hôte** : Orion en `network_mode: host`, et Caddy installé
   directement sur Oracle (ou un autre reverse proxy) vers `127.0.0.1:4000`.

Dans le compose Oracle, décommente `network_mode: host` pour Orion et retire
`expose`. Caddy dans un autre conteneur ne pourra alors plus utiliser le nom
`orion` ; utilise Tailscale Serve ou Caddy sur l'hôte.

## 6. Vérifications

```bash
curl http://127.0.0.1:4000/api/health
curl http://127.0.0.1:4000/api/netatmo
curl http://127.0.0.1:4000/api/midea/status
curl http://127.0.0.1:4000/api/kasa/devices
```

Attendu :

- `health` → `{"ok":true}` ;
- Netatmo → températures réelles ;
- Midea → `on`, `targetTemp`, `currentTemp` ;
- Kasa → prise Clim en ligne, Verres hors ligne si débranchée.

## 7. Mise à jour

```bash
git pull
docker compose -f deploy/oracle/compose.yaml up -d --build
```

Les tokens sont dans le volume `orion-data` et survivent aux rebuilds.

## 8. Sauvegarde

Sauvegarde le volume (tokens Netatmo/Midea/Alexa) et le `.env` :

```bash
docker run --rm -v orion-oracle_orion-data:/data -v "$PWD":/backup alpine \
  tar czf /backup/orion-data.tgz -C /data .
```

## 9. Dépannage

- **Midea introuvable** : `MIDEA_HOST` doit être l'IP LAN (ex. `192.168.1.125`) ;
  teste `nc -vz 192.168.1.125 6444` depuis Oracle, puis dans le conteneur.
- **Kasa/Yeelight hors ligne** : IP changée (DHCP) ou appareil débranché.
  Réserve les IP sur le routeur.
- **Netatmo hors ligne** : le code rafraîchit automatiquement le token sur
  401/403 ; si le `refresh_token` est révoqué, relance l'autorisation Netatmo.
- **Caddy ne prend pas le certificat** : DNS pas propagé, ports 80/443 fermés,
  ou domaine incorrect.
- **Logs** :

  ```bash
  docker compose -f deploy/oracle/compose.yaml logs -f orion
  docker compose -f deploy/oracle/compose.yaml logs -f caddy
  ```
