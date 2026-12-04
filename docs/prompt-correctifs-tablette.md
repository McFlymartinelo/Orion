# Prompt — correctifs tablette (OnePlus Pad Lite) + en-tête unifié

Prompt autonome, à donner tel quel à une IA de code ouverte dans le dossier `orion/`.

---

```text
## Contexte
Orion est un tableau de bord domotique React 19 + Vite 8 + Tailwind CSS v4 + Zustand, en JavaScript (JSX,
pas de TypeScript). Cible principale : une tablette murale OnePlus Pad Lite (11", 1920×1200 physiques).
Sur cette tablette, Android applique un facteur d'échelle ≈ 1,75 : le viewport CSS réel est d'environ
**1100 × 640 px** (et un peu moins tant que l'app n'est pas en plein écran). Les écrans actuels ont été
conçus pour 1280×800 et cassent à cette taille.

Fichiers concernés :
- `src/App.jsx` : choisit l'en-tête et la page (`page` = 'home' | 'rooms' | 'energy', `homeMode`).
- `src/components/home/HomeHeaderSummary.jsx` : contient À LA FOIS le nouvel en-tête (logo, navigation
  segmentée, état des services, heure, réglages) ET le résumé (« Bonsoir — … » + phrase).
- `src/components/Header.jsx` et `src/components/mockup/MockupHeader.jsx` : ANCIEN en-tête, encore affiché
  sur Pièces et Énergie.
- `src/components/home/HomeScreen.jsx`, `RoomTiles.jsx`, `SceneBar.jsx`, `QuickClimate.jsx`, `QuickPower.jsx`.
- `src/components/RoomsPage.jsx`, `src/components/rooms/LightCard.jsx`, `LightTuner.jsx`, `VerticalSlider.jsx`,
  `RoomNav.jsx`, `RoomClimateCard.jsx`, `RoomAlexaCard.jsx`, `RoomPlugsCard.jsx`.
- `src/components/EnergyPage.jsx`.
- `src/index.css` : classes `.orion-home-aside`, `.orion-home-rooms`, `.orion-home-quick`.

## Règles de travail
- Si `graphify-out/graph.json` existe, utilise `graphify query` avant de parcourir le code ; sinon lis
  uniquement les fichiers listés ci-dessus.
- Annonce ton plan en 2-3 puces avant de modifier plusieurs fichiers. Modifications ciblées, pas de
  réécriture complète.
- Aucune nouvelle dépendance. Ne touche pas à `.env` ni aux fichiers de tokens du serveur.
- Textes en français. Cibles tactiles ≥ 44×44 px. JSDoc sur les fonctions exportées.

## Tâche 1 — Un seul en-tête pour toutes les pages
Aujourd'hui l'accueil affiche le nouvel en-tête (logo carré violet + « ORION » en Orbitron, navigation
segmentée, pastille « N services hors ligne », heure, réglages), mais Pièces et Énergie affichent l'ancien
(logo dégradé bleu, « HOME AUTOMATION », « MAISON EN LIGNE »). Il faut le même partout.
1. Extrais la partie en-tête de `HomeHeaderSummary.jsx` dans un composant `src/components/AppHeader.jsx`
   (logo, `NavSegmented`, pastille services + popover réseau, horloge, menu réglages). `HomeHeaderSummary`
   ne garde que le résumé (titre + phrase).
2. Dans `App.jsx`, affiche `AppHeader` au-dessus de TOUTES les pages (accueil simplifié, accueil widgets,
   Pièces, Énergie), hors téléphone (qui garde sa barre de navigation en bas). L'onglet actif de la
   navigation suit `page`.
3. Supprime l'usage de `Header.jsx` et `MockupHeader.jsx`. Si plus aucun fichier ne les importe
   (vérifie avec une recherche), supprime-les, ainsi que le code mort qui n'était utilisé que par eux.
4. Le choix du thème (Classique / Maquette) dans les réglages ne doit plus changer l'en-tête.

## Tâche 2 — Accueil : tout doit tenir à 1100×640 sans chevauchement
Bug constaté : avec 8 pièces, la grille des tuiles (`auto-rows-[minmax(84px,1fr)]`) déborde de sa zone et
passe PAR-DESSUS les cartes Climatisation / Puissance (hauteur fixe 124 px).
1. La zone des pièces ne doit jamais dépasser sa place : `overflow-hidden` sur la section et, si les
   tuiles ne tiennent pas, défilement vertical interne discret (`orion-scroll`), jamais de chevauchement.
2. Tuiles compactes quand la hauteur d'écran est < 760 px (`@media (max-height: 760px)`) : hauteur
   minimale 60 px, nom + état sur une ligne (« Séjour · 7/9 allumées »), pastille d'état alignée à droite
   du nom.
3. Cartes Clim / Puissance : hauteur 96 px sous 760 px de haut (au lieu de 124).
4. Résumé : supprime la répétition. Si le titre dit déjà « 13 lumières allumées », la phrase ne le répète
   pas (elle commence au segment suivant : « 527 W consommés · Clim en marche · 7° dehors »).
5. Scènes : description limitée à UNE ligne (`truncate`) ; sous 760 px de haut, masque la description et
   réduis la hauteur des boutons à 48 px.
6. Rendu Blender : l'image doit couvrir tout le panneau (`object-fit: cover`), sans bande plus claire
   en bas ni en haut.

## Tâche 3 — Page Pièces : défilement, curseur, lampes hors ligne
Bugs constatés à 1100×640 :
- Le contenu central fait ~740 px pour ~556 px disponibles et `lg:overflow-y-hidden` dans `RoomsPage.jsx`
  empêche de défiler : les cartes Climatisation / Alexa / Prises sont coupées. La liste des pièces à
  gauche est coupée aussi.
- Le curseur vertical a une hauteur fixe de 250 px ; dans un panneau plus petit il déborde et recouvre
  le nom de la lampe et les préréglages.
- Une lampe hors ligne reste réglable : le curseur affiche 60 % en couleur et « Allumer la lampe » est actif.
Corrections :
1. Colonne centrale : autorise le défilement vertical (`overflow-y-auto`, `overscroll-contain`) à toutes
   les tailles ; l'en-tête de la pièce peut rester fixe en haut (`sticky top-0` avec fond opaque).
   Colonne de gauche (`RoomNav`) : défilement interne, et boutons de pièce plus compacts sous 760 px de
   haut (48 px, état sur la même ligne que le nom).
2. `VerticalSlider` : hauteur fluide. Remplace `h-[250px]` par une hauteur qui suit le conteneur
   (`h-full`, `min-h-[140px]`, `max-h-[250px]`), et dans `LightTuner` le conteneur du curseur doit être
   `flex-1 min-h-0` SANS débordement (`overflow-hidden`). Rien ne doit jamais se superposer au titre ou
   aux préréglages. Sous 760 px de haut, affiche les préréglages en 3 boutons côte à côte (une ligne) au
   lieu de 3 lignes.
3. Lampe hors ligne ou en synchronisation (`device.offline` / `device.pending`) :
   - `VerticalSlider` reçoit `disabled` et affiche une jauge vide grise (pas la dernière valeur connue) ;
   - préréglages et couleurs désactivés (`disabled`, opacité 50 %) ;
   - le bouton du bas devient un message non cliquable « Lampe injoignable · Réessayer » qui relance la
     synchronisation de son service (utilise l'action de sync existante du store).
4. Cartes lampe (`LightCard`) :
   - grille 3 colonnes entre 1024 et 1280 px de large, 4 au-delà ;
   - nom sur 2 lignes maximum (`line-clamp-2`) au lieu d'être tronqué sur une ;
   - pastille : contour gris (`border-2 border-[#5b5580]`, fond transparent) si éteinte ou hors ligne ;
     couleur réelle avec halo seulement si allumée ;
   - adoucis les couleurs trop saturées pour l'affichage uniquement (ex. `#0000ff` → mélange à 25 % de
     blanc) sans modifier la couleur envoyée à la lampe.
5. Carte Prises : le nom de la prise ne doit jamais être réduit à « P. » ; nom sur la ligne entière,
   puissance et interrupteur en dessous si la place manque.

## Tâche 4 — Page Énergie
Vérifie la page à 1100×640 avec le nouvel en-tête : aucun contenu coupé sans possibilité de défiler,
aucun chevauchement. Applique les mêmes règles (défilement interne plutôt que contenu caché).

## Tâche 5 — Plein écran sur la tablette
Vérifie que `vite.config.js` (manifest PWA) déclare `"display": "fullscreen"` (repli `standalone`) et
`"orientation": "landscape"`. Ajoute au README une section « Installer sur la tablette » : Chrome →
menu → « Ajouter à l'écran d'accueil », puis ouvrir Orion depuis l'icône.

## Vérification (obligatoire)
- `npm run lint`, `npm test` et `npm run build` passent.
- Contrôle visuel dans un navigateur aux tailles **1097×640**, **1100×700**, **1280×800** et
  **1920×1080**, sur Maison, Pièces (Séjour, qui a le plus de lampes) et Énergie :
  aucun chevauchement, aucun contenu coupé sans défilement, en-tête identique sur les trois pages.
- Teste une lampe hors ligne (mode simulé sans `.env` : les appareils sont hors ligne) : rien n'est réglable.
- Termine par la liste des fichiers modifiés/supprimés et ce qui reste à vérifier sur la vraie tablette.
```
