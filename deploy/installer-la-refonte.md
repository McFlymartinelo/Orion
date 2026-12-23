# Installer la nouvelle interface

À lancer sur la machine où tourne Orion, dans le dossier du projet, une fois la
branche `refonte` envoyée sur GitHub.

> **Le redémarrage peut agir sur la clim.** Si le programme de chauffage est
> activé, le serveur rejoue l'étape en cours : il allume, règle ou coupe la clim
> selon l'heure.

Selon l'installation, `COMPOSE` vaut :

```bash
COMPOSE="docker compose"                                    # à la maison, ou Tailscale Serve
COMPOSE="docker compose -f deploy/oracle/compose.yaml"      # serveur Oracle avec Caddy
```

## 1. Sauvegarder

Sur la tablette, dans l'interface actuelle : **Réglages → Sauvegarde → Exporter**.
Puis sur la machine (ce dossier contient des jetons d'accès, à garder privé) :

```bash
git status --short          # doit être vide
git branch --show-current   # à noter pour revenir en arrière
mkdir -m 700 ~/orion-avant-refonte
docker cp orion:/app/data ~/orion-avant-refonte/
```

## 2. Installer

```bash
git fetch origin
git switch refonte
$COMPOSE up -d --build
```

## 3. Vérifier

```bash
docker ps --filter name=orion       # « healthy » au bout d'une minute
curl http://127.0.0.1:4000/api/health   # sauf avec Caddy : ouvrir l'adresse d'Orion
docker logs --tail 40 orion
```

Sur chaque appareil, fermer complètement Orion puis le rouvrir, deux fois si
l'ancienne interface apparaît encore.

## Revenir en arrière

Pour l'affichage seul : **Réglages → Nouvelle interface**, sur l'appareil concerné.

Pour tout le programme (remplacer `main` par la branche notée plus haut) :

```bash
git switch main
$COMPOSE up -d --build
```

La disposition des widgets de l'ancienne interface revient alors à celle
d'origine : réimporter le fichier exporté à l'étape 1.

## Recevoir les alertes sur le téléphone

Installer l'application ntfy, s'abonner à un sujet au nom impossible à deviner,
puis renseigner dans `.env` et relancer `$COMPOSE up -d` :

```dotenv
NOTIFY_NTFY_URL=https://ntfy.sh/<sujet-privé>
```

Orion → Alertes → **Envoyer un test** confirme que tout est relié.
