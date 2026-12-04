# Prompt — bandeau « Air » sur l'accueil + nouvelle page « Air & confort » (Netatmo)

Prompt autonome, à donner tel quel à une IA de code ouverte dans le dossier `orion/`.
À lancer APRÈS le prompt `prompt-correctifs-tablette.md` (il suppose que `AppHeader.jsx` existe).

---

```text
## Contexte
Orion est un tableau de bord domotique React 19 + Vite 8 + Tailwind CSS v4 + Zustand, en JavaScript
(JSX, pas de TypeScript, JSDoc sur les fonctions exportées). Cible principale : tablette murale
OnePlus Pad Lite dont le viewport CSS réel est d'environ **1100 × 640 px** (paysage). L'app doit aussi
rester correcte en 1280×800, en 1920×1080 et sur téléphone (< 768 px).

Une station Netatmo (module intérieur au séjour + module extérieur) fournit déjà ses données :
- `src/services/netatmoApi.js` → `fetchNetatmoData()` renvoie : `indoorTemp`, `indoorHumidity`,
  `outdoorTemp`, `outdoorHumidity`, `co2`, `pressure`, `noise`, `pressureTrend`, `tempTrend`
  (`'up' | 'down' | 'stable'`), `outdoorTempTrend`, `moduleName`, `lastSeen`.
- Ces valeurs sont dans le store : `useOrionStore((s) => s.netatmo)` (`src/store/slices/sensorsSlice.js`),
  avec `connected`, `syncing`, `error`.
- Le serveur expose AUSSI un historique, pas encore utilisé par le frontend :
  `GET /api/netatmo/history?metric=<indoorTemp|outdoorTemp|indoorHumidity|co2>&range=<24h|7d>`
  (voir `server/index.js` et `server/netatmoClient.js` pour le format exact de la réponse).
- `server/notificationsService.js` calcule déjà des alertes CO₂ (seuils 1 000 / 1 400 ppm).
- Widgets existants à réutiliser pour la logique (pas pour la mise en page) :
  `src/components/widgets/bodies/AirBody.jsx`, `AirQualityBody.jsx`, `RoomTempBody.jsx`.

Navigation : `src/store/useLayoutStore.js` (`PAGES = ['home', 'rooms', 'energy']`, `setPage`),
`src/components/AppHeader.jsx` (tableau `NAV` : Maison, Pièces, Énergie, Réseau ; « Réseau » ouvre un
panneau, ce n'est pas une page), `src/App.jsx` (choix de la page affichée).
Accueil : `src/components/home/HomeScreen.jsx`, `HomeHeaderSummary.jsx` (titre + résumé), `SceneBar.jsx`.

## Règles de travail
- Si `graphify-out/graph.json` existe, utilise `graphify query` avant de parcourir le code ; sinon lis
  uniquement les fichiers cités.
- Annonce ton plan en 2-3 puces avant de modifier plusieurs fichiers. Modifications ciblées.
- Aucune nouvelle dépendance (graphiques en SVG fait main). Ne touche pas à `.env` ni aux tokens.
- Textes en français, espace insécable avant « % », « ° » collé au nombre (« 21,4° »), virgule décimale.
- Cibles tactiles ≥ 44 px, `aria-label` sur les éléments graphiques, contraste ≥ 4.5:1.
- AJOUT uniquement : aucune page, aucun onglet et aucun widget existant n'est supprimé ou remplacé.

## Charte
Fond `#0d0b1a`, surfaces `#17142b`, bordures `#2a2547`, texte `#ece9f6` / `#b7b1d3` / `#a49fc0`,
accent `#7c5cff`, chaud `#f5b453`, froid `#7dd3fc`. Échelle CO₂ : vert `#4ade80` (< 800 ppm),
jaune `#facc15` (800–1 000), orange `#fb923c` (1 000–1 400), rouge `#f43f5e` (> 1 400).
Rayons 12 / 16 / 18 px. Police Inter.

## Tâche 1 — Utilitaires partagés
Crée `src/utils/airQuality.js` (fonctions pures + tests Vitest) :
- `co2Level(ppm)` → `{ id: 'good'|'fair'|'poor'|'bad', label: 'Air bon'|'Air correct'|'À aérer'|'Air vicié', color }`
  selon les seuils ci-dessus ; `null` si la valeur manque.
- `humidityLevel(pct)` → confort si 40–60 %, « sec » < 40, « humide » > 60 (avec couleur).
- `noiseLevel(db)` → « Calme » < 45, « Animé » 45–60, « Bruyant » > 60.
- `trendArrow(trend)` → `'↗' | '↘' | '→'` et libellé (« en hausse », « en baisse », « stable »).
- `formatTempFr(value)` → « 21,4° » (réutilise `src/utils/format.js` s'il fait déjà ce travail).
Remplace par ces fonctions les doublons de logique dans `RoomsPage.jsx` (`co2Quality`) et les widgets Air.

## Tâche 2 — Bandeau « Air » sur l'accueil
Ajoute `src/components/home/AirStrip.jsx`, affiché dans `HomeScreen` entre le titre/résumé et la barre
de scènes. C'est un unique bouton (toute la surface) qui ouvre la page Air (`setPage('air')`),
`aria-label="Air et confort : voir le détail"`.
Contenu, 4 cases séparées par un filet vertical + un chevron à droite :
1. « Intérieur » : `indoorTemp` en 20 px gras + flèche de tendance et écart sur 1 h si dispo (ambre).
2. « Humidité » : `indoorHumidity` + qualificatif (« confort » en vert, « sec »/« humide » en orange).
3. « CO₂ » (case plus large) : valeur en ppm + libellé `co2Level` coloré + mini-barre 4 segments
   (proportions 800 / 200 / 400 / 600 ppm) avec un repère blanc à la position de la valeur.
4. « Extérieur » : `outdoorTemp` + flèche + `outdoorHumidity`.
Gestion de la hauteur (la tablette n'a que ~640 px, rien d'autre ne doit rapetisser) :
- hauteur ≥ 760 px : bandeau pleine largeur, 64 px de haut, sous le titre ;
- hauteur < 760 px (`@media (max-height: 760px)`) : le bandeau passe EN LIGNE avec le titre, à sa
  droite, en version compacte de 44 px (valeurs seules + icône, sans libellés au-dessus), et le résumé
  sous le titre est masqué. Le bandeau ne coûte alors AUCUNE hauteur supplémentaire ;
- téléphone : une rangée de 4 pastilles défilant horizontalement, sous les indicateurs existants.
- La phrase de résumé ne doit plus répéter la température intérieure si le bandeau est affiché.
États : Netatmo en cours de synchro → squelettes ; Netatmo déconnecté → une seule case
« Station Netatmo injoignable · Réessayer » (le bouton relance la synchro du store), pas de « — ».

## Tâche 3 — Nouvelle page « Air & confort »
1. Ajoute `'air'` à `PAGES` dans `useLayoutStore`, un onglet « Air » dans `NAV` de `AppHeader.jsx`
   entre « Pièces » et « Énergie » (« Réseau » reste à sa place), et le rendu de la page dans `App.jsx`.
   Sur téléphone, ajoute l'entrée « Air » à la barre de navigation du bas.
2. Crée `src/components/AirPage.jsx` et ses sous-composants dans `src/components/air/`.
   Mise en page tablette/PC (doit tenir SANS défilement à 1100×640, défilement autorisé en dessous) :
   - En-tête de page : à droite de l'`AppHeader`, mention discrète « Station Netatmo · relevé il y a
     4 min » calculée depuis `lastSeen`.
   - Colonne gauche (flexible) :
     a. Carte « Températures » : intérieur en 44 px gras avec tendance et min/max du jour, extérieur
        en 32 px (bleu clair) avec tendance et min/max. Le min/max est calculé depuis l'historique 24 h.
     b. Dans la même carte : sélecteur de mesure (Température / CO₂ / Humidité, boutons 44 px) et de
        période (24 h / 7 jours), puis un graphique SVG (`AirChart.jsx`) qui occupe toute la place restante :
        - Température : deux courbes, intérieur (ambre) et extérieur (bleu clair) ;
        - CO₂ : une courbe + lignes pointillées aux seuils 800 (jaune) et 1 000 ppm (orange) ;
        - Humidité : une courbe + bande verte translucide pour la zone 40–60 %.
        Axe X avec 4 repères (« 0 h · 8 h · 16 h · Maintenant » ou jours abrégés en 7 jours), légende
        sous le graphique, valeur au toucher (ligne verticale + bulle). Données via un nouveau service
        `src/services/netatmoHistoryApi.js` (cache mémoire 10 min par couple mesure/période,
        délai max 8 s) ; trous dans les données = courbe interrompue, pas reliée.
     c. Bandeau « Conseil » (`AirAdvice.jsx`) sous la carte : UN conseil à la fois, choisi par des
        règles simples et testées, par ordre de priorité :
        CO₂ > 1 000 → « Aérez 10 min » (avec la température extérieure) ;
        CO₂ en hausse de > 250 ppm sur 3 h → « Le CO₂ monte depuis HH h, pensez à aérer » ;
        humidité > 65 % → « Humidité élevée, aérez la salle de bain » ; < 35 % → « Air sec » ;
        intérieur < 18° → « Il fait frais » ; sinon → « Tout va bien : air sain et température agréable ».
        Bouton secondaire « Me le rappeler dans 30 min » (réutilise le mécanisme de notifications
        existant si possible, sinon simple rappel local à l'écran).
   - Colonne droite (372 px) :
     a. Carte CO₂ pleine largeur : jauge demi-cercle SVG 4 couleurs avec aiguille, valeur 30 px,
        libellé `co2Level`, et « Aérer au-delà de 1 000 ppm ».
     b. Grille 2×2 : Humidité (barre avec zone de confort et repère), Bruit (dB + 4 barres de niveau +
        `noiseLevel`), Pression (hPa + tendance), Température extérieure ressentie OU min/max demain
        si la météo (`useWeatherStore`) le fournit. N'invente aucune donnée : si une valeur n'existe
        pas, la case est masquée et la grille se réorganise.
     c. Carte « Alertes air » : interrupteur + rappel des seuils (CO₂ > 1 000 ppm, humidité > 65 %,
        intérieur < 17°), réglage persistant dans `useLayoutStore`. Quand une alerte se déclenche, une
        pastille apparaît sur l'onglet « Air » et une notification discrète en haut de l'accueil.
   Téléphone : une seule colonne (températures, graphique 220 px de haut, CO₂, grille 2×2, conseil, alertes).
3. Pièces : dans la fiche du Séjour (seule pièce équipée), la ligne de contexte (« CO₂ 742 ppm (air bon) »)
   devient un lien vers la page Air.
4. Veille (`StandbyScreen`) : ajoute le CO₂ et son libellé à côté de la température intérieure.

## Tâche 4 — Mode simulé
Sans `.env` (Netatmo non configuré), la page doit rester démontrable : génère des valeurs et un
historique simulés plausibles (journée type : CO₂ qui monte le soir, température qui baisse la nuit),
clairement signalés par une mention « Valeurs simulées » dans l'en-tête de page.

## Vérification (obligatoire)
- `npm run lint`, `npm test` (dont les tests de `airQuality.js` et des règles de conseil) et
  `npm run build` passent.
- Contrôle visuel à **1097×640**, **1280×800**, **1920×1080** et **390×844** :
  - accueil : le bandeau ne réduit pas le rendu ni les tuiles des pièces à 1097×640 (mode compact en
    ligne avec le titre) ; aucun chevauchement ;
  - page Air : tout visible sans défilement à 1097×640 ; changement de mesure et de période fonctionnel ;
  - Netatmo déconnecté : messages clairs, aucun « — » ni « NaN ».
- Termine par la liste des fichiers créés/modifiés et ce qui reste à vérifier sur la vraie tablette.
```
