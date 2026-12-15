// Synchronisation des programmations entre le store local et le serveur.
// Le serveur est la source de vérité dès qu'il a été initialisé : il exécute
// les programmations même tablette éteinte. Hors ligne, on garde le
// programmateur local (`useScheduler`).

import useScheduleStore from '../store/useScheduleStore';
import { fetchServerSchedules, saveServerSchedules } from './scheduleApi';

let lastSyncedJson = null;
let pushTimer = null;
let unsubscribe = null;
let active = false;
let refreshing = null;

const serialize = (schedules) => JSON.stringify(schedules ?? []);

async function pushNow() {
  if (!active) return false;
  const schedules = useScheduleStore.getState().schedules;
  try {
    const saved = await saveServerSchedules(schedules);
    lastSyncedJson = serialize(saved?.schedules ?? schedules);
    useScheduleStore.getState().setServerStatus(true);
    return true;
  } catch {
    return false;
  }
}

/**
 * Relit les programmations du serveur. Si le serveur n'a encore jamais été
 * initialisé, on lui pousse la liste locale. En cas d'échec, on repasse en
 * mode local (`serverManaged: false`).
 * @returns {Promise<Object|null>}
 */
export function refreshSchedulesFromServer() {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    try {
      const remote = await fetchServerSchedules();
      active = true;
      if (remote?.initialized) {
        const json = serialize(remote.schedules);
        if (json !== lastSyncedJson) {
          lastSyncedJson = json;
          useScheduleStore.getState().replaceFromServer(remote.schedules);
        }
        useScheduleStore.getState().setServerStatus(true);
      } else if (!lastSyncedJson) {
        await pushNow();
      }
      return remote;
    } catch {
      useScheduleStore.getState().setServerStatus(false);
      return null;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

/**
 * Démarre la synchro : lecture initiale puis envoi différé (500 ms) à chaque
 * modification locale. Retourne une fonction d'arrêt.
 * @returns {() => void}
 */
export function startScheduleSync() {
  if (unsubscribe) return () => {};
  refreshSchedulesFromServer();

  unsubscribe = useScheduleStore.subscribe((state, prev) => {
    if (state.schedules === prev.schedules) return;
    const json = serialize(state.schedules);
    if (json === lastSyncedJson) return;
    if (!active) return;
    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = setTimeout(() => {
      pushTimer = null;
      pushNow();
    }, 500);
  });

  return () => {
    unsubscribe?.();
    unsubscribe = null;
    active = false;
    lastSyncedJson = null;
    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = null;
  };
}
