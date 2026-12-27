import { DEVICE_TYPES, LIGHT_DEVICE_TYPES } from './mockData';

/** Tarif de l'électricité utilisé pour les estimations de coût (€/kWh). */
export const ELECTRICITY_PRICE_PER_KWH = 0.2001;

/**
 * Puissance nominale (W, à 100 % de luminosité) des équipements non mesurés.
 * Valeurs constructeur arrondies : ampoule Hue White/Color 9 W, barre Hue Play
 * 6,5 W, ampoule Yeelight 9 W, ruban LED 2 m 14 W.
 */
export const ESTIMATED_DEVICE_W = {
  [DEVICE_TYPES.HUE]: 9,
  [DEVICE_TYPES.HUE_PLAY]: 6.5,
  [DEVICE_TYPES.YEELIGHT]: 9,
  [DEVICE_TYPES.YEELIGHT_STRIP]: 14,
};

/** Enceinte Alexa au repos (veille + écoute) : ~3 W, alimentée 24 h/24. */
export const ALEXA_IDLE_W = 3;

/**
 * Socle non instrumenté du logement : frigo, veilles et chargeurs. Le meuble
 * TV (TV, box, etc.) est modélisé à part dans POWER_GROUPS, d'où un socle
 * réduit à 40 W pour ne pas compter deux fois la TV et la box.
 */
export const BASE_LOAD_W = 40;

/**
 * Groupes de prises du meuble TV (deux multiprises sur deux prises murales).
 * Une multiprise est mesurée par une prise Matter (`plugId`), l'autre est
 * estimée à partir des profils ci-dessous. Les appareils déjà pilotés par
 * Orion sont référencés par `deviceId` : leur puissance estimée est alors
 * retirée des totaux « Lumières / Alexa » de la pièce pour éviter un doublon.
 * Un appareil qui a sa propre prise (`plugId` du profil) sort du groupe dès
 * qu'elle répond : elle le compte déjà.
 */
export const POWER_GROUPS = [
  {
    id: 'meuble-tv-1',
    name: 'Multiprise 1 · Serveur + FreeBox + Décodeur',
    shortName: 'Multiprise 1',
    room: 'sejour',
    plugId: null,
    devices: [
      // Sa propre prise le mesure ; 80 W ne sert que si elle ne répond pas.
      { id: 'serveur-debian', name: 'Serveur Debian', watts: 80, plugId: 'tplink-serveur' },
      { id: 'freebox-ultra', name: 'FreeBox Ultra', watts: 12 },
      { id: 'decodeur-free', name: 'Décodeur TV Free', watts: 8 },
    ],
  },
  {
    id: 'meuble-tv-2',
    name: 'Multiprise 2 · TV + Xbox + NAS + réseau',
    shortName: 'Multiprise 2',
    room: 'sejour',
    plugId: 'matter-prise-tv',
    devices: [
      // Étiquette énergie 65OLED760/12 : 102 kWh/1000 h (SDR), 89 kWh/1000 h (HDR).
      { id: 'tv', name: 'TV Philips 65OLED760', deviceId: 'tv', watts: 102, standbyWatts: 0.5 },
      // Xbox Series X : 153 W en jeu, 48 W en streaming/navigation, 13 W en
      // veille « démarrage rapide », 0,5 W en arrêt économie d'énergie.
      // On suit l'état de la TV : 48 W (streaming) quand elle est allumée,
      // 13 W de veille sinon.
      {
        id: 'xbox-series-x',
        name: 'Xbox Series X',
        deviceId: 'tv',
        watts: 48,
        standbyWatts: 13,
      },
      { id: 'nas-ugreen', name: 'NAS Ugreen DH2500', watts: 20 },
      { id: 'switch-ugreen', name: 'Switch Ugreen 5×2.5G', watts: 12 },
      { id: 'yeelight-tv', name: 'Yeelight TV', deviceId: 'yeelight-tv' },
      { id: 'hue-hub', name: 'Hub Philips Hue', watts: 1.5 },
      { id: 'hueplay-tv-gauche', name: 'Hue Play TV Gauche', deviceId: 'hueplay-tv-gauche' },
      { id: 'hueplay-tv-droite', name: 'Hue Play TV Droite', deviceId: 'hueplay-tv-droite' },
      { id: 'alexa-salon', name: 'Alexa Salon', deviceId: 'alexa-salon' },
      // Ampli Pioneer VSX-832 : 400 W max constructeur, ~100 W en usage réel
      // (volume modéré, quelques enceintes), 0,1–0,15 W en veille. Il s'allume
      // avec la TV : on suit donc l'état du device `tv`.
      {
        id: 'ampli-pioneer',
        name: 'Ampli Pioneer VSX-832',
        deviceId: 'tv',
        watts: 100,
        standbyWatts: 0.15,
      },
    ],
  },
];

const GROUP_PLUG_IDS = new Set(POWER_GROUPS.map((group) => group.plugId).filter(Boolean));
const GROUPED_DEVICE_IDS = new Set(
  POWER_GROUPS.flatMap((group) =>
    group.devices.map((device) => device.deviceId).filter(Boolean)
  )
);

/**
 * Charges fixes suivies sans prise : consommation stable, non pilotable,
 * intégrée au calcul comme une constante.
 *
 * Cave à vin : mesure du 3 au 11/12/2026 → 0,197 kWh/j en régime stable
 * (±6 % d'écart-type), soit 8,2 W de moyenne 24 h/24. La prise Kasa a été
 * réaffectée au PC ; la cave n'est donc plus mesurée. Prévoir ~0,3 kWh/j
 * en été (la constante actuelle est la moyenne de décembre).
 */
export const FIXED_LOADS = [
  {
    id: 'cave-a-vin',
    name: 'Cave à vin',
    room: 'sejour',
    watts: 8.2,
    kwhPerDay: 0.197,
    color: '#fbbf24',
  },
];

export const FIXED_LOAD_W = FIXED_LOADS.reduce((sum, load) => sum + load.watts, 0);
export const FIXED_LOAD_KWH_PER_DAY = FIXED_LOADS.reduce((sum, load) => sum + load.kwhPerDay, 0);

/** Prises avec compteur d'énergie : seuls équipements dont la consommation est réellement mesurée. */
export const isMeasuredPlug = (d) =>
  d.type === DEVICE_TYPES.TPLINK &&
  d.hasEmeter !== false &&
  d.offline !== true &&
  d.pending !== true;

/** Puissance instantanée totale (W) des prises mesurées allumées. */
export const measuredWatts = (devices) =>
  Object.values(devices).reduce((sum, d) => sum + (isMeasuredPlug(d) && d.on ? d.watts || 0 : 0), 0);

/**
 * Détail par prise joignable de la puissance mesurée (mêmes critères que
 * `measuredWatts`), pour l'historique par prise de la page Énergie.
 * @param {Record<string, Object>} devices
 * @returns {Record<string, number>}
 */
export function measuredPlugWatts(devices) {
  const plugs = {};
  for (const device of Object.values(devices)) {
    if (!isMeasuredPlug(device)) continue;
    plugs[device.id] = Math.round((device.on ? device.watts || 0 : 0) * 10) / 10;
  }
  return plugs;
}

/**
 * Puissance estimée (W) d'un équipement non instrumenté.
 * Lumières : nominal × luminosité si allumée ; Alexa : veille permanente.
 * Les prises et les appareils associés à une prise (clim) ne sont pas estimés
 * ici : leur puissance réelle est déjà mesurée.
 */
export function estimatedDeviceWatts(device) {
  if (!device || device.hiddenOnMap) return 0;
  if (isMeasuredPlug(device) || device.powerPlugId) return 0;

  if (LIGHT_DEVICE_TYPES.has(device.type)) {
    if (!device.on) return 0;
    const max = ESTIMATED_DEVICE_W[device.type] ?? 0;
    const brightness = Math.max(0, Math.min(100, device.brightness ?? 100));
    return max * (brightness / 100);
  }
  if (device.type === DEVICE_TYPES.ALEXA) return ALEXA_IDLE_W;
  return 0;
}

/**
 * Puissance d'un profil de multiprise. Les appareils déjà modélisés (TV,
 * Yeelight, Hue Play, Alexa) suivent leur état réel ; les autres utilisent
 * leur valeur typique ou de veille.
 */
function profileWatts(profile, devices) {
  if (profile.deviceId) {
    const device = devices[profile.deviceId];
    if (!device) return 0;
    if (
      profile.standbyWatts != null &&
      !LIGHT_DEVICE_TYPES.has(device.type) &&
      device.type !== DEVICE_TYPES.ALEXA
    ) {
      return device.on ? profile.watts ?? 0 : profile.standbyWatts;
    }
    return estimatedDeviceWatts(device);
  }
  if (profile.on === false) return profile.standbyWatts ?? 0;
  return profile.watts ?? 0;
}

/**
 * Estimation de la consommation du logement à l'instant présent :
 * puissance réellement mesurée par les prises + puissance estimée des
 * lumières et Alexas + socle non instrumenté (frigo, box, veilles).
 * Le chauffage, l'eau chaude et les appareils non suivis sont exclus.
 */
export function estimateConsumption(devices) {
  const rooms = new Map();
  const roomOf = (id) => {
    const key = id || 'sejour';
    if (!rooms.has(key)) {
      rooms.set(key, {
        measuredW: 0,
        lightW: 0,
        alexaW: 0,
        fixedW: 0,
        groupMeasuredW: 0,
        groupEstimatedW: 0,
        plugs: [],
        fixedLoads: [],
        powerGroups: [],
      });
    }
    return rooms.get(key);
  };

  let measuredW = 0;
  let lightsW = 0;
  let alexaW = 0;
  let fixedW = 0;
  let lightsOn = 0;
  let alexaCount = 0;

  // Libellé lisible des prises liées à un appareil (la prise clim → « Clim »).
  const plugLabels = new Map();
  for (const device of Object.values(devices)) {
    if (!device?.powerPlugId) continue;
    plugLabels.set(
      device.powerPlugId,
      device.type === DEVICE_TYPES.CLIM_MOBILE ? 'Clim' : device.name
    );
  }

  for (const device of Object.values(devices)) {
    if (!device) continue;

    if (isMeasuredPlug(device)) {
      if (GROUP_PLUG_IDS.has(device.id)) continue; // comptée via son groupe (meuble TV)
      const watts = device.on ? device.watts || 0 : 0;
      const room = roomOf(device.room);
      measuredW += watts;
      room.measuredW += watts;
      // Détail par prise pour le dépliage « Par pièce » (clim, verres, PC…).
      room.plugs.push({
        id: device.id,
        name: plugLabels.get(device.id) ?? device.name,
        watts,
      });
      continue;
    }

    // Prise avec compteur mais hors ligne / en synchro : on la garde dans le
    // détail de sa pièce avec son état, sans la compter dans la puissance.
    if (
      device.type === DEVICE_TYPES.TPLINK &&
      device.hasEmeter !== false &&
      !GROUP_PLUG_IDS.has(device.id)
    ) {
      roomOf(device.room).plugs.push({
        id: device.id,
        name: plugLabels.get(device.id) ?? device.name,
        watts: 0,
        offline: Boolean(device.offline),
        pending: Boolean(device.pending),
      });
      continue;
    }

    if (GROUPED_DEVICE_IDS.has(device.id)) continue; // compté via son groupe
    const watts = estimatedDeviceWatts(device);
    if (!watts) continue;
    if (LIGHT_DEVICE_TYPES.has(device.type)) {
      lightsW += watts;
      lightsOn += 1;
      roomOf(device.room).lightW += watts;
    } else if (device.type === DEVICE_TYPES.ALEXA) {
      alexaW += watts;
      alexaCount += 1;
      roomOf(device.room).alexaW += watts;
    }
  }

  // Charges fixes (cave à vin…) : rattachées à leur pièce (le séjour) pour que
  // le total de la pièce soit juste, mais listées à part dans le détail.
  for (const load of FIXED_LOADS) {
    fixedW += load.watts;
    const room = roomOf(load.room);
    room.fixedW += load.watts;
    room.fixedLoads.push({ id: load.id, name: load.name, watts: load.watts });
  }

  // Multiprises du meuble TV : la Sonoff mesure la seconde, la première est
  // estimée. Les appareils déjà modélisés (TV, Yeelight, Hue Play, Alexa) sont
  // comptés ici et pas dans « Lumières / Alexa » (voir GROUPED_DEVICE_IDS).
  let groupMeasuredW = 0;
  let groupEstimatedW = 0;
  const powerGroups = POWER_GROUPS.map((group) => {
    const plug = group.plugId ? devices[group.plugId] : null;
    const measured = Boolean(
      plug &&
        !plug.offline &&
        !plug.pending &&
        plug.hasEmeter !== false &&
        plug.hasMeter !== false
    );
    const deviceShares = group.devices
      .filter(({ plugId }) => !(devices[plugId] && isMeasuredPlug(devices[plugId])))
      .map((profile) => ({
        id: profile.id,
        name: profile.name,
        watts: profileWatts(profile, devices),
        estimated: true,
      }));
    const estimatedTotal = deviceShares.reduce((sum, device) => sum + device.watts, 0);
    const totalW = measured ? (plug.on ? plug.watts || 0 : 0) : estimatedTotal;
    const result = {
      id: group.id,
      name: group.name,
      shortName: group.shortName,
      room: group.room,
      measured,
      totalW,
      devices: deviceShares,
    };

    const room = roomOf(group.room);
    room.powerGroups.push(result);
    if (measured) {
      groupMeasuredW += totalW;
      room.groupMeasuredW += totalW;
    } else {
      groupEstimatedW += totalW;
      room.groupEstimatedW += totalW;
    }
    return result;
  });

  const totalMeasuredW = measuredW + groupMeasuredW;
  const estimatedW = lightsW + alexaW + fixedW + groupEstimatedW + BASE_LOAD_W;
  const totalW = totalMeasuredW + estimatedW;

  return {
    measuredW: totalMeasuredW,
    lightsW,
    alexaW,
    fixedW,
    fixedLoads: FIXED_LOADS,
    fixedKwhPerDay: FIXED_LOAD_KWH_PER_DAY,
    baseW: BASE_LOAD_W,
    groupMeasuredW,
    groupEstimatedW,
    powerGroups,
    estimatedW,
    totalW,
    lightsOn,
    alexaCount,
    byRoom: [...rooms.entries()]
      .map(([id, entry]) => ({
        id,
        measuredW: entry.measuredW + entry.groupMeasuredW,
        lightsW: entry.lightW,
        alexaW: entry.alexaW,
        fixedW: entry.fixedW,
        groupMeasuredW: entry.groupMeasuredW,
        groupEstimatedW: entry.groupEstimatedW,
        plugs: entry.plugs,
        fixedLoads: entry.fixedLoads,
        powerGroups: entry.powerGroups,
        estimatedW: entry.lightW + entry.alexaW + entry.fixedW + entry.groupEstimatedW,
        totalW:
          entry.measuredW +
          entry.groupMeasuredW +
          entry.lightW +
          entry.alexaW +
          entry.fixedW +
          entry.groupEstimatedW,
      }))
      .filter((room) => room.totalW > 0 || room.measuredW > 0 || room.plugs.length > 0)
      .sort((a, b) => b.totalW - a.totalW),
  };
}

export function formatWatts(watts) {
  if (watts == null || Number.isNaN(Number(watts))) return '—';
  const n = Number(watts);
  return n >= 100 ? `${Math.round(n)} W` : `${n.toFixed(1).replace('.', ',')} W`;
}

/** kWh → « 420 Wh » sous 1 kWh, « 1,25 kWh » au-dessus. */
export function formatEnergy(kwh) {
  if (kwh == null || Number.isNaN(Number(kwh))) return '—';
  const n = Number(kwh);
  if (n < 1) return `${Math.round(n * 1000)} Wh`;
  return `${n >= 100 ? Math.round(n) : n.toFixed(2).replace('.', ',')} kWh`;
}

export function formatCost(kwh) {
  if (kwh == null || Number.isNaN(Number(kwh))) return '—';
  return `${(Number(kwh) * ELECTRICITY_PRICE_PER_KWH).toFixed(2).replace('.', ',')} €`;
}
