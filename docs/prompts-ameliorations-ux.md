# Prompts — améliorations UX d'Orion

Six prompts indépendants, à donner **un par un** à une IA de code (Claude Code, Cursor, etc.) ouverte dans le dossier `orion/`.
Ordre conseillé : **0 → 1 → 2 → 3 → 4 → 5**. Le prompt 0 pose les fondations (tokens, polices, scripts) dont les suivants dépendent.

Chaque prompt commence par le **bloc commun** ci-dessous : copiez-le en tête à chaque fois.

---

## Bloc commun (à coller en tête de chaque prompt)

```text
## Contexte projet
Tu travailles sur Orion, un tableau de bord domotique pour un appartement de 3 pièces
(« Le Domaine de Wallon E36 »). Cible principale : tablette murale tactile 1280×800 en paysage ;
l'app s'adapte aussi au PC (≥ 1600 px) et au téléphone (< 768 px). PWA installée en plein écran.

Stack : React 19 + Vite 8, JavaScript (JSX, PAS de TypeScript), Tailwind CSS v4, Zustand 5,
lucide-react pour les icônes, React Three Fiber pour la 3D. Serveur Express dans `server/`
(proxy vers Hue, Kasa, Midea, Tuya, Yeelight, Alexa, Netatmo, météo).

Repères dans le code :
- `src/App.jsx` : polling des services + routage par `page` ('home' | 'rooms' | 'energy') du store de layout.
- `src/store/useOrionStore.js` : état des appareils, actions (`toggleDevice`, `applyScene`, etc.).
- `src/store/useLayoutStore.js` : page courante, thème (`'mockup'` par défaut, `'orion'` = classique), widgets.
- `src/data/mockData.js` : pièces (`rooms`), appareils (`initialDevices`), scènes (`scenes`), météo.
- `src/data/energy.js` : `ELECTRICITY_PRICE_PER_KWH` et formatage kWh/€.
- `src/components/Dashboard.jsx` : grille de widgets + plan (« hero »).
- `src/components/RenduView.jsx` + `src/data/renduGroups.js` : rendu Blender jour/soir avec calques
  de lampes qui s'allument selon l'état réel des appareils.
- `src/components/widgets/` : `WidgetCard`, `WidgetBody` (un `switch` par type), modales.
- `src/components/mockup/` : header/hero/intro du thème « Maquette » (thème actif par défaut, NE PAS supprimer).

## Règles de travail
- Commence par lire uniquement les fichiers utiles à la tâche. Si `graphify-out/graph.json` existe,
  utilise `graphify query "<question>"` avant de parcourir le code.
- Avant de modifier plusieurs fichiers, annonce ton plan en 2-3 puces.
- Modifications chirurgicales (diffs ciblés), pas de réécriture complète d'un fichier existant sans raison.
- Ne casse pas le thème « Classique » (`theme === 'orion'`) ni le mode simulé (sans `.env`).
- N'ajoute aucune dépendance npm sans le justifier en une phrase.
- Ne touche jamais à `.env`, `server/.*-token.json`, `server/.alexa-cookie.json`.
- Textes de l'interface en français, avec typographie française (espace insécable avant « : », « % », « € »).
- Accessibilité tactile : cibles ≥ 44×44 px, vrais `<button>`, `aria-label` sur les boutons icônes,
  contraste texte ≥ 4.5:1.
- À la fin : `npm run lint` et `npm run build` doivent passer sans erreur. Donne un résumé des
  fichiers modifiés et de ce qui reste à vérifier à la main.

## Charte visuelle cible
- Fond : `#0d0b1a` avec halo radial `#221b44` en haut. Surfaces : `#17142b`, surfaces relevées `#211c3d`.
- Bordures : `#2a2547`. Texte : `#ece9f6`, secondaire `#b7b1d3`, tertiaire `#a49fc0`.
- Accent principal (sélection, scène active, interrupteur ON) : `#7c5cff` (survol/bord `#9d85ff`).
- « Allumé » / énergie : ambre `#f5b453` avec halo (`box-shadow: 0 0 10px #f5b453`).
- Froid / clim : `#7dd3fc`. Couleurs Yeelight/RGB : couleur réelle de la lampe.
- Rayons : 12 px (boutons), 16 px (cartes), 22 px (grands panneaux).
- Typo : Inter (400/500/600/700) partout ; Orbitron réservée au logo « ORION ».
- Titres de section en casse normale (« Pièces »), PAS en majuscules. Petites étiquettes
  en majuscules autorisées uniquement à 12 px, couleur tertiaire.
```

---

## Prompt 0 — Fondations : tokens, polices locales, performance, outillage

```text
[coller le bloc commun]

## Objectif
Préparer le terrain pour la refonte visuelle, sans changer encore les écrans.

## Tâches
1. Tokens de design : dans `src/index.css`, déclare les couleurs, rayons et ombres de la charte
   cible comme variables CSS (`--orion-bg`, `--orion-surface`, `--orion-surface-2`, `--orion-border`,
   `--orion-text`, `--orion-text-2`, `--orion-text-3`, `--orion-accent`, `--orion-on`, `--orion-cold`,
   `--radius-sm/md/lg`) et expose-les à Tailwind v4 via `@theme` pour pouvoir écrire `bg-surface`,
   `text-muted`, etc. Ne remplace pas encore les couleurs existantes dans les composants.
2. Polices hors ligne : supprime l'`@import` Google Fonts de `src/index.css`. Ajoute les polices
   Inter et Orbitron en local (paquets `@fontsource-variable/inter` et `@fontsource/orbitron`, ou
   fichiers woff2 dans `public/fonts/` + `@font-face`). Vérifie que la PWA (vite-plugin-pwa) les met
   en cache.
3. Polling économe : dans `src/App.jsx`, toutes les boucles `setInterval` doivent se mettre en pause
   quand `document.visibilityState === 'hidden'` et reprendre (avec un rafraîchissement immédiat) au
   retour. Factorise dans un hook `src/hooks/usePolling.js` : `usePolling(fn, intervalMs, { enabled })`.
   Garde la logique existante de ralentissement Tuya en cas de 412.
4. Outillage : ajoute à `package.json` un script `test` avec Vitest (dépendance de dev) et écris
   des tests unitaires pour `src/layout/widgetLayout.js` (`pack`, `fitsWith`, `clamp`, `computeMetrics`) —
   au moins 6 cas, dont un cas « tout ne tient pas ».
5. Ménage : supprime `.tmp-vite.config.mjs` s'il n'est référencé nulle part. Déplace les maquettes
   HTML de `public/mockup*.html` et `public/tablet-frame.html` vers `docs/maquettes/` pour qu'elles ne
   partent plus dans le build (vérifie avant qu'aucun code ne les charge).
6. Corrige `CLAUDE.md` : remplace la mention « conventions TypeScript strictes » par « JavaScript
   (JSX), JSDoc pour les fonctions exportées », et le script `typecheck` qui n'existe pas.

## Critères d'acceptation
- L'app s'affiche à l'identique (aucun changement visuel volontaire).
- Polices visibles en mode avion après un premier chargement.
- Onglet caché → plus aucune requête `/api/*` dans l'onglet Réseau.
- `npm test`, `npm run lint`, `npm run build` passent.
```

---

## Prompt 1 — Nouvel écran d'accueil tablette

```text
[coller le bloc commun]

## Objectif
Remplacer l'accueil « grille de 12 widgets de même poids » par un écran hiérarchisé qui répond en
un coup d'œil à « qu'est-ce qui est allumé, combien je consomme, quel temps fait-il ? ».
Cible : 1280×800 paysage, sans défilement. Prérequis : prompt 0 (tokens) fait.

## Structure (de haut en bas)
1. En-tête (48 px) : logo ORION (Orbitron) · navigation en segmented control (Maison, Pièces,
   Énergie, Réseau) · à droite une pastille d'état « N services en ligne » (point vert, ou orange
   + nombre de services hors ligne) · heure (22 px gras) + date · bouton réglages 44×44.
2. Résumé : titre 30 px « Bonsoir — la maison est calme » (Bonjour/Bon après-midi/Bonsoir selon
   l'heure ; deuxième partie selon l'état : « la maison est calme », « 5 lumières allumées »…),
   puis une phrase 15 px couleur secondaire générée depuis le store :
   « 3 lumières allumées au séjour · 206 W consommés · Clim en veille · 8° dehors, pluie vers 21 h ».
   N'affiche que les segments dont la donnée existe.
3. Barre de scènes : une rangée de boutons pleine largeur (flex: 1, hauteur ≥ 56 px), libellé
   complet (jamais tronqué) + sous-titre 12 px décrivant l'effet. Données : `scenes` de mockData
   (ajoute un champ `description` à chaque scène). Scène active = fond accent + ombre accent.
   Remplace les emojis par des icônes lucide.
4. Zone principale :
   - À gauche (flex 1) : le rendu Blender (`RenduView`) en grand panneau arrondi 22 px, avec en
     surimpression haute un segmented control « Plan 2D / 3D / Rendu » (Rendu par défaut) et un
     sélecteur « Jour / Soir · auto ». Sur le rendu, place des pastilles tactiles (44 px) sur chaque
     groupe de lampes de `renduGroups.js` : ambre lumineuse si allumée (ou couleur réelle de la
     lampe), contour blanc translucide si éteinte. Toucher = bascule on/off ; appui long (500 ms) =
     ouvre la fiche pièce sur cette lampe (prompt 2). Infobulle au toucher : « Hue Play TV · 80 % ».
     Les coordonnées des pastilles (en % du rendu) vont dans `renduGroups.js` (champ `hotspot: { x, y }`).
     Légende en bas : « Touchez une lampe pour l'allumer · appui long pour la régler ».
   - À droite (420 px) : titre « Pièces » + lien « Tout voir » ; grille 2 colonnes de tuiles pièce
     (hauteur ≥ 84 px) : nom, « 3 / 8 lumières allumées » ou « Tout éteint », température de la
     pièce si connue, pastille ambre si au moins une lumière allumée, fond légèrement plus chaud
     dans ce cas. Toucher la tuile = allume/éteint toutes les lumières de la pièce ; le nom de la
     pièce ouvre la fiche pièce. En dessous, deux cartes côte à côte : Climatisation (consigne en
     grand, boutons − / + de 44 px, ligne « Froid · pièce à 23,5° ») et Puissance (W instantanés +
     sparkline 24 h depuis `useEnergyStore`).
5. États vides et erreurs : jamais de « — » ou « Service indisponible » seuls. Toujours une phrase
   utile + action (« Météo indisponible · Réessayer »). Pendant le chargement : squelettes animés.

## Contraintes
- Implémente-le comme un nouveau composant `src/components/home/HomeScreen.jsx` (+ sous-composants
  `HomeHeaderSummary`, `SceneBar`, `RenduHotspots`, `RoomTiles`, `QuickClimate`, `QuickPower`).
- Le `Dashboard` à widgets actuel reste accessible : ajoute dans les réglages une option
  « Accueil : Simplifié (défaut) / Widgets personnalisables », stockée dans `useLayoutStore`.
- PC ≥ 1600 px : même structure, colonne droite 520 px et tuiles pièces sur 3 colonnes.
- Animations courtes (150-250 ms), respecte `prefers-reduced-motion`.

## Critères d'acceptation
- À 1280×800, tout est visible sans défilement, aucun texte tronqué.
- Basculer une lampe depuis une pastille met à jour le calque du rendu, la tuile de la pièce et la
  phrase de résumé.
- Le thème « Classique » et l'ancien Dashboard fonctionnent toujours.
```

---

## Prompt 2 — Fiche pièce (page « Pièces »)

```text
[coller le bloc commun]

## Objectif
Refaire `src/components/RoomsPage.jsx` en une fiche pièce tactile qui regroupe TOUT ce qui concerne
une pièce : lumières, clim, enceinte Alexa, prises, capteurs. Cible 1280×800 sans défilement.

## Structure (3 colonnes)
1. Colonne gauche (210 px) : lien « ← Accueil », puis la liste des pièces (boutons ≥ 56 px : nom +
   « 3 allumées » / « Éteint »). Pièce active = fond `#2c2552` + bordure accent.
   La pièce sélectionnée est dans l'URL (`?piece=sejour`) ou dans le store, pour que l'accueil puisse
   ouvrir directement une pièce (et une lampe : `&lampe=hue-salon-1`).
2. Colonne centrale :
   - En-tête : nom de la pièce (30 px), ligne de contexte « 21,85 m² · 3 lumières allumées sur 8 ·
     21,4° · CO₂ 742 ppm (air bon) » ; à droite boutons « Ambiance … » (scène de la pièce si elle
     existe) et « Tout éteindre » (bouton clair, plein).
   - Grille 4 colonnes de cartes lampe (hauteur ≥ 116 px) : pastille couleur réelle (halo si allumée),
     interrupteur à droite (44×26, accent quand ON), nom, état « Allumée · 80 % » / « Éteinte »,
     barre d'intensité fine en bas. Toucher la carte = la sélectionner (bordure accent 2 px) ;
     toucher l'interrupteur = on/off sans changer la sélection.
   - Rangée de 3 cartes : Climatisation (jauge circulaire de consigne, température pièce, mode,
     boutons Froid / Ventil. / Off), Alexa de la pièce (état, volume, Pause, Annonce…), Prises de la
     pièce (nom + W, total du jour en kWh et en € via `ELECTRICITY_PRICE_PER_KWH`).
     Masque une carte si la pièce n'a pas l'équipement ; la grille se réorganise.
3. Panneau droit (300 px) « Réglage » de la lampe sélectionnée :
   - Nom + état.
   - Grand curseur vertical d'intensité (88 px de large, 250 px de haut) qui se remplit de la couleur
     de la lampe ; glisser au doigt (pointer events), valeur affichée en bas. Envoi à l'API
     « debounced » (150 ms) avec mise à jour optimiste.
   - Préréglages : « Lecture 100 % », « Détente 40 % », « Veilleuse 5 % ».
   - Pastilles de couleur (36 px) si la lampe gère la couleur, sinon un curseur de température de
     blanc (2200 K → 6500 K) ; utilise `src/utils/hueColor.js` pour les conversions.

## Contraintes
- Réutilise les actions existantes de `useOrionStore` ; ajoute-en seulement si nécessaire
  (ex. `setRoomLights(roomId, on)`).
- Découpe : `rooms/RoomNav.jsx`, `rooms/LightCard.jsx`, `rooms/LightTuner.jsx`, `rooms/VerticalSlider.jsx`,
  `rooms/RoomClimateCard.jsx`, `rooms/RoomAlexaCard.jsx`, `rooms/RoomPlugsCard.jsx`.
- `VerticalSlider` accessible : `role="slider"`, `aria-valuenow/min/max`, flèches clavier ±5.
- Téléphone : une seule colonne, le panneau « Réglage » devient une feuille qui monte du bas.

## Critères d'acceptation
- Glisser l'intensité met à jour la carte, le rendu de l'accueil et l'appareil réel (ou le mode simulé).
- Une pièce sans clim/Alexa/prise n'affiche pas de carte vide.
- Aucune requête API à chaque pixel de glissement (vérifier dans l'onglet Réseau).
```

---

## Prompt 3 — Mode veille murale

```text
[coller le bloc commun]

## Objectif
Quand personne n'utilise la tablette, afficher un écran de veille lisible de loin, au lieu du tableau
de bord complet allumé en permanence.

## Comportement
- Après N minutes sans interaction (pointer/touch/clavier ; N réglable, défaut 3 min, 0 = jamais),
  passer en veille avec un fondu de 600 ms. Tout toucher réveille et revient à l'écran précédent ;
  ce premier toucher ne doit PAS déclencher d'action sur l'écran en dessous.
- Pendant la veille, le polling ralentit (×4) via le hook `usePolling` du prompt 0.
- La nuit (22 h – 7 h, réglable), l'écran de veille s'assombrit davantage (opacité du fond 0.96, texte
  à 70 %).
- Utilise l'API Wake Lock (`navigator.wakeLock`) pour que l'écran ne s'éteigne pas, si l'option
  « Garder l'écran allumé » est active.

## Mise en page (1280×800)
- Fond : rendu Blender courant (jour/soir) couvrant, recouvert d'un dégradé horizontal
  `rgba(7,6,15,.96)` → `rgba(7,6,15,.35)` de gauche à droite.
- En haut à gauche : heure en très grand (160 px, graisse 300, interlettrage -6 px), date dessous (24 px).
- Au milieu : météo actuelle (icône lucide 56 px, température 44 px, « Pluie faible · ressenti 4° »),
  séparateur, prévisions des 4 prochaines tranches horaires, séparateur, température intérieure.
- En bas : pastilles d'état (« 3 lumières allumées » avec point ambre, « 206 W », « Réveil demain 07:00 »
  depuis `useScheduleStore`, prochaine programmation en accent) et à droite « Touchez l'écran pour
  réveiller Orion ».
- Anti-marquage : décale l'ensemble du contenu de quelques pixels toutes les 5 minutes.

## Fichiers
- `src/components/standby/StandbyScreen.jsx`, `src/hooks/useIdle.js`, réglages dans `useLayoutStore`
  (persistés) et section « Veille » dans le panneau de réglages.

## Critères d'acceptation
- Inactivité → veille ; toucher → retour sans action fantôme.
- Aucune information affichée si la donnée manque (pas de « — »).
- Réglage « Jamais » désactive complètement la veille.
```

---

## Prompt 4 — Expérience téléphone

```text
[coller le bloc commun]

## Objectif
Sur téléphone (< 768 px), remplacer l'empilement des widgets par une vraie mise en page mobile,
pensée pour une main. Référence : 390×844.

## Structure
1. En-tête : petite ligne « Vendredi 4 déc. · 7° pluie », titre « Bonsoir » (24 px), pastille
   « En ligne » à droite.
2. Trois indicateurs en grille (Lumières allumées en ambre, Intérieur, Puissance).
3. « Scènes » : rangée horizontale défilante (scroll-snap) de boutons 44 px, libellés complets.
4. « Pièces » : liste de lignes (≥ 64 px) : pastille d'état, nom, « 3 / 8 allumées · 21,4° »,
   interrupteur de pièce à droite. Toucher la ligne = ouvre la fiche pièce (prompt 2, version
   une colonne) ; toucher l'interrupteur = toute la pièce on/off.
5. Carte Climatisation compacte (consigne + boutons − / +).
6. Barre de navigation fixe en bas (Maison, Pièces, Énergie, Réglages) avec icônes lucide 22 px,
   respectant `env(safe-area-inset-bottom)`. Le header desktop est masqué sur téléphone.

## Contraintes
- Utilise `useIsPhone` (`src/hooks/useMediaQuery.js`) ; pas de duplication de logique métier :
  réutilise les sous-composants des prompts 1 et 2 avec une prop `variant="compact"`.
- Le plan 2D/3D/rendu est accessible depuis un bouton « Voir le plan » (plein écran), pas affiché
  par défaut.
- Défilement vertical autorisé, `overscroll-behavior: contain`.

## Critères d'acceptation
- À 390×844 : pas de défilement horizontal, cibles ≥ 44 px, barre du bas jamais masquée par
  l'encoche ou la barre système.
```

---

## Prompt 5 — Refactorisation du store et des widgets

```text
[coller le bloc commun]

## Objectif
Réduire la taille et le couplage de `src/store/useOrionStore.js` (~800 lignes) et
`src/components/widgets/WidgetBody.jsx` (~800 lignes) sans changer le comportement.

## Tâches
1. Découpe `useOrionStore` en « slices » Zustand par domaine dans `src/store/slices/` :
   `lightsSlice` (Hue, Yeelight), `plugsSlice` (Kasa, Tuya), `climateSlice` (Midea), `alexaSlice`,
   `scenesSlice`, `sensorsSlice` (Netatmo, météo). Le hook public `useOrionStore` et les noms
   d'actions restent identiques (aucun composant à modifier hors imports internes).
2. Ajoute des sélecteurs dérivés réutilisables dans `src/store/selectors.js` :
   `selectLightsOnCount`, `selectRoomSummary(roomId)`, `selectTotalPower`, `selectOfflineServices`.
   Utilise `useShallow` là où un sélecteur renvoie un objet/tableau.
3. Remplace le `switch` géant de `WidgetBody.jsx` par un registre : un fichier par type de widget
   dans `src/components/widgets/bodies/`, et une table `{ type: Composant }` chargée en `React.lazy`.
4. Documente chaque export public avec JSDoc (types des paramètres).
5. Tests Vitest : `applyScene` (état attendu après une scène, comportement `toggle`),
   `selectRoomSummary`, et un test de rendu simple par widget (Testing Library) en mode simulé.

## Contraintes
- Refactorisation pure : aucun changement visuel ni fonctionnel. Procède par petites étapes,
  build vert entre chaque étape.
- Aucun fichier > 300 lignes à la fin (sauf données statiques).

## Critères d'acceptation
- `npm test`, `npm run lint`, `npm run build` passent.
- Le mode simulé et le mode connecté se comportent exactement comme avant.
```
