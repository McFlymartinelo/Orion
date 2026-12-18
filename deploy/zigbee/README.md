# Zigbee local : Mosquitto + Zigbee2MQTT sur le serveur d'Orion

Le `compose.yaml` à la racine embarque un profil `zigbee` pour faire tourner
**Mosquitto** et **Zigbee2MQTT** sur le même serveur qu'Orion, sur le réseau
Docker du projet (`orion_default`). Orion les joint directement par
`mqtt://mosquitto:1883` : aucun port MQTT n'est ouvert sur le LAN ni sur
Internet.

```
Dongle-LMG21 (USB) ── Zigbee2MQTT ── MQTT ── Mosquitto ── Orion (/api/zigbee/*)
```

| Élément | Valeur |
| --- | --- |
| Dongle | SONOFF Dongle Lite MG21 (`Dongle-LMG21`, EFR32MG21) |
| Firmware | Coordinateur Zigbee EmberZNet (livré ainsi) — ne pas flasher |
| Adapter Z2M | `ember`, 115200 bauds, `rtscts: false` |
| Chemin hôte | `/dev/serial/by-id/usb-SONOFF_SONOFF_Dongle_Lite_MG21_…-if00-port0` |
| Chemin conteneur | `/dev/ttyACM0` |
| Frontend Z2M | `http://orion:8080` (ou `http://<IP-du-serveur>:8080`) |
| Capteurs | SNZB-02D (écran LCD) et SNZB-02P |

## 1. Préparer le serveur

Depuis le dossier du projet (ex. `/srv/docker/orion`) :

```bash
mkdir -p deploy/zigbee/zigbee2mqtt-data deploy/zigbee/mosquitto-data
ls -l /dev/serial/by-id/
```

Ajouter dans `.env` (à la racine du projet) :

```dotenv
MQTT_URL=mqtt://mosquitto:1883
```

Si le chemin du dongle diffère de celui par défaut du `compose.yaml`, le
renseigner aussi :

```dotenv
ZIGBEE_SERIAL_PORT=/dev/serial/by-id/usb-SONOFF_SONOFF_Dongle_Lite_MG21_…-if00-port0
```

## 2. Démarrer le stack Zigbee

```bash
docker compose --profile zigbee up -d --build
docker compose --profile zigbee ps
docker compose --profile zigbee logs -f zigbee2mqtt
```

Au premier lancement, Zigbee2MQTT n'a pas encore de `configuration.yaml` : il
démarre son **onboarding** sur le port 8080.

## 3. Onboarding Zigbee2MQTT

Ouvrir `http://orion:8080` (ou l'IP du serveur) :

- le port (`/dev/ttyACM0`), l'adapter (`ember`), le baudrate (115200) et le
  serveur MQTT (`mqtt://mosquitto:1883`) sont déjà imposés par les variables
  d'environnement du `compose.yaml` ;
- choisir le canal Zigbee (laisser la valeur par défaut convient pour
  commencer), puis valider.

Zigbee2MQTT écrit alors `deploy/zigbee/zigbee2mqtt-data/configuration.yaml`
(clé réseau, PAN ID…) et le frontend devient accessible sur le même port.
Les logs doivent afficher le coordinateur EmberZNet puis `Zigbee2MQTT started!`.

## 4. Appairer les capteurs

1. Dans le frontend Zigbee2MQTT : **Permit join (All)**.
2. **SNZB-02D** : appuyer ~5 s sur le bouton au dos jusqu'à ce que l'icône
   radio de l'écran LCD clignote. (Double-clic = bascule °C/°F de l'écran.)
3. **SNZB-02P** : appuyer ~5 s sur le bouton jusqu'à ce que la LED clignote
   lentement.
4. Attendre la fin de l'interview (quelques secondes à quelques minutes : les
   capteurs dorment entre deux relevés).
5. Renommer chaque appareil dans Zigbee2MQTT avec un **friendly name** simple,
   par exemple `capteur_sejour` et `capteur_chambre1` (sans espace ni `/`).

> Garder les capteurs près du dongle pendant l'appairage, puis les placer dans
> leur pièce. Utiliser le câble d'extension USB fourni pour éloigner le dongle
> du serveur (interférences USB 3.0).

## 5. Mapper les capteurs dans Orion

Dans `.env` à la racine d'Orion, associer **pièce Orion → friendly name Z2M** :

```dotenv
# Pièces : sejour, cuisine, entree, chambre1, chambre2, sdb, wc, degagement, balcon…
ZIGBEE_SENSORS=sejour:capteur_sejour,chambre1:capteur_chambre1
```

Puis recréer Orion pour recharger `.env` :

```bash
docker compose --profile zigbee up -d orion
```

Vérifications :

```bash
curl -s http://127.0.0.1:4000/api/zigbee/status
curl -s http://127.0.0.1:4000/api/zigbee/sensors
```

`/api/zigbee/sensors` renvoie pour chaque pièce `temperature`, `humidity`,
`battery`, `linkQuality`, `lastSeen`, `available` (ou `error`).

### Utilisation dans Orion

- **Accueil → Pièces** : la température du capteur s'affiche sur la tuile de la
  pièce.
- **Pièces** : température + humidité dans l'en-tête ; la carte Climatisation
  utilise le capteur de la pièce comme référence (avant la sonde de la clim).
- **Widget « Température d'une pièce »** (tableau de bord à widgets) :
  configurable sur n'importe quelle pièce ; affiche température, confort,
  humidité, tendance, pile et « hors ligne » si besoin.
- Pour le **séjour**, si aucun capteur Zigbee n'est mappé, Orion continue
  d'utiliser Netatmo. La page Air affiche en plus un panneau **Thermomètres
  Zigbee** (température, humidité, pile, fraîcheur du relevé par pièce) en
  complément de la station Netatmo et de son historique.

## 6. Calibration et fréquence de report

Dans Zigbee2MQTT → appareil → onglet **Settings (specific)** :

- `temperature_calibration` / `humidity_calibration` : décalage à ajouter aux
  valeurs mesurées (en °C / %).
- Onglet **Reporting** : ajuster les intervalles et seuils (température en
  centièmes de °C : `20` = 0,2 °C ; humidité en % : `100` = 1 %). Réveiller le
  capteur avec un **appui court** avant d'appliquer, puis un appui court pour
  valider. Sur le SNZB-02D, ne pas faire d'appui long (5 s) ici : cela remet
  l'appareil en mode appairage/réinitialise ses réglages.
- Les capteurs sont sur pile : l'écran du 02D se rafraîchit toutes les 5 s,
  mais Zigbee2MQTT ne reçoit une mesure que lorsque le seuil de variation est
  franchi ou à l'intervalle maximum.

## 7. Sauvegarde et mise à jour

Le dossier `deploy/zigbee/zigbee2mqtt-data/` contient la **clé réseau Zigbee**
et les appareils appairés. Sans lui, tout est à ré-appairer :

```bash
docker compose --profile zigbee stop zigbee2mqtt
tar czf zigbee-backup-$(date +%F).tgz -C deploy/zigbee zigbee2mqtt-data mosquitto-data
docker compose --profile zigbee start zigbee2mqtt
```

Mise à jour des images :

```bash
docker compose --profile zigbee pull
docker compose --profile zigbee up -d
```

## 8. Dépannage

- `docker compose --profile zigbee logs -f zigbee2mqtt` : cause immédiate.
- **Adapter introuvable / permission denied** : vérifier `ls -l
  /dev/serial/by-id/` et `ZIGBEE_SERIAL_PORT` dans `.env`. Le conteneur tourne
  en root et le device est mappé vers `/dev/ttyACM0`.
- **Capteur qui n'apparaît pas** : `Permit join` actif, appui 5 s sur le bouton,
  capteur proche du dongle, vérifier les logs Z2M.
- **Page 8080 inaccessible** : `ZIGBEE_FRONTEND_PORT` est peut-être déjà pris ;
  le changer dans `.env` (ex. `8090`) puis relancer le profil.
- **Capteur hors ligne dans Orion** : `/api/zigbee/sensors` expose le message
  d'erreur ; Orion conserve la dernière mesure et l'affiche « hors ligne ».
- **Sécurité** : ne jamais exposer les ports 8080 (frontend Z2M) ou 1883 sur
  Internet. Mosquitto est en anonyme à l'intérieur du réseau Docker et publié
  uniquement sur `127.0.0.1`.
