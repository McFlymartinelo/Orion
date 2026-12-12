import { DEVICE_TYPES } from './mockData';

/**
 * Fiche « produit » d'un équipement : référence, accroche et caractéristiques
 * utiles au showcase 3D. Ces valeurs sont purement descriptives ; l'état et la
 * consommation réelle restent lus dans le store (voir `utils/deviceEnergy.js`).
 *
 * `kind` choisit le modèle 3D dans `components/device3d/models.jsx`.
 */
export const DEVICE_PROFILES = {
  tv: {
    kind: 'tv',
    model: 'Philips 65OLED760/12',
    tagline: 'OLED 65" · 4K · Ambilight 3 côtés',
    accent: '#38bdf8',
    // Échelle du showcase : cadrer la dalle et son pied sans rogner le haut.
    fit: 1.08,
    // Puissance typique d'un OLED 65" en SDR, et veille réseau.
    nominalWatts: 110,
    standbyWatts: 0.3,
    hoursPerDay: 3.5,
    specs: [
      { label: 'Dalle', value: 'OLED 65"' },
      { label: 'Résolution', value: '4K UHD' },
      { label: 'Ambilight', value: '3 côtés' },
    ],
  },
  'cave-a-vin': {
    kind: 'wine-cellar',
    model: 'Cave à vin de service',
    tagline: 'Charge fixe · 12 °C · non pilotable',
    accent: '#fbbf24',
    fit: 0.82,
    tempC: 12.5,
    fixedWatts: 8.2,
    fixedKwhPerDay: 0.197,
    // La cave tourne en continu : l'énergie « par jour » est une constante.
    hoursPerDay: 24,
    specs: [
      { label: 'Température', value: '12,5 °C' },
      { label: 'Suivi', value: 'Charge fixe' },
      { label: 'Pilotage', value: 'Non' },
    ],
  },
};

/** Profils par défaut, utilisés quand l'appareil n'a pas de fiche dédiée. */
const TYPE_PROFILES = {
  [DEVICE_TYPES.TV]: DEVICE_PROFILES.tv,
  [DEVICE_TYPES.WINE_CELLAR]: DEVICE_PROFILES['cave-a-vin'],
  [DEVICE_TYPES.CLIM_MOBILE]: {
    kind: 'clim',
    model: 'Midea PortaSplit',
    tagline: 'Climatiseur mobile · 3 500 W froid',
    accent: '#a78bfa',
    // Deux blocs côte à côte (unité intérieure + groupe extérieur) : cadrer large.
    fit: 0.86,
    nominalWatts: 1_100,
    hoursPerDay: 3,
    specs: [
      { label: 'Froid', value: '3 500 W' },
      { label: 'Format', value: 'Mobile' },
      { label: 'Pilotage', value: 'LAN' },
    ],
  },
  [DEVICE_TYPES.TPLINK]: {
    kind: 'plug',
    model: 'Prise connectée TP-Link',
    tagline: 'Kasa · compteur d’énergie intégré',
    accent: '#a3e635',
    specs: [
      { label: 'Type', value: 'HS110' },
      { label: 'Mesure', value: 'W / kWh' },
      { label: 'Liaison', value: 'Wi-Fi' },
    ],
  },
  [DEVICE_TYPES.ALEXA]: {
    kind: 'alexa',
    model: 'Amazon Echo',
    tagline: 'Enceinte connectée · Alexa',
    accent: '#38bdf8',
    idleWatts: 3,
    specs: [
      { label: 'Assistant', value: 'Alexa' },
      { label: 'Veille', value: '3 W' },
      { label: 'Liaison', value: 'Cloud' },
    ],
  },
  [DEVICE_TYPES.HUE]: {
    kind: 'bulb',
    model: 'Ampoule Philips Hue',
    tagline: 'Blanc réglable & couleur',
    accent: '#ffb877',
    nominalWatts: 9,
    hoursPerDay: 2.5,
    specs: [
      { label: 'Culot', value: 'E27' },
      { label: 'Couleurs', value: '16 M' },
      { label: 'Liaison', value: 'Zigbee' },
    ],
  },
  [DEVICE_TYPES.HUE_PLAY]: {
    kind: 'light-bar',
    model: 'Philips Hue Play',
    tagline: 'Barre lumineuse TV · 6,5 W',
    accent: '#dc2626',
    nominalWatts: 6.5,
    hoursPerDay: 2.5,
    specs: [
      { label: 'Format', value: 'Barre' },
      { label: 'Usage', value: 'TV / bureau' },
      { label: 'Liaison', value: 'Zigbee' },
    ],
  },
  [DEVICE_TYPES.YEELIGHT]: {
    kind: 'bulb',
    model: 'Ampoule Yeelight',
    tagline: 'Blanc réglable · LAN',
    accent: '#7dd3fc',
    nominalWatts: 9,
    hoursPerDay: 2.5,
    specs: [
      { label: 'Culot', value: 'E27' },
      { label: 'Blancs', value: 'Réglables' },
      { label: 'Liaison', value: 'Wi-Fi' },
    ],
  },
  [DEVICE_TYPES.YEELIGHT_STRIP]: {
    kind: 'strip',
    model: 'Ruban LED Yeelight',
    tagline: 'Ruban connecté · 14 W',
    accent: '#facc15',
    nominalWatts: 14,
    hoursPerDay: 2.5,
    specs: [
      { label: 'Format', value: 'Ruban' },
      { label: 'Couleurs', value: 'RGB' },
      { label: 'Liaison', value: 'Wi-Fi' },
    ],
  },
  [DEVICE_TYPES.TRV]: {
    kind: 'trv',
    model: 'Tête thermostatique',
    tagline: 'SONOFF TRVZB · Zigbee',
    accent: '#fb923c',
    specs: [
      { label: 'Type', value: 'TRV' },
      { label: 'Pile', value: 'AA' },
      { label: 'Liaison', value: 'Zigbee' },
    ],
  },
};

const GENERIC_PROFILE = {
  kind: 'generic',
  model: 'Équipement connecté',
  tagline: 'Appareil du logement',
  accent: '#9d85ff',
  specs: [],
};

/**
 * Fiche d'un équipement : fiche dédiée par id, sinon profil de son type.
 * @param {Object|null} device
 * @returns {Object}
 */
export function deviceProfile(device) {
  if (!device) return GENERIC_PROFILE;
  return DEVICE_PROFILES[device.id] ?? TYPE_PROFILES[device.type] ?? GENERIC_PROFILE;
}

/** Couleur d'accent d'un appareil (fiche, halo 3D, pastilles). */
export function deviceAccent(device, profile = deviceProfile(device)) {
  return device?.color || profile?.accent || GENERIC_PROFILE.accent;
}
