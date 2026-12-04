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
 * Socle non instrumenté du logement : frigo, box internet/TV, veilles et
 * chargeurs. Valeur moyenne, ni mesurée ni pilotable par Orion.
 */
export const BASE_LOAD_W = 70;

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
 * Estimation de la consommation du logement à l'instant présent :
 * puissance réellement mesurée par les prises + puissance estimée des
 * lumières et Alexas + socle non instrumenté (frigo, box, veilles).
 * Le chauffage, l'eau chaude et les appareils non suivis sont exclus.
 */
export function estimateConsumption(devices) {
  const rooms = new Map();
  const roomOf = (id) => {
    const key = id || 'sejour';
    if (!rooms.has(key)) rooms.set(key, { measuredW: 0, lightW: 0, alexaW: 0 });
    return rooms.get(key);
  };

  let measuredW = 0;
  let lightsW = 0;
  let alexaW = 0;
  let lightsOn = 0;
  let alexaCount = 0;

  for (const device of Object.values(devices)) {
    if (!device) continue;

    if (isMeasuredPlug(device)) {
      const watts = device.on ? device.watts || 0 : 0;
      measuredW += watts;
      if (watts) roomOf(device.room).measuredW += watts;
      continue;
    }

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

  const estimatedW = lightsW + alexaW + BASE_LOAD_W;

  return {
    measuredW,
    lightsW,
    alexaW,
    baseW: BASE_LOAD_W,
    estimatedW,
    totalW: measuredW + estimatedW,
    lightsOn,
    alexaCount,
    byRoom: [...rooms.entries()]
      .map(([id, entry]) => ({
        id,
        measuredW: entry.measuredW,
        estimatedW: entry.lightW + entry.alexaW,
        totalW: entry.measuredW + entry.lightW + entry.alexaW,
      }))
      .filter((room) => room.totalW > 0)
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
