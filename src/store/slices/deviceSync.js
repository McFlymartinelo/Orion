import { syncAlexa } from '../../services/alexaApi';
import { syncKasa } from '../../services/kasaApi';
import { syncMatter } from '../../services/matterApi';
import { syncYeelight } from '../../services/yeelightApi';
import { syncZigbee } from '../../services/zigbeeApi';
import { syncClimate, syncHue } from './helpers';

/**
 * Applique un patch à un équipement après la réponse d'une intégration.
 * @param {Function} set  Setter Zustand.
 * @param {string} id
 * @param {Object} patch
 */
export function applyDevicePatch(set, id, patch) {
  set((state) => {
    const device = state.devices[id];
    if (!device) return {};
    return { devices: { ...state.devices, [id]: { ...device, ...patch } } };
  });
}

// Le curseur d'intensité met à jour le store à chaque déplacement (optimiste)
// mais n'envoie qu'une requête Hue / Yeelight par salve de 150 ms.
const brightnessTimers = new Map();

/**
 * Fabrique les fonctions de synchronisation d'un device vers ses intégrations.
 * Elles sont créées une seule fois par store, avec le `set` / `get` Zustand.
 * @param {Function} set  Setter Zustand.
 * @param {Function} get  Getter Zustand.
 * @returns {Object} Fonctions `syncHue`, `syncClimate`, `syncKasa`, `syncMatter`,
 *   `syncZigbee`, `syncYeelight`, `syncAlexa`, `syncTv` et `scheduleBrightnessSync`.
 */
export function createDeviceSync(set, get) {
  const applyResult = (id, patch) => applyDevicePatch(set, id, patch);

  const syncKasaDevice = (device, patch) => syncKasa(device, patch, applyResult);
  const syncMatterDevice = (device, patch) => syncMatter(device, patch, applyResult);
  const syncZigbeeDevice = (device, patch) => syncZigbee(device, patch, applyResult);
  const syncYeelightDevice = (device, patch) => syncYeelight(device, patch, applyResult);
  const syncAlexaDevice = (device, patch) => syncAlexa(device, patch, applyResult);
  const syncClimateDevice = (device, patch) => syncClimate(device, patch, applyResult);

  /**
   * Applique un patch de scène à la TV Philips : `on`, `volumePercent` et
   * `ambilight` ({ power, mode, color }). Les actions du slice TV gèrent
   * l'optimisme, le journal et la resynchro.
   * @param {Object} device
   * @param {{on?: boolean, volumePercent?: number, ambilight?: Object}} patch
   */
  const syncTvDevice = (device, patch) => {
    if (!device?.tvId || !patch) return;
    if (typeof patch.on === 'boolean') get().setTvPower(patch.on);
    if (patch.volumePercent != null) get().setTvVolumePercent(patch.volumePercent);
    if (patch.ambilight) get().setTvAmbilight(patch.ambilight);
  };

  const scheduleBrightnessSync = (device, value, on) => {
    const pending = brightnessTimers.get(device.id);
    const onBefore = pending?.onBefore ?? Boolean(device.on);
    if (pending?.timer) clearTimeout(pending.timer);

    const timer = setTimeout(() => {
      brightnessTimers.delete(device.id);
      const current = get().devices[device.id];
      if (!current) return;
      syncHue(current, { on, brightness: value });
      const yeelightPatch = { brightness: value };
      // set_brightness seul ne rallume pas un ruban éteint : on n'envoie on
      // que si l'état a réellement changé depuis le début du glissement.
      if (on !== onBefore) yeelightPatch.on = on;
      syncYeelightDevice(current, yeelightPatch);
    }, 150);

    brightnessTimers.set(device.id, { timer, onBefore });
  };

  return {
    applyResult,
    syncHue,
    syncClimate: syncClimateDevice,
    syncKasa: syncKasaDevice,
    syncMatter: syncMatterDevice,
    syncZigbee: syncZigbeeDevice,
    syncYeelight: syncYeelightDevice,
    syncAlexa: syncAlexaDevice,
    syncTv: syncTvDevice,
    scheduleBrightnessSync,
  };
}
