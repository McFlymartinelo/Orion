import { useEffect } from 'react';
import useOrionStore from '../store/useOrionStore';
import useRealtimeStore from '../store/useRealtimeStore';
import useClimateProgramStore from '../store/useClimateProgramStore';
import useNotificationsStore from '../store/useNotificationsStore';
import useWeatherStore from '../store/useWeatherStore';
import { refreshSchedulesFromServer } from '../services/scheduleSync';

// Regroupe les rafales d'événements (ex. scène qui touche 8 lampes) avant de
// relancer une synchro.
const DEBOUNCE_MS = 150;
const pending = new Map();

function scheduleCall(key, fn) {
  if (pending.has(key)) clearTimeout(pending.get(key));
  pending.set(
    key,
    setTimeout(() => {
      pending.delete(key);
      try {
        Promise.resolve(fn()).catch(() => {});
      } catch {
        /* une synchro ne doit jamais casser le flux */
      }
    }, DEBOUNCE_MS)
  );
}

const store = () => useOrionStore.getState();

const RESOURCE_HANDLERS = {
  netatmo: () => store().syncNetatmo(),
  hue: () => store().syncHueStatus(),
  kasa: () => store().syncKasaStatus(),
  matter: () => store().syncMatterStatus(),
  midea: () => store().syncMideaStatus(),
  tuya: () => store().syncTuyaStatus(),
  yeelight: () => store().syncYeelightStatus(),
  alexa: () => store().syncAlexaStatus(),
  tv: () => store().syncTvStatus(),
  zigbee: () => store().syncZigbeeStatus(),
  climate: () => useClimateProgramStore.getState().fetchProgram({ force: true }),
  weather: () => useWeatherStore.getState().syncWeather({ force: true }),
  notifications: () => useNotificationsStore.getState().sync(),
};

function refreshAll() {
  for (const [resource, handler] of Object.entries(RESOURCE_HANDLERS)) {
    scheduleCall(resource, handler);
  }
  refreshSchedulesFromServer();
}

function handleState(resource) {
  if (resource === 'all') {
    refreshAll();
    return;
  }
  if (resource === 'schedules') return; // événement dédié `schedules`
  const handler = RESOURCE_HANDLERS[resource];
  if (handler) scheduleCall(resource, handler);
}

/**
 * Ouvre une connexion SSE vers `/api/events` et resynchronise les stores à
 * chaque changement poussé par le serveur. En cas de coupure, le navigateur
 * se reconnecte automatiquement (EventSource) et les pollings reprennent leur
 * cadence normale (voir `useRealtimeStore`).
 */
export default function useRealtime() {
  useEffect(() => {
    if (typeof EventSource === 'undefined') return undefined;
    let closed = false;
    let source = null;

    const connect = () => {
      if (closed) return;
      source = new EventSource('/api/events');
      source.onopen = () => {
        useRealtimeStore.getState().setConnected(true);
        // Rattrapage après une coupure : états + programmations.
        refreshAll();
      };
      source.onerror = () => {
        useRealtimeStore.getState().setConnected(false);
      };
      source.addEventListener('hello', () => {
        useRealtimeStore.getState().setConnected(true);
      });
      source.addEventListener('state', (event) => {
        try {
          const data = JSON.parse(event.data);
          useRealtimeStore.getState().noteEvent();
          handleState(data.resource);
        } catch {
          /* trame invalide ignorée */
        }
      });
      source.addEventListener('schedules', () => {
        useRealtimeStore.getState().noteEvent();
        scheduleCall('schedules', refreshSchedulesFromServer);
      });
      const surNotification = (nom, appliquer) =>
        source.addEventListener(nom, (event) => {
          useRealtimeStore.getState().noteEvent();
          try {
            appliquer(JSON.parse(event.data));
          } catch {
            /* trame invalide ignorée */
          }
        });
      surNotification('notifications', useNotificationsStore.getState().appliquer);
      surNotification('notification-test', useNotificationsStore.getState().montrerTest);
    };

    connect();
    return () => {
      closed = true;
      source?.close();
      for (const timer of pending.values()) clearTimeout(timer);
      pending.clear();
      useRealtimeStore.getState().setConnected(false);
    };
  }, []);
}
