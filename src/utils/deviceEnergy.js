import { DEVICE_TYPES, LIGHT_DEVICE_TYPES } from '../data/mockData';
import {
  ALEXA_IDLE_W,
  FIXED_LOADS,
  estimatedDeviceWatts,
  isMeasuredPlug,
} from '../data/energy';

const OFFLINE = Object.freeze({
  powerW: null,
  dailyKwh: null,
  source: 'offline',
  detail: 'indisponible',
  todayKwh: null,
});

/**
 * Consommation d'un appareil, pour la fiche 3D et les pastilles d'info.
 *
 * - prise avec compteur : puissance et énergie réellement mesurées ;
 * - appareil relié à une prise (clim) : on lit la prise associée ;
 * - lumière / Alexa : estimation constructeur ;
 * - cave à vin : charge fixe déclarée dans `data/energy.js` ;
 * - TV : estimation liée à l'état réel de la dalle (allumée / veille).
 *
 * @param {Object|null} device
 * @param {Record<string, Object>} [devices] Tous les appareils (pour les prises liées).
 * @param {{tvState?: Object, profile?: Object}} [options]
 * @returns {{powerW: number|null, dailyKwh: number|null, source: string, detail: string, todayKwh: number|null}|null}
 */
export function deviceEnergy(device, devices = {}, options = {}) {
  if (!device) return null;
  const { tvState = null, profile = null } = options;
  const offline = Boolean(device.offline);

  // Cave à vin : constante suivie, jamais mesurée par une prise.
  if (device.type === DEVICE_TYPES.WINE_CELLAR) {
    const load =
      FIXED_LOADS.find((item) => item.id === device.fixedLoadId) ??
      FIXED_LOADS.find((item) => item.id === 'cave-a-vin') ??
      FIXED_LOADS[0];
    const powerW = load?.watts ?? device.watts ?? profile?.fixedWatts ?? 0;
    const dailyKwh =
      load?.kwhPerDay ?? profile?.fixedKwhPerDay ?? (powerW * 24) / 1000;
    return {
      powerW,
      dailyKwh,
      source: 'fixed',
      detail: 'charge fixe',
      todayKwh: null,
    };
  }

  // TV : l'état fiable vient de `tv` (jointSPACE / Cast), pas de `device.on`.
  if (device.type === DEVICE_TYPES.TV) {
    if (offline || tvState?.powerState === 'off') {
      return { powerW: 0, dailyKwh: 0, source: 'estimated', detail: 'éteinte', todayKwh: null };
    }
    const on = tvState ? tvState.powerState === 'on' : Boolean(device.on);
    const watts = on
      ? profile?.nominalWatts ?? 110
      : profile?.standbyWatts ?? 0.3;
    const hours = on ? profile?.hoursPerDay ?? 3.5 : 24;
    return {
      powerW: watts,
      dailyKwh: (watts * hours) / 1000,
      source: on ? 'estimated' : 'standby',
      detail: on ? 'estimation' : 'veille',
      todayKwh: null,
    };
  }

  // Clim (ou autre appareil) alimentée par une prise mesurée.
  if (device.powerPlugId) {
    const plug = devices[device.powerPlugId];
    if (plug && isMeasuredPlug(plug)) {
      const powerW = plug.on ? plug.watts || 0 : 0;
      const todayKwh = plug.energyKwh != null ? Number(plug.energyKwh) : null;
      return {
        powerW,
        dailyKwh: todayKwh ?? (powerW * 24) / 1000,
        source: 'measured',
        detail: `via ${plug.name}`,
        todayKwh,
      };
    }
    const powerW = device.on ? profile?.nominalWatts ?? 1100 : 0;
    return {
      powerW,
      dailyKwh: (powerW * (profile?.hoursPerDay ?? 3)) / 1000,
      source: 'estimated',
      detail: 'estimation',
      todayKwh: null,
    };
  }

  // Prise hors ligne / en cours de synchro : aucune mesure fiable à afficher.
  if (device.type === DEVICE_TYPES.TPLINK && (offline || device.pending)) {
    return OFFLINE;
  }

  // Prise avec compteur : mesure réelle (W et kWh du jour).
  if (isMeasuredPlug(device)) {
    if (offline || device.pending) return OFFLINE;
    const powerW = device.on ? device.watts || 0 : 0;
    const todayKwh = device.energyKwh != null ? Number(device.energyKwh) : null;
    return {
      powerW,
      dailyKwh: todayKwh,
      source: 'measured',
      detail: 'mesure prise',
      todayKwh,
    };
  }

  // Lumières : puissance nominale × luminosité.
  if (LIGHT_DEVICE_TYPES.has(device.type)) {
    if (offline) return OFFLINE;
    const powerW = estimatedDeviceWatts(device);
    return {
      powerW,
      dailyKwh: (powerW * (profile?.hoursPerDay ?? 2.5)) / 1000,
      source: 'estimated',
      detail: device.on ? 'estimation' : 'éteint',
      todayKwh: null,
    };
  }

  // Alexa : veille permanente, alimentée 24 h/24.
  if (device.type === DEVICE_TYPES.ALEXA) {
    if (offline) return OFFLINE;
    const powerW = profile?.idleWatts ?? ALEXA_IDLE_W;
    return {
      powerW,
      dailyKwh: (powerW * 24) / 1000,
      source: 'estimated',
      detail: 'veille permanente',
      todayKwh: null,
    };
  }

  if (offline) return OFFLINE;
  const powerW = device.on ? device.watts || 0 : 0;
  return {
    powerW,
    dailyKwh: powerW ? (powerW * (profile?.hoursPerDay ?? 2)) / 1000 : 0,
    source: 'estimated',
    detail: 'estimation',
    todayKwh: null,
  };
}
