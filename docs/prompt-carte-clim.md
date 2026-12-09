# Prompt — carte Climatisation de la fiche pièce (Froid / Chaud / Ventilation)

Prompt autonome, à donner tel quel à une IA de code ouverte dans le dossier `orion/`.

---

```text
## Contexte
Orion est un tableau de bord domotique React 19 + Vite 8 + Tailwind CSS v4 + Zustand, en JavaScript
(JSX, pas de TypeScript, JSDoc sur les fonctions exportées). Cible principale : tablette murale dont le
viewport CSS réel est ~1100 × 640 px.

Dans la fiche pièce (`src/components/RoomsPage.jsx`), la carte `src/components/rooms/RoomClimateCard.jsx`
est affichée dans une grille de 3 cartes (Climatisation / Alexa / Prises). Sur la tablette, la colonne
centrale fait ~526 px, donc chaque carte ne fait que **~168 px de large** (~144 px utiles). Problèmes :
- le contenu exige ~190 px (bouton −, jauge circulaire de 98 px, bouton +) : le bouton **+ est coupé**
  et passe sous la carte voisine ;
- la pastille d'état (« En veille ») passe sur deux lignes ;
- la jauge est décorative (non tactile) et laisse beaucoup de vide ;
- les modes « Froid / Ventil. / Off » sont serrés, « Off » est présenté comme un mode alors que c'est
  l'alimentation, et le mode **Chaud** n'est pas proposé.

Store (ne pas modifier les signatures) : `useOrionStore` →
`adjustTargetTemp(id, ±1)`, `setClimateMode(id, 'cool' | 'heat' | 'fan')`, `toggleDevice(id)`.
Appareil : `device.on`, `device.mode`, `device.targetTemp`, `device.currentTemp`, `device.pending`,
`device.offline`, `device.mideaId` (clim Midea PortaSplit, gère Froid/Chaud/Ventilation ;
`server/mideaClient.js` mappe déjà `heat`). Une clim sans `mideaId` (Tuya) ne gère PAS le chaud :
voir `ClimateControlWidget.jsx` (`MODES.filter((m) => m.id !== 'heat')`), applique la même règle.

## Règles de travail
- Si `graphify-out/graph.json` existe, utilise `graphify query` d'abord ; sinon lis uniquement les
  fichiers cités. Annonce ton plan en 2-3 puces avant d'éditer. Modifications ciblées.
- Aucune nouvelle dépendance. Icônes lucide-react (`Snowflake`, `Flame`, `Fan`, `Power`).
- Textes en français. Cibles tactiles ≥ 44 px. Contraste ≥ 4.5:1.
- Charte : surfaces `#17142b` / `#211c3d`, bordures `#2a2547`, texte `#ece9f6` / `#b7b1d3` / `#a49fc0`,
  accent `#7c5cff`. Tokens Tailwind existants (`bg-surface`, `text-muted`, `rounded-card`…).

## Nouvelle carte (doit tenir dans 168 px de large et ~320 px de haut)
De haut en bas, en `flex-col justify-between`, padding 12 px :
1. **En-tête** : icône du mode actif (16 px) + titre « Climatisation » (13 px, semibold, une ligne)
   + **interrupteur marche/arrêt** à droite (`rooms/Switch44.jsx`, ou 48×28 px avec zone tactile
   ≥ 44 px), `aria-label` « Allumer / Éteindre la climatisation ». Il remplace le bouton « Off ».
2. **Ligne d'état** (12 px, une ligne, couleur du mode) : « Froid · en marche », « Chaud · en marche »,
   « Ventilation · en marche », « En veille », « Synchro… » ou « Injoignable ».
3. **Température de la pièce** : libellé « Pièce » (11 px) puis valeur en 30 px gras (`formatTemp`),
   suivie d'une indication courte dans la couleur du mode :
   - Au séjour, la valeur vient de **Netatmo** (référence du confort, au niveau de vie) et non de
     la sonde de la clim ; dans les autres pièces, elle vient de la clim et le libellé devient
     « Clim ».
   - Au séjour, quand la sonde de la clim s'écarte de ≥ 0,5 °C de Netatmo, une ligne discrète
     « Sonde clim 22,5° » (9 px, muted) s'ajoute sous l'indication.
   - Froid : « encore N° à baisser » si pièce > consigne, sinon « consigne atteinte » ;
   - Chaud : « encore N° à monter » si pièce < consigne, sinon « consigne atteinte » ;
   - Ventilation : « brasse l'air ».
4. **Réglage de consigne compact** (remplace la jauge circulaire) : conteneur arrondi pleine largeur
   avec [−] 44×44 · valeur « 21° » (20 px gras) + « consigne » (10 px) · [+] 44×44.
   Bornes 16–30°. Désactivé (opacité 40 %, `disabled`) si la clim est éteinte, injoignable ou en
   mode Ventilation (pas de consigne).
5. **Modes** : groupe `role="group" aria-label="Mode"` de **3 boutons égaux** côte à côte (~44 px de
   large, 52 px de haut), icône 18 px au-dessus du libellé 10-11 px :
   Froid (`Snowflake`) · Chaud (`Flame`) · Ventil. (`Fan`, `aria-label="Mode ventilation"`).
   `aria-pressed` sur le mode actif. Toucher un mode alors que la clim est éteinte l'allume puis
   applique le mode (logique `chooseMode` existante). Si la clim ne gère pas le chaud (pas de
   `mideaId`), n'affiche que 2 boutons (grille 2 colonnes).

Couleurs par mode (bordure + fond léger du bouton actif, icône et ligne d'état, et fond de carte en
dégradé discret quand la clim tourne) :
- Froid : `#7dd3fc` (fond actif `rgba(125,211,252,.14)`, texte `#bfe8ff`, carte `#1b2a44 → #17142b`,
  bordure `#2f4f70`) ;
- Chaud : `#fb923c` (fond `rgba(251,146,60,.14)`, texte `#fed7aa`, carte `#3a2418 → #17142b`,
  bordure `#7a4423`) ;
- Ventilation : `#a78bfa` (fond `rgba(167,139,250,.14)`, texte `#ddd6fe`, carte `#251d44 → #17142b`,
  bordure `#4b3f86`).
Éteinte : fond `#17142b`, bordure `#2a2547`, textes en gris.

États particuliers :
- **En veille** : à la place du réglage de consigne, un encart en pointillés « Activez l'interrupteur
  pour régler » ; les modes restent touchables (ils allument la clim).
- **Injoignable** (`offline`) : point ambre dans l'en-tête, ligne « Injoignable », texte « Dernier état
  connu : Froid, 21° », et un bouton « Réessayer » (44 px) qui relance la synchro de la clim via
  l'action existante du store (`syncMideaStatus` / équivalent Tuya). Interrupteur et modes désactivés.
- **Synchro** (`pending`) : squelette discret sur la valeur, contrôles désactivés.
Mets à jour le commentaire JSDoc du composant.

## Correction liée : en-tête collant de la fiche pièce
Dans `RoomsPage.jsx`, l'en-tête de pièce collant (`sticky top-0`) recouvre le haut de la première carte
quand on fait défiler (on voit la carte TV coupée sous « Séjour »). Donne-lui un fond opaque qui
couvre toute la largeur de la colonne, un `z-index` adapté, et ajoute un `scroll-margin-top` / un
espacement (`pt`) au contenu pour qu'aucune carte ne passe partiellement sous l'en-tête au repos.

## Vérification (obligatoire)
- `npm run lint`, `npm test`, `npm run build` passent. Ajoute un test Testing Library de
  `RoomClimateCard` : 3 modes avec `mideaId`, 2 sans ; clic sur « Chaud » appelle `setClimateMode(id,
  'heat')` (et `toggleDevice` si éteinte) ; boutons −/+ désactivés en Ventilation et éteinte.
- Contrôle visuel à **1097×640** (fiche Séjour) : la carte tient dans sa colonne, rien n'est coupé ni
  ne déborde sur la carte Alexa, aucun texte sur deux lignes dans l'en-tête ou les modes.
  Vérifie aussi à **1280×800** et **390×844**.
- Vérifie les 3 modes, la veille et l'état injoignable (mode simulé sans `.env`).
- Termine par la liste des fichiers modifiés et ce qui reste à tester sur la vraie clim.
```
