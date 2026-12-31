# Orion — Home Control Board

Dashboard domotique dark-mode/glassmorphism pensé pour une tablette tactile murale
(10-11", paysage), mais qui s'adapte aussi au téléphone et aux écrans de PC,
pilotant l'appartement **Le Domaine de Wallon - E36** et sa station météo
**Netatmo**.

## Affichage adaptatif

L'interface choisit automatiquement l'un des trois paliers suivants :

| Palier | Plage | Rendu |
| --- | --- | --- |
| Téléphone | `< 768 px` (ou hauteur `< 500 px`) | Une colonne, plan + widgets empilés, défilement vertical |
| Tablette portrait | `768 – 1023 px` | Plan pleine largeur + widgets sur deux colonnes |
| Tablette paysage / PC | `≥ 1024 px` en paysage | Tableau fixe : plan à gauche, widgets dans l'espace en « L » |

Sur PC, la scène occupe toute la largeur de l'écran (y compris les ultrawide) :
le plan est plafonné pour rester lisible, l'espace restant profite aux widgets,
et la grille gagne en hauteur (lignes de 10 à 16 px) sur les grands écrans.

**Taille de l'interface** : en mode tablette (largeur 768–1599 px, hors
téléphone), toute l'interface est agrandie par défaut à **110 %** pour rester
confortable à bout de bras. Réglages → Affichage permet de choisir Normal
(100 %), Grand (110 %) ou Très grand (120 %) ; le choix est persisté par
appareil (`useLayoutStore.uiScale`).

En mode tablette (1024–1599 px), les fiches latérales **Cave / TV / Clim**
occupent environ 41 % de la largeur visible (`.orion-side-sheet`) et leur
contenu est compacté (bloc 3D réduit, commandes TV/clim/wine cellar
réorganisées) pour tenir entièrement à l'écran **sans défilement vertical**.
Sur web/PC (≥ 1600 px), elles gardent leur largeur de 560 px et la mise en page
aérée ; sur téléphone, elles restent des feuilles montantes.

## Disposition des widgets

La disposition par défaut s'adapte à l'appareil :

- **Tablette (< 1600 px)** — mode confort : plan à gauche, colonne centrale
  (Vue d'ensemble, Climatisation, Air & climat), grande colonne Éclairage et
  bande basse (Alexa, Prises). Soit 6 widgets visibles sans défilement, avec
  des cartes plus grandes.
- **Web / PC (≥ 1600 px)** : plan à gauche, puis 12 widgets en trois colonnes
  (Vue d'ensemble / Éclairage / Scènes, Air / Prises / Historique / Météo /
  Programmations, Climatisation / Alexa / Commande rapide / Journal).

Les widgets retirés de ces dispositions (Journal, Programmations, Commande
rapide, Scènes, Historique, Météo, Qualité de l'air, État des connexions,
Température d'une pièce) restent disponibles dans le catalogue « Ajouter ».

- **Déplacer** : glisser un widget par sa poignée (les petits points à gauche du
  titre) sur un autre widget échange leurs places. La disposition est enregistrée
  immédiatement dans le `localStorage` de l'appareil.
- **Redimensionner** : poignée à droite (largeur) et bord inférieur (hauteur).
  Changer la largeur libère le widget de sa colonne, changer la hauteur fixe
  définitivement cette hauteur.
- **Écran trop petit** : les widgets du bas sont retirés dans cet ordre — journal
  des actions, programmations, commande rapide, température d'une pièce, scènes
  rapides — puis les suivants si nécessaire. Ils restent dans la disposition et
  réapparaissent sur un écran plus grand.
- **Réinitialiser** : bouton ↺ à côté de « Ajouter » pour revenir à la
  disposition par défaut.

Chaque appareil garde sa propre disposition (localStorage).

## Stack

- [React 19](https://react.dev/) + [Vite](https://vite.dev/)
- [Tailwind CSS v4](https://tailwindcss.com/)
- [Zustand](https://zustand-demo.pmnd.rs/) pour l'état global des équipements
- [Lucide React](https://lucide.dev/) pour les icônes
- Un petit serveur [Express](https://expressjs.com/) (`/server`) faisant office de
  proxy OAuth2 sécurisé vers l'API Netatmo, le bridge Hue, la clim Midea
  (LAN local), Tuya Cloud, Kasa, Yeelight, Alexa et la TV Philips (jointSPACE).

## Démarrage rapide (sans Netatmo)

```bash
npm install
npm run dev
```

L'application est servie sur `http://localhost:5173`. Sans configuration
Netatmo, elle fonctionne immédiatement avec des températures intérieure/extérieure
simulées (mode secours). Pour un rendu fidèle à la tablette murale, ouvrez la
page en plein écran sur un affichage ~1280×800 en orientation paysage.

```bash
npm run build    # build de production dans dist/
npm run preview  # prévisualisation du build
```

## Installer sur la tablette

La tablette murale (OnePlus Pad Lite) affiche Orion en plein écran depuis son
icône, sans barre d’adresse ni barre système :

1. Ouvrir Orion dans **Chrome** à l’adresse du serveur (HTTPS requis pour une
   vraie PWA).
2. Ouvrir le menu **⋮** de Chrome, puis choisir **« Ajouter à l’écran
   d’accueil »** (ou **« Installer l’application »**).
3. Confirmer, puis ouvrir **Orion** depuis l’icône ajoutée à l’écran d’accueil.

Le manifeste PWA déclare `display: fullscreen` (repli `standalone`) et
`orientation: landscape`. Android applique un facteur d’échelle ≈ 1,75 : le
viewport CSS utile est d’environ **1100 × 640 px**, et un peu moins tant que
l’application n’est pas lancée en plein écran.

## Déploiement Docker

Une image multi-stage compile le frontend Vite puis lance Express, qui sert à
la fois `/api/*` et les fichiers statiques de `dist/`.

Prérequis : un fichier `.env` (voir `.env.example`). Les tokens Netatmo / Alexa
sont persistés dans le volume Docker `orion-data`.

```bash
# Sur la machine hôte (NAS, mini-PC, etc.)
cd /srv/docker/orion   # ou le chemin de votre clone
cp .env.example .env   # puis renseigner les secrets
docker compose up -d --build
```

L’UI et l’API sont alors sur `http://<hôte>:4000` (variable `ORION_PORT` pour
changer le port publié). Santé : `GET /api/health`.

### Alexa sous Docker

Le login Amazon se fait sur un **PC**, pas dans le conteneur (la page de login
n'y est pas accessible). Depuis le dossier du projet **sur le PC** :

```bash
npm run alexa:auth
scp server/.alexa-cookie.json <utilisateur>@<hôte>:/tmp/alexa-cookie.json
```

Puis sur l'hôte Docker :

```bash
docker cp /tmp/alexa-cookie.json orion:/app/data/.alexa-cookie.json
rm /tmp/alexa-cookie.json
docker restart orion
```

Si Amazon est injoignable, Orion réessaie seul (30 s, puis jusqu'à 5 min entre
deux essais). Diagnostic : `GET /api/alexa/status` (`error`, `nextRetryAt`) et
`docker logs orion`. Ne refaire le login que si l'échec persiste.

Pour un serveur **Oracle Cloud / VPS distant**, avec Tailscale pour joindre les
appareils LAN et Caddy/Tailscale Serve pour l’accès sécurisé, voir
[`deploy/oracle/README.md`](deploy/oracle/README.md).

Pour la découverte LAN (Hue / Kasa / Yeelight), si le mode bridge ne suffit pas,
décommentez `network_mode: host` dans `compose.yaml` (Linux uniquement).

## Temps réel, programmations serveur, alertes et sauvegarde

### Temps réel (SSE) et repli polling

Le serveur expose un flux **Server-Sent Events** sur `GET /api/events`. Après
chaque mutation réussie (`PUT`/`POST`/`DELETE /api/*`), il diffuse un événement
`state` avec la ressource concernée (`hue`, `kasa`, `midea`, `matter`…) ; le
frontend resynchronise aussitôt la seule intégration concernée. Un événement
`state` avec `resource: "all"` (après une programmation serveur) recharge tout.

Quand le flux est connecté, les boucles `usePolling` ralentissent fortement
(×6) et ne servent plus que de filet de sécurité ; si le flux tombe, le polling
reprend sa cadence normale et `EventSource` se reconnecte automatiquement. Le
popover **Réseau** indique « Temps réel actif » ou « Mode polling ».

### Programmations exécutées côté serveur

Les programmations de `useScheduleStore` (scènes, lumières, prises, TV, clim…)
sont synchronisées vers `GET/PUT /api/schedules` et exécutées par le serveur
toutes les 20 s, **même tablette éteinte ou navigateur fermé**. Elles sont
persistées dans `ORION_DATA_DIR/.schedules.json` (volume Docker `orion-data`).

- Si le serveur est joignable, il devient la source de vérité : le
  programmateur local (`useScheduler`) se met en veille pour éviter les doubles
  envois. Hors ligne, le comportement local précédent est conservé.
- Le programme de chauffage optimisé Midea reste prioritaire : une
  programmation `clim-mobile` est ignorée tant qu'il est actif.
- `exit` propre : le fichier est réécrit à l'arrêt (SIGINT/SIGTERM).

### Notifications (écrans, ntfy / webhook)

Le serveur vérifie les alertes toutes les minutes, avec ou sans canal externe. Il
tient un journal (`.notifications-journal.json`, 7 jours) que la nouvelle interface
montre : cloche, bandeau et liste. Un bandeau s'efface après 10 s ; une urgence
(CO₂ critique) reste jusqu'à sa fermeture, s'affiche aussi en veille et peut être
reportée de 30 min (`POST /api/notifications/rappel`). Le journal du jour se lit sur
`GET /api/notifications/journal`.

Pour recevoir aussi les alertes hors d'Orion :

```dotenv
# ntfy (https://ntfy.sh) — topic privé conseillé
NOTIFY_NTFY_URL=https://ntfy.sh/orion-xxxxxxxx
NOTIFY_NTFY_TOKEN=

# Webhook générique : Discord ({ content }), Slack ({ text }) ou JSON Orion
NOTIFY_WEBHOOK_URL=https://discord.com/api/webhooks/...
```

Alertes couvertes : CO₂ élevé/critique, température intérieure élevée, station
Netatmo indisponible ou inactive, et surconsommation (dernier relevé de
puissance ≥ `NOTIFY_POWER_WARN_W`, 2500 W par défaut), appareil muet depuis
10 minutes (pont Hue, Yeelight, Kasa, Matter, clim Midea), démarrage, coupure ou
échec du programme de chauffage, pile d'un thermomètre Zigbee à 20 % ou moins
(rappel par semaine) et thermomètre sans nouvelles depuis 6 h. Les familles
« air », « appareil injoignable », « pile des thermomètres »,
« chauffage » et « surconsommation », et le calme de nuit (seulement les urgences, de
23 h à 7 h par défaut), se choisissent dans **Réglages** (`GET/PUT /api/notifications/reglages`,
persisté dans `.notifications-settings.json`).

Anti-spam : une alerte n'est renvoyée qu'après un délai de refroidissement
(15 min pour `critical`, 60 min pour `warning`, 4 h pour `info`) et l'état des
derniers envois est persisté dans `.notifications-state.json`. Test manuel :
`POST /api/notifications/test` (renvoie `{ ok, channels }`) ; sans canal
configuré, le test s'affiche seulement sur les écrans.

### Sauvegarde de configuration et mode absent

- **Réglages → Sauvegarde** : export/import d'un fichier JSON (dispositions,
  programmations, profil de confort, journal) et copie serveur via
  `GET/PUT/DELETE /api/config` (stockée dans `ORION_DATA_DIR/.orion-config.json`
  pour partager ou restaurer ses réglages entre appareils).
- **Mode absent** : bouton dans l'en-tête (et interrupteur dans les réglages
  téléphone) qui applique la scène « Départ » (lumières, TV, prises, clim) et
  affiche un bandeau sur l'accueil. Annulable via le toast.
- **Annuler** : chaque scène appliquée affiche un toast « Annuler » qui restaure
  les équipements dans leur état précédent et renvoie les commandes inverses.

### Tests E2E (Playwright)

```bash
npx playwright install chromium   # une seule fois (ou définir PLAYWRIGHT_CHANNEL=chrome)
npm run test:e2e
```

Les parcours couvrent la tablette (1280×800 tactile) et le téléphone
(390×844) en mode simulé : chargement sans débordement horizontal, navigation
entre les pages, scène + toast « Annuler », réglages/export, mode absent. Le
lanceur démarre Vite sur le port `5199` pour ne pas gêner un serveur de dev
ouvert sur `5173`. Sur Windows, si le binaire headless de Playwright est bloqué
par une stratégie de contrôle d'application, le Chrome installé est utilisé
(`PLAYWRIGHT_CHANNEL=chrome` par défaut).

## Connexion à Netatmo (température intérieure/extérieure réelle)

Le frontend ne parle jamais directement à l'API Netatmo (le `client_secret` ne
doit jamais être exposé dans un bundle navigateur). Un petit serveur Express
(`server/index.js`) gère l'authentification OAuth2 et expose une route unique,
sans secret, que le frontend interroge : `GET /api/netatmo`.

### 1. Créer une application Netatmo

Sur [dev.netatmo.com/apps](https://dev.netatmo.com/apps), créez une application
avec le scope `read_station` et déclarez cette redirect URI :

```
http://localhost:4300/callback
```

Récupérez le `client_id` et le `client_secret`.

### 2. Configurer les variables d'environnement

```bash
cp .env.example .env
```

Renseignez `NETATMO_CLIENT_ID` et `NETATMO_CLIENT_SECRET` dans `.env`.

### 3. Autoriser Orion (une seule fois)

```bash
npm run netatmo:auth
```

Le script ouvre un mini-serveur local, affiche une URL à ouvrir dans votre
navigateur pour vous connecter à votre compte Netatmo et autoriser l'app. Le
`refresh_token` obtenu est automatiquement sauvegardé dans
`server/.netatmo-token.json` (jamais commité — voir `.gitignore`). Ce fichier
est ensuite la source de vérité : Netatmo *fait tourner* le refresh_token à
chaque utilisation, le serveur le met donc à jour lui-même à chaque appel.

### 4. Lancer le frontend + le proxy ensemble

```bash
npm run dev
```

Ceci démarre Vite (`5173`) et le proxy Netatmo (`4000`, configurable via
`NETATMO_PROXY_PORT`) en parallèle. Vite redirige automatiquement les appels
`/api/*` vers le proxy (voir `vite.config.js`). `npm run dev:full` reste un
alias de `npm run dev` pour les scripts existants.

Vous pouvez aussi les lancer séparément :

```bash
npm run server   # proxy Netatmo/Hue/Tuya seul (http://localhost:4000)
npm run dev:ui   # frontend seul, sans API : les intégrations seront hors ligne
```

> Sans l'API, le proxy Vite répond **502** à tous les appels `/api/*`. Pour
> piloter la TV, la clim Midea, les prises, etc., lancez donc `npm run dev`
> (ou les deux commandes ci-dessus).

La pastille de services de l’en-tête indique l’état des intégrations (point vert
🟢 = données Netatmo réelles, gris = mode simulation) ; le popover « Réseau »
affiche le détail et un bouton « Réessayer ». En cas d’échec (identifiants
absents, token expiré, station hors ligne…), l’app retombe automatiquement sur
les valeurs simulées de `mockData.js` sans jamais planter. Le rafraîchissement
automatique a lieu toutes les 5 minutes (Netatmo ne met de toute façon à jour
ses capteurs que toutes les 5-10 minutes).

## Connexion à Vinora (nombre de bouteilles de la cave)

La fiche **Cave à vin** d'Orion affiche le nombre de bouteilles et de références
enregistrées dans l'app Vinora. Les données ne transitent que par un pont
serveur protégé par un jeton partagé, jamais exposé au navigateur.

1. Dans le `.env` de Vinora, renseigner un jeton d'au moins 32 caractères
   (par exemple `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`) :

   ```dotenv
   ORION_BRIDGE_TOKEN=le-jeton-partage
   ```

2. Dans le `.env` d'Orion, renseigner la même valeur et l'URL de Vinora :

   ```dotenv
   # Orion lancé hors Docker (serveur Vinora sur le port 3000 de la même machine)
   VINORA_API_URL=http://localhost:3000
   # Orion dans Docker : localhost = le conteneur ! Utiliser host.docker.internal
   # (compose.yaml mappe déjà host.docker.internal:host-gateway ; une URL
   # http://localhost:3000 est de toute façon réécrite automatiquement)
   # VINORA_API_URL=http://host.docker.internal:3000
   # En production (Vinora exposé derrière un domaine)
   # VINORA_API_URL=https://vinora.martylab.fr
   VINORA_API_TOKEN=le-jeton-partage
   ```

3. Redémarrer les deux serveurs. Orion expose `GET /api/vinora/summary`
   (`?refresh=1` ignore le cache de 30 s) ; Vinora répond sur
   `GET /api/integrations/orion/summary` uniquement avec
   `Authorization: Bearer <jeton>`.

   Pour diagnostiquer : `curl http://localhost:4000/api/vinora/summary` et
   `docker compose logs orion | Select-String vinora` (sous Linux :
   `docker compose logs orion | grep vinora`). Le serveur logge l'URL du pont
   au démarrage ; la fiche Cave distingue « non configuré », « jeton refusé »,
   « injoignable » et « délai dépassé ». Vérifier aussi que `ORION_BRIDGE_TOKEN`
   (Vinora) et `VINORA_API_TOKEN` (Orion) sont identiques et ≥ 32 caractères.

## Connexion à la clim Midea PortaSplit (LAN local)

La clim `clim-mobile` est pilotée **en local** via le protocole Midea V3 (TCP
port `6444`), sans passer par le cloud au quotidien. Comme pour Hue/Kasa, le
frontend appelle uniquement `/api/midea/*` ; le serveur parle directement à la
clim sur le réseau.

### 1. Trouver la clim sur le réseau

```bash
curl http://localhost:4000/api/midea/discover
```

Vous devez obtenir un objet avec `ip`, `port`, `id`, `sn` et `version: 3`.
Renseignez l'IP dans `.env` (idéalement avec un bail DHCP fixe sur le routeur) :

```bash
MIDEA_HOST=192.168.1.125
```

> Orion tourne dans Docker sur un NAS ? Le conteneur doit pouvoir joindre
> `MIDEA_HOST:6444` (bridge NAT classique : OK si le NAS est sur le même LAN).
> La découverte UDP broadcast n'est pas nécessaire au runtime : on cible l'IP
> directement.

### 2. Appairer une seule fois (token/key)

La clim V3 exige un couple **token/key** propre à l'appareil. Il s'obtient via
le compte de l'app **SmartHome / MSmartHome** :

```bash
MIDEA_ACCOUNT=ton-email@exemple.fr
MIDEA_PASSWORD=ton-mot-de-passe
MIDEA_REGION=DE        # DE = jeu d'identifiants cloud EUROPE (pas l'Allemagne)
MIDEA_APP=smarthome    # ou nethome / auto
```

> `MIDEA_REGION` ne correspond pas au pays choisi dans l'app (Paris/France).
> C'est la région technique du cloud : **DE pour l'Europe**, `US`, `KR`.
> `EU`, `FR`, `FRANCE` et `PARIS` sont acceptés comme alias et ramenés sur `DE`.

> Si le mot de passe contient des caractères spéciaux (`#`, espaces…), entourez-le
> de guillemets : `MIDEA_PASSWORD="mon#mot de passe"`.

> **Compte Google/Apple :** le cloud Midea n'accepte que le login
> email/mot de passe ; un compte créé via Google/Apple n'a souvent pas de mot de
> passe Midea. Deux solutions :
> 1. définir un mot de passe dans les paramètres du compte SmartHome, puis
>    vérifier en vous déconnectant/reconnectant avec email + mot de passe ;
> 2. créer un **second compte SmartHome avec email + mot de passe**, puis
>    partager la clim depuis le compte principal (Réglages de la clim →
>    Partager → QR code) et utiliser ce second compte dans `.env`.
>
> Une fois le token/key obtenu, le compte n'est plus utilisé : Orion parle
> uniquement en local.

Fermez l'app SmartHome, puis :

```bash
npm run midea:auth
```

Le script découvre la clim, se connecte au cloud, vérifie l'accès local et écrit
`server/.midea-token.json` (jamais commité). En Docker, exécutez-le **dans le
conteneur** pour que le fichier atterrisse dans le volume `orion-data` :

```bash
docker compose exec orion node server/get-midea-token.js
```

Vous pouvez ensuite retirer `MIDEA_PASSWORD` du `.env`. Si vous préférez ne pas
utiliser de fichier, récupérez `token` et `key` dans le JSON et collez-les dans
`.env` (`MIDEA_TOKEN` / `MIDEA_KEY`).

### 3. Vérifier

```bash
curl http://localhost:4000/api/midea/status     # état normalisé
curl http://localhost:4000/api/midea/device     # capacités, modes, vitesses
curl -X PUT http://localhost:4000/api/midea/control \
  -H "Content-Type: application/json" -d "{\"on\":true,\"targetTemp\":21,\"mode\":\"cool\"}"
```

L'état est resynchronisé toutes les 30 s. Une clim Midea n'accepte **qu'une
seule connexion locale à la fois** : si l'app SmartHome est ouverte, Orion peut
échouer temporairement. Le serveur libère la connexion après chaque requête (et
coupe au plus tard après `MIDEA_CONNECTION_TTL` secondes) pour laisser la place
à l'app.

Le code Tuya/DrPrepare reste présent en secours : pour réactiver l'ancienne
clim, repassez `tuyaId: true` et `mideaId: false` sur `clim-mobile` dans
`src/data/mockData.js`.

## Connexion à la clim DrPrepare (Tuya Cloud — secours)

Le thermostat (`ClimateControlWidget`) pilote la clim mobile via l'API Cloud
Tuya. Comme pour Netatmo/Hue, les secrets restent côté serveur ; le frontend
appelle uniquement `/api/tuya/*`.

### 1. Projet Cloud Tuya

1. Créez un projet sur [iot.tuya.com](https://iot.tuya.com/) (Cloud → Development).
2. Choisissez le data center **Central Europe** (ou celui de votre compte Smart Life).
3. Dans **Authorization Key**, récupérez **Access ID** et **Access Secret**.
4. Liez votre compte Smart Life / Tuya (onglet **Devices** → **Link Tuya App Account**)
   et vérifiez que la clim DrPrepare apparaît. Copiez son **Device ID**.
5. Activez les APIs nécessaires (au minimum *Device Status* / *Device Control*
   dans Cloud → API).

### 2. Variables d'environnement

Dans `.env` :

```bash
TUYA_ACCESS_ID=xxxxxxxx
TUYA_ACCESS_SECRET=xxxxxxxx
TUYA_DEVICE_ID=xxxxxxxx
TUYA_BASE_URL=https://openapi.tuyaeu.com
```

Régions : `tuyaeu.com` (EU), `tuyaus.com` (US), `tuyacn.com` (CN), `tuyain.com` (IN).

### 3. Vérifier le mapping des codes DP

Les clim Tuya utilisent des codes standard (`switch`, `temp_set`, `mode`,
`fan_speed_enum`…) mais certains firmwares DrPrepare divergent. Après
`npm run dev:full` :

```bash
curl http://localhost:4000/api/tuya/status   # état normalisé
curl http://localhost:4000/api/tuya/device   # détail + specification (codes DP)
```

Si les commandes échouent, surchargez les codes dans `.env` (`TUYA_DP_*`,
`TUYA_FAN_1/2/3`) d'après le champ `specification` renvoyé.

Correspondances Orion → Tuya :

| Orion | Tuya (défaut) |
|---|---|
| on | `switch` |
| targetTemp | `temp_set` |
| mode `cool` / `fan` / `dry` | `cold` / `wind` / `wet` |
| fanSpeed 1 / 2 / 3 | `low` / `mid` / `high` |

L'état de la clim est resynchronisé toutes les 30 s. Sans credentials Tuya,
l'UI reste en simulation locale (comme avant).

## Connexion aux prises TP-Link Kasa (LAN)

Les prises (`PlugControlWidget`, type `tplink`) sont pilotées en **local** via
le protocole Kasa (pas de cloud). Comme pour Hue, le frontend appelle uniquement
`/api/kasa/*` ; les IPs restent côté serveur.

### 1. Trouver l'IP de la prise

Avec `npm run dev:full` lancé, sur le même réseau Wi‑Fi que la prise :

```bash
curl http://localhost:4000/api/kasa/discover
```

Vous obtenez une liste `[{ host, alias, model }]`. Notez l'`host` de
« TP-Link Verres » (ou le nom donné dans l'app Kasa).

### 2. Variables d'environnement

Dans `.env` :

```bash
KASA_DEVICES=tplink-verres:192.168.1.50,tplink-clim:192.168.1.51
```

Plusieurs prises : `id1:ip1,id2:ip2`. L'`id` doit correspondre à la clé du
device dans `mockData.js` (ex. `tplink-verres`), avec `kasaId: true`.

> Réservez l'IP de chaque prise dans le routeur (bail DHCP fixe) : après une
> coupure de courant ou un redémarrage de la box, une prise peut changer d'IP et
> Orion la croira hors ligne. En cas de doute, `GET /api/kasa/probe?host=<ip>`
> teste une IP précise, et `GET /api/kasa/discover` rescane le LAN.

> `tplink-serveur` mesure le serveur qui fait tourner Orion. Elle est marquée
> `alwaysOn: true` : aucune vue, scène ou programmation ne peut la couper, et
> l'API répond 403 à une demande d'extinction.

### 3. Vérifier

```bash
curl http://localhost:4000/api/kasa/devices
curl -X PUT http://localhost:4000/api/kasa/devices/tplink-verres -H "Content-Type: application/json" -d "{\"on\":true}"
```

L'état (on/off + watts si le modèle a un emeter) est resynchronisé toutes les
30 s. Sans `KASA_DEVICES`, les prises restent en simulation locale.

### 4. Historique de consommation

Les prises HS110 enregistrent elles-mêmes leur consommation **jour par jour et
mois par mois**, même quand Orion est éteint. La page **Énergie** affiche cet
historique dans la carte « Historique du compteur », avec un sélecteur de prise
et trois vues : 7 derniers jours, total du mois (détail jour par jour) et
**12 derniers mois** (kWh et coût en €, avec le cumul). En vue agrégée, les
barres des 7 derniers jours sont **empilées et colorées par prise** (couleur de
l'appareil) ; un clic sur une barre affiche le détail du jour et la répartition
par prise.

```bash
curl http://localhost:4000/api/kasa/devices/tplink-clim/history
```

La réponse contient `days: [{ date, kwh }]`, `months: [{ month, kwh }]`
(les 12 derniers mois, année précédente incluse), `todayKwh` et `monthKwh`.
L'agrégat `GET /api/kasa/history` ajoute `series: [{ id, days, months }]`, le
détail par prise utilisé pour empiler et colorer les barres.

### 5. Page Énergie : widgets et prédiction

Les quatre blocs (**Puissance mesurée**, **Par prise**, **Historique du
compteur**, **Par pièce**) utilisent le **même moteur de widgets que la page
Maison** :

- auto-pack dans une grille pleine largeur ;
- redimensionnement par les **poignées droite / bas** ;
- disposition sauvegardée dans le navigateur (`localStorage`,
  `orion-energy-layout-v2`) ;
- bouton ↺ dans l’en-tête de la page pour **réinitialiser** la disposition ;
- sur mobile, les cartes s’empilent comme sur la page Maison.

#### Historique de puissance (courbe)

La somme des prises Kasa est relevée **côté serveur toutes les 30 s** et
persistée dans `ORION_DATA_DIR` (`/app/data/.energy-samples.json` sur le volume
Docker `orion-data`). La page Énergie lit `GET /api/energy/samples` et fusionne
ces relevés avec la copie locale (`localStorage`) :

- la courbe continue de se remplir **même si aucun navigateur n’est ouvert** ;
- un `docker compose up -d --build` ne remet plus l’historique à zéro : le
  volume survit, et la courte coupure du conteneur (< 5 min) ne crée pas de
  trou visible ;
- les périodes où Orion est **complètement arrêté plus de 5 min** restent des
  trous : impossible de les reconstruire, les prises Kasa ne stockent que des
  totaux **jour/mois**. Ils sont hachurés en jaune sur la courbe, et le
  pourcentage réellement mesuré s’affiche à côté de « historique depuis … ».

L’historique calcule aussi :

- la **moyenne journalière** calculée sur les jours **terminés** (ou sur le
  mois précédent si le mois vient de commencer) ;
- une **prévision de facture mensuelle** : consommation réelle + moyenne
  journalière × (reste de la journée en cours + jours restants), recalculée
  automatiquement (rafraîchissement toutes les 30 min et à chaque changement
  de jour).

Les prises hors ligne sont grisées et exclues des totaux ; elles restent
visibles dans le sélecteur d’historique avec la mention « Indisponible ».

#### Estimation de la consommation du logement

La tuile **Total estimé** et la carte **Par pièce** additionnent trois postes :

- la puissance **réellement mesurée** par les prises Kasa allumées (bleu) ;
- la puissance **estimée** des équipements non instrumentés (jaune) :
  lumières Hue / Hue Play / Yeelight (puissance nominale × luminosité quand
  elles sont allumées) et Alexas (3 W de veille chacune, alimentées 24 h/24) ;
- un **socle** fixe de 70 W : frigo, box internet/TV, veilles et chargeurs.

Les valeurs nominales sont regroupées dans `src/data/energy.js`
(`ESTIMATED_DEVICE_W`, `ALEXA_IDLE_W`, `BASE_LOAD_W`) et peuvent être ajustées.
Le **chauffage, l’eau chaude et les appareils non suivis** (four, lave-linge,
TV allumée…) sont exclus : c’est un ordre de grandeur, pas une mesure. Une
prise Kasa supplémentaire remplace l’estimation par une mesure réelle pour les
appareils qu’elle alimente.

> Les appareils **Tapo** et certains firmwares Kasa récents (protocole KLAP
> authentifié) ne sont pas supportés par `tplink-smarthome-api`. Les classiques
> HS1xx / KP1xx fonctionnent en général sans compte.

## Connexion aux appareils Matter (local)

Prise murale Sonoff `WS01TPE-E` (Type E), interrupteurs `Orb-MW1` / `Orb-MW2`
(`MINI-2GS-E`)… : Orion est **contrôleur Matter**, donc tout passe en local
(protocole Matter over WiFi, sans cloud). Le serveur Node sert de passerelle
WebSocket vers le serveur Matter (paquet npm `matter-server`, même API que `python-matter-server`).

> Prérequis matériel : ces Sonoff **exigent un fil neutre** au boîtier, et le
> WiFi doit être en **2,4 GHz**. Matter s'appuie sur IPv6 + mDNS : le PC qui
> héberge Orion et les appareils doivent être sur le même réseau (pas de VLAN
> séparé, pare-feu Windows ouvert pour mDNS).

> **Orion hébergé à distance (OCI/VPS)** : Matter ne se route pas. Garde
> `matter-server` sur une box à la maison et connecte Orion au tunnel :
> `MATTER_SERVER_URL=ws://<ip-tailscale-box>:5580/ws`. Guide complet :
> [`deploy/home-box/README.md`](deploy/home-box/README.md).

### 1. Lancer le serveur Matter

```bash
npm run matter:server        # npx matter-server → ws://127.0.0.1:5580/ws
```

`python-matter-server` convient aussi (`MATTER_SERVER_URL` pour changer l'URL).
Le commissioning BLE nécessite un adaptateur Bluetooth sur la machine.

### 2. Appairer un appareil

`code` = code du QR Sonoff, ou code manuel à 11 chiffres. `ssid` / `password`
servent au commissioning BLE d'un appareil neuf (sinon `MATTER_WIFI_SSID` /
`MATTER_WIFI_PASSWORD` du `.env`) :

```bash
curl -X POST http://localhost:4000/api/matter/commission \
  -H "Content-Type: application/json" \
  -d '{"code":"2025-123-4567","ssid":"MonWifi","password":"secret"}'
```

### 3. Mapper les nœuds

```bash
curl http://localhost:4000/api/matter/nodes   # liste { nodeId, name, channels, watts… }
```

Puis dans `.env` :

```dotenv
MATTER_DEVICES=matter-prise:12,matter-salon:14
```

Ajouter `matterId: true` sur l'équipement correspondant dans `src/data/mockData.js`
(voir l'exemple commenté). Polling 30 s, comme les prises Kasa.

### 4. Partager avec Alexa (multi-admin)

L'appareil peut rester dans Alexa **en même temps** que dans Orion :

```bash
curl -X POST http://localhost:4000/api/matter/devices/matter-prise/pairing-window
# → { "code": "12345678901", "timeout": 900 }
```

Puis dans l'app Alexa : **Appareil → Autres assistants et applis → Add Another**
et saisir le code (valable 15 min).

### Limites connues

- `Orb-MW1` : **10 A**, un seul canal. `MINI-2GS-E` : 10 A par canal, **16 A total**.
- Les réglages avancés (mode inching, relais détachable, Power-on state) ne sont
  pas exposés par Matter : ils restent dans l'app eWeLink.
- La puissance/énergie n'est disponible que si le firmware expose les clusters
  `ElectricalPowerMeasurement` / `ElectricalEnergyMeasurement` (vérifier via
  `/api/matter/nodes` : `watts` / `energyKwh` non nuls).

## Connexion aux têtes thermostatiques (Zigbee / Zigbee2MQTT)

Les têtes SONOFF `TRVZB` sont **Zigbee 3.0** : elles ne parlent pas Matter.
Orion ne les voit pas directement — Zigbee2MQTT fait le pont radio et publie
l'état sur MQTT, Orion s'y abonne.

> Prérequis : un **dongle Zigbee** (ZBDongle-E, ~25 €) sur la box maison, plus
> Mosquitto et Zigbee2MQTT. Voir [`deploy/home-box/README.md`](deploy/home-box/README.md)
> §4bis. Sans dongle, les têtes ne peuvent être contrôlées que par un hub
> propriétaire (ZBBridge, iHost, Echo avec radio Zigbee) — et Orion serait alors
> aveugle : pas de consigne, pas de piles, pas de planning.
>
> **Orion hébergé sur le même serveur Debian que le dongle** : utiliser le stack
> local `docker compose --profile zigbee up -d` (Mosquitto + Zigbee2MQTT dans le
> `compose.yaml` racine), détaillé dans [`deploy/zigbee/README.md`](deploy/zigbee/README.md).

### 1. Mapper les têtes

```dotenv
# .env
MQTT_URL=mqtt://100.x.y.z:1883          # broker de la box, via Tailscale
ZIGBEE_DEVICES=trv-chambre1:trv_chambre1,trv-chambre2:trv_chambre2
```

`trv_chambre1` est le « friendly name » de l'appareil dans Zigbee2MQTT (topic
`zigbee2mqtt/trv_chambre1`). Puis `zigbeeId: true` sur l'équipement dans
`src/data/mockData.js`.

### 2. Ce qui est pilotable

| Commande | Effet |
|---|---|
| `{ "on": true }` | `system_mode: heat` (le programme embarqué reprend la main) |
| `{ "targetTemp": 20.5 }` | consigne, pas de 0,5 °C, bornée 4–35 °C |
| `{ "mode": "off" }` | hors gel / arrêt |
| `{ "childLock": true }` | verrouillage des boutons |
| `{ "openWindow": false }` | désactive la détection de fenêtre locale |

Tout passe par `PUT /api/zigbee/devices/<id>` ; l'état revient normalisé
(`targetTemp`, `currentTemp`, `battery`, `valveOpening`, `runningState`).

### 3. Corriger le biais du radiateur

La sonde d'une tête est collée au radiateur : elle lit souvent 1 à 3 °C de trop.
On pousse donc la température d'une sonde de pièce dans la valve :

```bash
curl -X PUT http://127.0.0.1:4000/api/zigbee/devices/trv-chambre1/external-temperature \
  -H "Content-Type: application/json" -d '{"temperature": 19.5}'
```

La valve bascule sur `remote_temperature` et régule sur cette valeur. La
température Netatmo intérieure peut servir de source, mais **le push doit être
répété** (toutes les 30 min) : certains firmwares rebasculent sur la sonde
interne, et Zigbee2MQTT ne fait pas la synchronisation à ta place.

### Limites connues

- 3× AA par tête, ~1 saison (alcalines, NiMH déconseillées).
- Le firmware **1.4.4+** ajoute la régulation PID (`smart_temperature_control`) ;
  en dessous, la valve est en tout-ou-rien et dépasse la consigne.
- Moteur audible en phase de réglage — à éviter juste à côté d'un lit.
- Portée Zigbee : une prise Zigbee sur secteur (~10 €) sert de répéteur si la
  box est loin des chambres.

### Thermomètres Zigbee (SNZB-02D / SNZB-02P)

Les thermomètres/hygromètres Zigbee sont lus via le même pont
Zigbee2MQTT/Mosquitto. Dans `.env`, les mapper par **pièce Orion** :

```dotenv
# ZIGBEE_SENSORS=<pièce>:<friendly name Z2M>,…
ZIGBEE_SENSORS=sejour:capteur_sejour,chambre1:capteur_chambre1
```

Ils alimentent les tuiles des pièces, l'en-tête de la page Pièces et le widget
« Température d'une pièce » (température, humidité, pile, tendance). La page
Air affiche aussi un panneau **Thermomètres Zigbee** par pièce en complément de
la station Netatmo. Au séjour, Netatmo reste utilisé si aucun capteur Zigbee
n'est mappé. Détails d'appairage et de calibration :
[`deploy/zigbee/README.md`](deploy/zigbee/README.md).

## Connexion à la TV Philips (jointSPACE local)

La TV (`65OLED760/12` ou modèle Philips compatible jointSPACE) est pilotée en
**local**, sans cloud, via l'API jointSPACE v6 (HTTPS `1926`, repli HTTP `1925`).
Orion expose uniquement `/api/tv/*` ; les identifiants restent côté serveur.

### 1. Activer le réseau et Wake-on-LAN

Dans les réglages de la TV :

- **Accueil → Réglages → Sans fil et réseaux → Wired or Wi-Fi → Switch On with
  Wi-Fi (WoWLAN) → On** (ou **Switch On with LAN** si la TV est en Ethernet).
- Si l'option existe : **Réglages → Système → Mode veille → Rapide** (le mode
  Éco coupe la veille réseau et empêche le réveil).

Sans ces options, la TV s'éteint correctement via Orion mais ne peut pas être
rallumée à froid. Orion affiche un message explicite si le réveil échoue.

### 2. Appairer la TV (une seule fois)

TV allumée, sur le même LAN que la machine Orion :

```bash
npm run tv:auth
```

Le script détecte la TV, déclenche l'affichage d'un **code PIN à 4 chiffres** à
l'écran, puis enregistre les identifiants dans
`server/.philips-tv-token.json` (jamais commité ; `ORION_DATA_DIR` en Docker).

Variables optionnelles dans `.env` :

```bash
# Obligatoire : adresse IP fixe de la TV (bail DHCP réservé conseillé).
PHILIPS_TV_HOST=192.168.1.50
# Pour l'allumage à froid (Wake-on-LAN), sinon récupérée via ARP.
PHILIPS_TV_MAC=aa:bb:cc:dd:ee:ff
# PHILIPS_TV_PORT=1926
# PHILIPS_TV_SCHEME=https
# Titan OS : seul le port Cast indique fiablement si la TV est allumée.
# PHILIPS_TV_CAST_PORT=8009
# Espacement des requêtes (ms) pour ne pas bloquer JointSpace. 0 = désactivé.
# PHILIPS_TV_REQUEST_GAP_MS=500
```

Sans `PHILIPS_TV_HOST`, Orion affiche un message explicite : renseigne
l'adresse IP de la TV dans `.env` (ou via l'appairage, qui la mémorise).

> **TV Philips Titan OS (2024+)** : `screenstate`/`powerstate` peuvent mentir
> (« Off » écran allumé, « On » en veille). Orion sonde donc le port Cast
> `8009` : il ferme ~11 s après la mise en veille et ouvre 15–30 s après le
> réveil. Laisse Chromecast activé sur la TV. Si tu le désactives, mets
> `PHILIPS_TV_CAST_PORT=0` : l'état retombera sur l'API, moins fiable.

L'appairage peut aussi se faire **depuis Orion** : ouvrir la TV sur le plan →
« Appairer la TV » → saisir le PIN affiché à l'écran.

En Docker, exécutez l'appairage **dans le conteneur** pour que le fichier
atterrisse dans le volume `orion-data` :

```bash
docker compose exec orion node server/philips-tv-auth.js
```

### 3. Vérifier

```bash
curl http://localhost:4000/api/tv/status
curl -X POST http://localhost:4000/api/tv/key -H "Content-Type: application/json" -d "{\"key\":\"VolumeUp\"}"
curl -X PUT http://localhost:4000/api/tv/power -H "Content-Type: application/json" -d "{\"on\":false}"
```

Dans Orion, la TV du plan (séjour) devient cliquable et ouvre un panneau de
contrôle : marche/veille, volume/mute, D-pad, sources, Ambilight (marche/arrêt,
suivi vidéo ou couleur fixe) et saisie de texte.

> **Limites selon le firmware** : les TV Philips récentes (plateforme Linux /
> Titan OS) n'exposent pas toujours la liste d'applications ni le changement de
> source par intent. Orion détecte les capacités annoncées par la TV et masque
> les sections correspondantes. Les touches, le volume, l'état et l'Ambilight
> restent disponibles. L'allumage à froid dépend du Wake-on-LAN.

## Structure du projet

```
server/
  index.js                       Point d'entrée Express (routes enregistrées par routes/index.js)
  routes/                        Modules de routes : sensors, hue, tv, climate, kasa, energy, yeelight, alexa, matter, zigbee, schedules, config
  events.js                      Hub SSE (/api/events) + diffusion des mutations
  schedules.js / scheduleCore.js Programmations générales côté serveur + fonctions pures
  deviceActions.js / hueState.js Exécution des scènes et équipements côté serveur
  notificationDispatcher.js / notificationCore.js  Alertes hors écran (ntfy / webhook)
  journalAlertes.js / journalAlertesCore.js        Journal des alertes, rappel, calme de nuit
  configStore.js                 Sauvegarde serveur de configuration (/api/config)
  energyHistory.js               Relevés de puissance (30 s) persistés sur disque pour la page Énergie
  netatmoClient.js                OAuth2 (refresh token) + appel getstationsdata
  tokenStore.js                   Cache disque du token (rotation refresh_token)
  get-refresh-token.js            Script d'autorisation OAuth (npm run netatmo:auth)
  hueClient.js                    Bridge Philips Hue local
  mideaClient.js                  Clim Midea PortaSplit locale (TCP 6444, token/key)
  get-midea-token.js              Appairage one-shot Midea (npm run midea:auth)
  tuyaClient.js                   Tuya Cloud OpenAPI (HMAC) — clim DrPrepare (secours)
  kasaClient.js                   TP-Link Kasa local (prises)
  matterClient.js                 Contrôleur Matter (serveur Matter, WS JSON-RPC)
  zigbeeClient.js                 Têtes thermostatiques Zigbee (Zigbee2MQTT via MQTT)
  philipsTvClient.js              TV Philips locale (jointSPACE v6, digest + PIN, WoL)
  philips-tv-auth.js              Appairage one-shot TV (npm run tv:auth)

src/
  App.jsx                        Layout principal (grille 70/30 + header) + polling Netatmo/Tuya/Kasa
  index.css                      Thème Tailwind, polices, animations de halo
  data/
    mockData.js                  Plan des pièces (E36), équipements simulés, scènes, météo secours
    energyWidgets.js             Types/miniatures des 4 cartes de la page Énergie
  services/
    netatmoApi.js                Client fetch('/api/netatmo') côté frontend
    hueApi.js                    Client Hue (/api/hue)
    mideaApi.js                  Client clim Midea (/api/midea)
    tuyaApi.js                   Client clim Tuya (/api/tuya)
    kasaApi.js                   Client prises Kasa (/api/kasa)
    matterApi.js                 Client appareils Matter (/api/matter)
    zigbeeApi.js                 Client têtes Zigbee (/api/zigbee)
    tvApi.js                     Client TV Philips (/api/tv)
  store/
    useOrionStore.js             Store Zustand : équipements, Netatmo, Tuya, Kasa, TV, actions
    useEnergyStore.js            Historique de puissance (fusion serveur + localStorage)
    useEnergyLayoutStore.js      Disposition persistée des cartes de la page Énergie
  components/
    AppHeader.jsx                En-tête commun : logo, navigation, services, horloge, réglages
    FloorPlanSVG.jsx              Plan 2D SVG interactif de l'appartement (pivoté paysage)
    DeviceShapes.jsx              Pictogrammes SVG (rond, triangle, losange, ruban, TV statique)
    SidePanel.jsx                 Panneau contextuel droit (30%)
    ClimateControlWidget.jsx      Thermostat circulaire (slider arc) — Clim Midea (Tuya en secours)
    PlugControlWidget.jsx         Cartes prises TP-Link Kasa (ON/OFF + Watts)
    EnergyPage.jsx                Page Énergie : stats + grille de widgets
    EnergyGrid.jsx                Auto-pack des 4 cartes Énergie (moteur Maison)
    KasaHistory.jsx               Historique 7 j / mois, moyenne et prédiction de facture
    energy/                       Corps des cartes Énergie (courbe, prises, historique, pièces)
    LightControlWidget.jsx        Variateur + couleur/Kelvin (Hue, Hue Play, Yeelight)
    AssistantWidget.jsx           Contrôle rapide des assistants Alexa
    TvControlWidget.jsx           Panneau TV Philips (power, volume, D-pad, Ambilight)
    SceneBar.jsx                  Scènes globales 1-tap (Cinéma, Nuit, Départ, Réveil)
```

## Plan de l'appartement

Le plan SVG (`viewBox="0 0 780 700"`) reproduit la topologie du plan
préliminaire de réservation E36 fourni par le bailleur — balcon en saillie
côté séjour, cuisine/entrée/rangement/WC au centre, chambre 2 avec coin
bureau, chambre 1 et salle de bain — pivotée à 90° pour occuper au mieux un
écran tablette au format paysage. Chaque équipement est positionné en
coordonnées absolues sur ce repère et expose une zone tactile élargie
(invisible) autour de son icône visible, pour rester confortable au doigt.

### Légende des formes

| Forme | Couleur | Équipement |
|---|---|---|
| 🟠 Rond | orange / vert | Philips Hue (Lumière Salon, Salle à manger, Chambre, Bureau) |
| 🔴 Rond | bordeaux | Philips Hue Play (TV, Bureau) |
| 🔺 Triangle | ambre / violet / vert | Prises TP-Link (Verres, PC) et climatisation Midea PortaSplit (Clim) |
| 🔷 Losange | coloré par pièce | Assistant Amazon Alexa (Salon, Cuisine, Chambre, SDB, Bureau) |
| 🟦 Trait | RGB dynamique | Ruban Yeelight (LED TV, LED Salon) |

Un halo lumineux (`drop-shadow`) s'active dynamiquement sur chaque icône
lorsque l'équipement correspondant est allumé, avec une couleur reflétant son
état (couleur RGB, température Kelvin, etc.). Le triangle "Clim" ouvre le
thermostat circulaire complet (`ClimateControlWidget`) au lieu d'une simple
prise ON/OFF.

## État global (`useOrionStore`)

Le store centralise :

- `devices` — dictionnaire de tous les équipements (on/off, brightness,
  couleur/kelvin, watts, température cible/courante, mode, vitesse de
  ventilation…) ;
- `selectedDeviceId` — équipement actuellement sélectionné sur le plan, qui
  bascule le panneau droit en mode contextuel (thermostat, prise, lumière ou
  assistant) ;
- `netatmo` — dernières données de la station météo (température/humidité
  intérieure et extérieure, statut de connexion) et l'action `syncNetatmo()` ;
- `rooms` / `scenes` — définition statique des pièces et des scènes globales ;
- des actions dédiées (`toggleDevice`, `setBrightness`, `setColor`,
  `setTargetTemp`, `applyScene`, …) et des sélecteurs dérivés
  (`getTotalWatts`, `getSalonTemp`, `getDevicesByRoom`).

Les équipements domotiques restent simulés dans `src/data/mockData.js` afin de
pouvoir tester l'interface immédiatement, sans matériel connecté ; les
températures intérieure/extérieure peuvent être branchées sur Netatmo, la clim
Midea PortaSplit en LAN (`mideaId: true` + `MIDEA_*`), la clim DrPrepare en
secours sur Tuya Cloud (`tuyaId: true` + `TUYA_*`), et les prises sur Kasa
local (`kasaId: true` + `KASA_DEVICES`).
