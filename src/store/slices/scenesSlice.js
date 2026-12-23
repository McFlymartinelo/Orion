import { scenes } from '../../data/mockData';
import useToastStore from '../useToastStore';
import { dropHueScene, logActivity } from './helpers';

const UNDO_KEYS = ['on', 'brightness', 'color', 'kelvin', 'mode', 'targetTemp', 'fanSpeed', 'ambilight', 'volumePercent'];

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
     * Un toast « Annuler » permet de revenir à l'état précédent.
     * @param {string} sceneId
     * @param {{toastMessage?: string, onUndo?: Function}} [options]
     */
    applyScene: (sceneId, options = {}) => {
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

      const previousActiveScene = state.activeScene;
      const previousById = {};
      for (const deviceId of Object.keys(states)) {
        if (state.devices[deviceId]) previousById[deviceId] = state.devices[deviceId];
      }

      const devices = { ...state.devices };
      const queue = [];
      Object.entries(states).forEach(([deviceId, patch]) => {
        const device = devices[deviceId];
        if (!device) return;
        devices[deviceId] = { ...device, ...patch };
        queue.push([device, patch]);
      });
      set({
        ...dropHueScene(state, queue.map(([device]) => device)),
        devices,
        activeScene: turningOff ? null : sceneId,
      });

      // Les synchronisations partent après le set : Midea écrit `controlling`
      // immédiatement dans le store, ce qui serait écrasé depuis un updater.
      const syncAll = (deviceList) => {
        for (const [device, patch] of deviceList) {
          sync.syncHue(device, patch);
          sync.syncClimate(device, patch);
          sync.syncKasa(device, patch);
          sync.syncMatter(device, patch);
          sync.syncZigbee(device, patch);
          sync.syncYeelight(device, patch);
          sync.syncTv(device, patch);
        }
      };
      syncAll(queue);

      const undo = () => {
        const currentState = get();
        const restored = {};
        const undoQueue = [];
        for (const [deviceId, previous] of Object.entries(previousById)) {
          const current = currentState.devices[deviceId];
          if (!current) continue;
          const patch = {};
          for (const key of UNDO_KEYS) {
            if (previous[key] !== current[key] && previous[key] !== undefined) {
              patch[key] = previous[key];
            }
          }
          if (Object.keys(patch).length) {
            restored[deviceId] = previous;
            undoQueue.push([previous, patch]);
          }
        }
        if (!Object.keys(restored).length) return;
        logActivity(`Annulation · scène « ${scene.label} »`, 'scene');
        set((stateNow) => ({
          devices: { ...stateNow.devices, ...restored },
          activeScene: previousActiveScene,
        }));
        syncAll(undoQueue);
        options.onUndo?.();
      };

      useToastStore.getState().show({
        message: options.toastMessage ?? `Scène « ${scene.label} » appliquée`,
        actionLabel: 'Annuler',
        onAction: undo,
        tone: 'success',
        durationMs: 7000,
      });
    },
  };
}
