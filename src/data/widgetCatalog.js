import {
  Activity,
  CalendarClock,
  CloudSun,
  Gauge,
  History,
  LayoutGrid,
  Lightbulb,
  Plug,
  Power,
  Radio,
  Sparkles,
  Snowflake,
  Thermometer,
  Wifi,
  Wind,
} from 'lucide-react';

/**
 * Catalogue des widgets du tableau de bord.
 *
 * group: 'existing' = disponible et fonctionnel dans l'application (branché sur les stores)
 *        'proposed' = réservé à un futur widget (aperçu, non fonctionnel)
 * minW / minH : taille minimale lisible (px) — defR : hauteur par défaut (lignes de 10 px)
 * room: le widget se règle sur une pièce (id de pièce du store, ou 'all')
 */
export const WIDGET_TYPES = {
  summary: {
    name: 'Vue d’ensemble',
    icon: LayoutGrid,
    desc: 'Lumières, prises et watts actifs',
    group: 'existing',
    minW: 250,
    minH: 100,
    defR: 11,
  },
  air: {
    name: 'Air & climat',
    icon: Wind,
    desc: 'Températures, humidité, CO₂ (Netatmo)',
    group: 'existing',
    minW: 250,
    minH: 100,
    defR: 15,
  },
  climate: {
    name: 'Climatisation',
    icon: Snowflake,
    desc: 'Consigne, marche/arrêt, mode',
    group: 'existing',
    minW: 240,
    minH: 100,
    defR: 11,
  },
  scenes: {
    name: 'Scènes rapides',
    icon: Sparkles,
    desc: 'Raccourcis vers vos ambiances',
    group: 'existing',
    minW: 230,
    minH: 100,
    defR: 11,
  },
  lights: {
    name: 'Éclairage d’une pièce',
    icon: Lightbulb,
    desc: 'Interrupteurs des lumières de la pièce',
    group: 'existing',
    minW: 240,
    minH: 90,
    defR: 13,
    room: true,
    defaultRoom: 'sejour',
  },
  plugs: {
    name: 'Prises & consommation',
    icon: Plug,
    desc: 'État et puissance instantanée (Kasa)',
    group: 'existing',
    minW: 240,
    minH: 100,
    defR: 12,
  },
  alexa: {
    name: 'Alexa',
    icon: Radio,
    desc: 'Volume et état des enceintes Echo',
    group: 'existing',
    minW: 230,
    minH: 100,
    defR: 11,
  },
  connections: {
    name: 'État des connexions',
    icon: Wifi,
    desc: 'Hue, Netatmo, Kasa, Tuya…',
    group: 'existing',
    minW: 220,
    minH: 90,
    defR: 12,
  },
  history: {
    name: 'Historique énergétique',
    icon: History,
    desc: 'Courbe de puissance mesurée sur 24 h',
    group: 'existing',
    minW: 240,
    minH: 100,
    defR: 15,
  },
  activity: {
    name: 'Journal des actions',
    icon: Activity,
    desc: 'Journal local des commandes et scènes',
    group: 'existing',
    minW: 230,
    minH: 90,
    defR: 15,
  },
  schedule: {
    name: 'Programmations',
    icon: CalendarClock,
    desc: 'Scènes et clim à heure fixe',
    group: 'existing',
    minW: 220,
    minH: 90,
    defR: 15,
  },
  weather: {
    name: 'Météo détaillée',
    icon: CloudSun,
    desc: 'Conditions et prévisions horaires',
    group: 'existing',
    minW: 240,
    minH: 100,
    defR: 14,
  },
  airquality: {
    name: 'Qualité de l’air',
    icon: Gauge,
    desc: 'Indice lisible et seuils CO₂',
    group: 'existing',
    minW: 190,
    minH: 100,
    defR: 14,
  },
  roomtemp: {
    name: 'Température d’une pièce',
    icon: Thermometer,
    desc: 'Capteur Zigbee ou Netatmo, humidité et confort',
    group: 'existing',
    minW: 190,
    minH: 100,
    defR: 13,
    room: true,
    defaultRoom: 'sejour',
  },
  shortcut: {
    name: 'Commande rapide',
    icon: Power,
    desc: 'Éteindre, mode absence, clim…',
    group: 'existing',
    minW: 230,
    minH: 100,
    defR: 13,
  },
};

/**
 * Disposition par défaut du tableau de bord « web / PC » : reproduit la
 * maquette large validée (plan à gauche, 3 colonnes de widgets à droite).
 *
 *   colonne A : Vue d'ensemble, Éclairage d'une pièce, Scènes rapides
 *   colonne B : Air & climat, Prises, Historique, Météo, Journal
 *   colonne C : Climatisation, Alexa, Température + Qualité de l'air,
 *               Programmations
 *
 * `col` (0, 1, 2) fixe la colonne quand la zone est assez large pour 3
 * colonnes ; en dessous, le moteur répartit automatiquement. `h` est en lignes
 * de 10 px (la densité réelle agrandit proportionnellement sur grand écran).
 * L'ordre dans une colonne = l'ordre d'empilement.
 */
// Ordre = ordre de placement (il garantit les colonnes ci-dessus). Il sert
// aussi de priorité quand l'écran est trop étroit pour respecter les 3
// colonnes : les widgets du haut sont placés en premier, les plus secondaires
// sont masqués en dernier.
export const DEFAULT_WIDGETS_WIDE = [
  { id: 'w-summary', type: 'summary', room: 'all', col: 0, h: 14 },
  { id: 'w-air', type: 'air', room: 'all', col: 1, h: 14 },
  { id: 'w-climate', type: 'climate', room: 'all', col: 2, h: 14 },
  { id: 'w-lights', type: 'lights', room: 'all', col: 0, h: 51 },
  { id: 'w-plugs', type: 'plugs', room: 'all', col: 1, h: 20 },
  { id: 'w-history', type: 'history', room: 'all', col: 1, h: 15 },
  { id: 'w-weather', type: 'weather', room: 'all', col: 1, h: 15 },
  { id: 'w-alexa', type: 'alexa', room: 'all', col: 2, h: 20 },
  { id: 'w-scenes', type: 'scenes', room: 'all', col: 0, h: 17 },
  // Température + Qualité de l'air se partagent la largeur d'une colonne.
  { id: 'w-roomtemp', type: 'roomtemp', room: 'sejour', col: 2, w: 2, h: 15 },
  { id: 'w-airquality', type: 'airquality', room: 'all', col: 2, w: 2, h: 15 },
  { id: 'w-schedule', type: 'schedule', room: 'all', col: 2, h: 17 },
  { id: 'w-activity', type: 'activity', room: 'all', col: 1, h: 18 },
];

/**
 * Disposition « tablette confort » (Pad Lite et écrans < 1600 px) : 6 widgets
 * seulement, pour agrandir le plan et les cartes. Les largeurs sont exprimées
 * sur la zone de droite (12 colonnes) : 5 + 7 en haut, 6 + 6 en bande basse.
 * `hLocked` fige les hauteurs (en lignes de 10 px) pour ce palier.
 */
export const DEFAULT_WIDGETS_COMPACT = [
  // colonne du milieu
  { id: 'w-summary', type: 'summary', room: 'all', w: 5, h: 16, hLocked: true },
  // grande colonne Éclairage
  { id: 'w-lights', type: 'lights', room: 'all', w: 7, h: 48, hLocked: true },
  { id: 'w-climate', type: 'climate', room: 'all', w: 5, h: 16, hLocked: true },
  { id: 'w-air', type: 'air', room: 'all', w: 5, h: 17, hLocked: true },
  // bande basse
  { id: 'w-alexa', type: 'alexa', room: 'all', w: 6, h: 13, hLocked: true },
  { id: 'w-plugs', type: 'plugs', room: 'all', w: 6, h: 13, hLocked: true },
];

/**
 * Quand l'écran est trop petit pour tout afficher, on retire d'abord les
 * widgets du bas, dans cet ordre (du plus dispensable au plus utile).
 * Ils restent dans la disposition : ils réapparaissent sur un écran plus grand.
 */
export const DROP_PRIORITY = ['activity', 'schedule', 'shortcut', 'roomtemp', 'scenes'];
