# Prompt — TV Philips : corrections et intégration dans l'interface

Prompt autonome, à donner tel quel à une IA de code ouverte dans le dossier `orion/`.

---

```text
## Contexte
Orion est un tableau de bord domotique React 19 + Vite 8 + Tailwind CSS v4 + Zustand, en JavaScript
(JSX, pas de TypeScript, JSDoc sur les fonctions exportées), avec un serveur Express dans `server/`.
Cible principale : tablette murale dont le viewport CSS réel est ~1100 × 640 px (paysage).

Une intégration de la TV Philips 65OLED760/12 vient d'être ajoutée (API locale jointSPACE v6, digest auth
après appairage par PIN). Fichiers :
- `server/philipsTvClient.js` (transport HTTPS 1926 / HTTP 1925, digest, appairage, WoL, état, commandes)
- `server/philips-tv-auth.js` (script `npm run tv:auth`), routes `/api/tv/*` dans `server/index.js`
- `src/services/tvApi.js`, `src/store/slices/tvSlice.js` (état `tv`, `tvPairing`, actions)
- `src/components/TvControlWidget.jsx` (ouvert depuis `DeviceOverlay.jsx` quand on touche la TV sur le plan)
- `src/data/mockData.js` : appareil `'tv'` (type `DEVICE_TYPES.TV`, pièce `sejour`, `tvId: true`)
- Polling 60 s dans `src/App.jsx` via `usePolling(syncTvStatus, …)`.
Repères UI : `src/components/RoomsPage.jsx` + `src/components/rooms/*Card.jsx` (cartes équipements
d'une pièce), `src/store/slices/scenesSlice.js` (`applyScene` appelle `sync.syncHue/syncClimate/…`
par appareil), `src/store/slices/deviceSync.js`, `src/data/renduGroups.js` (pastilles du rendu,
champ `hotspot: { x, y }` en %), `src/components/home/RenduHotspots.jsx`.

L'intégration fonctionne sur le principe (lint et tests OK) mais a des bugs de logique et n'est pas
intégrée à l'interface. Corrige et intègre, sans changer l'architecture (client serveur → routes →
service → slice → composants).

## Règles de travail
- Si `graphify-out/graph.json` existe, utilise `graphify query` d'abord ; sinon lis uniquement les
  fichiers cités. Annonce ton plan en 2-3 puces avant d'éditer. Modifications ciblées.
- Aucune nouvelle dépendance. Ne lis pas et ne modifie pas `.env`, `server/.philips-tv-token.json`.
- Textes en français. Cibles tactiles ≥ 44 px. `aria-label` sur les boutons icônes.
- Charte : fond `#0d0b1a`, surfaces `#17142b` / `#211c3d`, bordures `#2a2547`, texte `#ece9f6` /
  `#b7b1d3` / `#a49fc0`, accent `#7c5cff` (sélection, ON), ambre `#f5b453` (allumé). Utilise les tokens
  Tailwind déjà définis dans `src/index.css` (`bg-surface`, `text-muted`, `rounded-card`…) et les
  composants existants (`rooms/Switch44.jsx`, `rooms/VerticalSlider.jsx`) plutôt que des styles ad hoc.
  Titres de section en casse normale (pas de MAJUSCULES), pas de `font-display` hors logo.

## Partie A — Bugs (prioritaires, avec tests Vitest)

A1. Boucle de requêtes quand la TV est injoignable — `TvControlWidget.jsx` (~l. 197).
    L'effet relance `syncTvStatus()` tant que `tv.lastSeen` est vide ; or un échec ne renseigne jamais
    `lastSeen`, donc à chaque retour `syncing: false` l'effet relance une requête, à l'infini.
    → Ne déclencher qu'une seule synchro au montage du widget (ref « déjà tenté »), et ajouter dans
      le slice un champ `lastAttempt` + un anti-rebond : `syncTvStatus` ne fait rien si une synchro
      est en cours ou si la dernière tentative date de < 5 s (sauf appel explicite `{ force: true }`
      depuis le bouton « Réessayer » / « Rafraîchir »).

A2. « Mettre en veille » peut allumer la TV — `philipsTvClient.js`, `setPower(false)`.
    La touche `Standby` est une BASCULE. → Lire d'abord `powerstate` (ou `screenstate`) ; si la TV est
    déjà en veille, ne rien envoyer. Sinon essayer `POST powerstate {"powerstate":"Standby"}` ; en
    repli seulement, la touche `Standby`. Retourner `{ ok, method, alreadyInState }`.

A3. « Allumer » échoue alors que la TV s'est allumée — `setPower(true)`.
    Si `POST screenstate`/`powerstate` "On" réussit ET que l'état relu confirme l'allumage, retourner
    le succès sans exiger de MAC. Le WoL n'est tenté que si l'API n'a pas fonctionné ; l'erreur « MAC
    inconnue » n'est levée que dans ce cas. Si la TV est déjà allumée, ne rien envoyer.

A4. État `on` périmé quand la TV ne répond plus — `tvSlice.js`, branche `catch` de `syncTvStatus`
    (~l. 156). `on` garde sa dernière valeur, donc le bouton d'alimentation envoie une mise en veille
    à une TV éteinte. → Introduire un état explicite `tv.powerState` :
    `'on' | 'standby' | 'off' | 'unknown'` :
    - réponse OK → `'on'` ou `'standby'` selon `power` ;
    - TV appairée mais injoignable → `'off'` (et `devices.tv.on = false`) ;
    - jamais synchronisée → `'unknown'`.
    `toggleTvPower` se base sur `powerState` (`'on'` → veille, sinon → allumage).
    Côté serveur, `getStatus()` d'une TV appairée qui ne répond pas doit renvoyer **200**
    `{ available: false, paired: true, reachable: false, power: false }` au lieu d'une erreur 503,
    pour que le frontend distingue « éteinte/veille profonde » d'une vraie panne serveur.

A5. Robustesse du transport — `philipsTvClient.js`.
    - `rawWithFallback` : l'erreur du second essai doit aussi être convertie en
      `PhilipsTvUnavailableError` (sinon la route répond 502 au lieu de 503). Ne basculer de port que
      sur `ECONNREFUSED` (port fermé), pas sur `EHOSTUNREACH`/timeout (TV éteinte), et ne pas
      re-basculer en boucle : mémoriser le transport qui a fonctionné en dernier.
    - Les 8 appels de `getStatus()` partent en parallèle et partagent `challengeCache`/`authNc` :
      plusieurs 401 simultanés réinitialisent `nc` et peuvent faire rejeter des requêtes (nonce rejoué).
      → Exécuter les appels de statut **séquentiellement** (ou file d'attente de concurrence 1 pour
      toutes les requêtes authentifiées), et ne pas remettre `authNc` à 0 si le nonce est identique.
    - `setVolume` : borner `current` à `[min, max]` lus depuis l'état (60 en général), pas à 100.
    - `DEFAULT_TV_HOST` codé en dur (`192.168.1.194`) : le retirer ; l'hôte vient de `PHILIPS_TV_HOST`
      ou du fichier de jetons, sinon message clair « Renseigne PHILIPS_TV_HOST ». Mettre à jour
      `.env.example` (sans valeur réelle) et le README.

A6. Confidentialité — `tvSlice.js`, `sendTvText`.
    Le texte envoyé est écrit dans le journal d'activité (`texte « … »`) ; il peut s'agir d'un mot de
    passe. → Journaliser seulement « TV Philips · texte envoyé », sans contenu. Même règle pour les
    logs serveur (`PHILIPS_TV_DEBUG` ne doit pas afficher le contenu de `unicode`).

Tests Vitest à ajouter (en mockant `fetch` côté front et les fonctions de requête côté serveur si
nécessaire) : A1 (pas de seconde synchro en < 5 s), A2 (aucune touche envoyée si déjà en veille),
A3 (succès sans MAC quand l'API allume), A4 (transitions de `powerState`, `toggleTvPower`).

## Partie B — Intégration dans l'interface

B1. Carte TV dans la fiche Séjour — nouveau `src/components/rooms/RoomTvCard.jsx`, ajoutée à la liste
    `equipment` de `RoomsPage.jsx` (même format que `RoomClimateCard`). Contenu compact :
    - nom + état (« Allumée · HDMI 1 », « En veille », « Éteinte », « Non appairée ») avec point de
      couleur ; bouton d'alimentation rond 44 px (accent quand allumée) ;
    - volume : bouton sourdine 44 px + curseur horizontal + valeur en % (désactivés si pas allumée) ;
    - Ambilight : interrupteur `Switch44` + 2 boutons « Suivre la vidéo » / « Couleur fixe » ;
    - bouton « Télécommande » qui ouvre le panneau B2.
    TV non appairée → la carte affiche seulement « Appairer la TV » (flux PIN existant, voir B3).

B2. Télécommande — refondre `TvControlWidget.jsx` en panneau (feuille latérale à droite sur
    tablette/PC, feuille qui monte du bas sur téléphone), réutilisée par `DeviceOverlay` ET par la
    carte B1. Mise en page pour tenir sans défilement à 1100×640 :
    - colonne gauche : pavé directionnel 3×3 avec boutons 64 px (OK au centre en accent), en dessous
      Retour / Accueil / Sources / Lecture-pause en 48 px ;
    - colonne droite : volume (− / + 48 px, sourdine, curseur), chaînes (+ / −), sources HDMI si
      `capabilities.sources`, Ambilight (interrupteur, mode, 7 pastilles couleur de 40 px), et saisie
      de texte repliée derrière un bouton « Clavier ».
    - Retour haptique visuel au toucher (état `:active`), anti-double-envoi 150 ms par touche, et
      maintien appuyé sur Volume ± = répétition toutes les 250 ms.
    - Applique la charte (fin des couleurs `sky-*`, `slate-*`, titres en majuscules, `font-display`).

B3. Appairage depuis l'interface — garder le flux existant (`requestTvPairing` → PIN → `submitTvPin`)
    mais dans une petite modale claire en 3 étapes (« Allumez la TV » → « Saisissez le code affiché »
    → « TV appairée »), PIN en 4 cases de 56 px, message d'erreur lisible (PIN invalide, expiré).

B4. Scènes — dans `deviceSync.js`, ajouter `syncTv(device, patch)` appelé par `applyScene` (comme
    `syncHue`…), qui accepte dans `deviceStates['tv']` : `on`, `volumePercent`, `ambilight`
    (`{ power, mode, color }`). Mettre à jour `mockData.js` :
    - « Mode Cinéma » : TV allumée, Ambilight `{ power: 'On', mode: 'internal' }` (suivre la vidéo) ;
    - « Mode Nuit » et « Départ » : TV en veille (`on: false`), sans erreur si elle l'est déjà (A2).
    Mettre à jour la description affichée des scènes concernées.

B5. Accueil — ajouter une pastille « TV » sur le rendu Blender (`renduGroups.js`, nouvelle entrée
    avec `hotspot` au niveau de l'écran du séjour, appareil `'tv'`) : toucher = allumer/veille,
    appui long = ouvrir la télécommande. Pastille bleu clair lumineuse si allumée, contour gris sinon.
    Ajouter « TV allumée » à la phrase de résumé de l'accueil quand c'est le cas.

B6. Prise « Ensemble TV » — si l'appareil TV et une prise Kasa alimentent le même meuble TV (prise
    nommée « Ensemble TV » / « Cave à vin » dans `mockData.js`), afficher sous la carte TV un
    avertissement discret quand cette prise est coupée : « Prise du meuble TV coupée : la TV ne
    peut pas s'allumer ». Ne PAS lier automatiquement prise et TV (la prise alimente aussi la cave à vin).

## Vérification (obligatoire)
- `npm run lint`, `npm test` (nouveaux tests compris) et `npm run build` passent.
- Sans TV joignable (mode simulé) : ouvrir la fiche Séjour et la télécommande, vérifier dans l'onglet
  Réseau qu'il n'y a **aucune boucle de requêtes** (au plus une requête `/api/tv/status` par minute +
  les actions), et que la carte affiche « Éteinte » ou « Non appairée », jamais un état incohérent.
- Contrôle visuel à **1097×640**, **1280×800** et **390×844** : carte TV et télécommande sans
  chevauchement ni débordement, toutes les cibles ≥ 44 px.
- Termine par la liste des fichiers modifiés, et une checklist de tests à faire sur la vraie TV
  (appairage, veille → allumage, allumage → veille, volume, Ambilight, scène Cinéma, Wake-on-LAN
  avec « Switch On with Wi-Fi/LAN » activé).
```
