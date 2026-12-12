import { scenes } from '../../data/mockData';
import { logActivity } from './helpers';

/**
 * Scènes globales 1-tap (allumage / extinction).
 * @param {Function} set  Setter Zustand.
 * @param {Function} get  Getter Zustand.
 * @param {ReturnType<import('./deviceSync').createDeviceSync>} sync
 * @returns {Object}
 */
export function createScenesSlice(set, get, sync) {
  return {
    scenes,
    activeScene: null,

    /**
     * Applique une scène globale.
     * Si `scene.toggle` et déjà active → applique l'extinction
     * (`deviceStatesOff` ou `on: false`).
     * @param {string} sceneId
     */
    applyScene: (sceneId) => {
      const state = get();
      const scene = state.scenes.find((s) => s.id === sceneId);
      if (!scene) return;

      const turningOff = Boolean(scene.toggle && state.activeScene === sceneId);
      logActivity(
        `Scène « ${scene.label} »${turningOff ? ' · extinction' : ''}`,
        'scene'
      );
      const states = turningOff
        ? scene.deviceStatesOff ??
          Object.fromEntries(Object.keys(scene.deviceStates).map((id) => [id, { on: false }]))
        : scene.deviceStates;

      const devices = { ...state.devices };
      const queue = [];
      Object.entries(states).forEach(([deviceId, patch]) => {
        const device = devices[deviceId];
        if (!device) return;
        devices[deviceId] = { ...device, ...patch };
        queue.push([device, patch]);
      });
      set({ devices, activeScene: turningOff ? null : sceneId });

      // Les synchronisations partent après le set : Midea écrit `controlling`
      // immédiatement dans le store, ce qui serait écrasé depuis un updater.
      for (const [device, patch] of queue) {
        sync.syncHue(device, patch);
        sync.syncClimate(device, patch);
        sync.syncKasa(device, patch);
        sync.syncMatter(device, patch);
        sync.syncZigbee(device, patch);
        sync.syncYeelight(device, patch);
        sync.syncTv(device, patch);
      }
    },
  };
}
