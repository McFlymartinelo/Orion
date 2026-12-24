import useOrionStore from '../../store/useOrionStore';
import { selectOfflineServices } from '../../store/selectors';

/** Services d'Orion ; `possede` : au moins un appareil en dépend. */
const SERVICES = [
  { id: 'hue', nom: 'Philips Hue', cle: 'hueId', relire: 'syncHueStatus' },
  { id: 'yeelight', nom: 'Yeelight', cle: 'yeelightId', relire: 'syncYeelightStatus' },
  { id: 'netatmo', nom: 'Netatmo', relire: 'syncNetatmo' },
  { id: 'zigbee', nom: 'Capteurs Zigbee', relire: 'syncZigbeeStatus' },
  { id: 'kasa', nom: 'Prises Kasa', cle: 'kasaId', relire: 'syncKasaStatus' },
  { id: 'matter', nom: 'Prises Matter', cle: 'matterId', relire: 'syncMatterStatus' },
  { id: 'midea', nom: 'Clim Midea', cle: 'mideaId', relire: 'syncMideaStatus' },
  { id: 'tuya', nom: 'Clim Tuya', cle: 'tuyaId', relire: 'syncTuyaStatus' },
  { id: 'alexa', nom: 'Alexa', cle: 'alexaId', relire: 'syncAlexaStatus' },
];

/**
 * État de chaque service relié.
 * @param {Object} state État du store Orion.
 * @returns {Array<{id: string, nom: string, ok: boolean, vu: number|null, etat?: string}>}
 */
export function lireServices(state) {
  const muets = new Set(selectOfflineServices(state).map((s) => s.id));
  const appareils = Object.values(state.devices);
  const lus = SERVICES.filter(({ id, cle }) => {
    if (cle) return appareils.some((d) => d[cle]);
    return id !== 'zigbee' || state.zigbee?.connected || muets.has('zigbee');
  }).map(({ id, nom }) => ({ id, nom, ok: !muets.has(id), vu: state[id]?.lastSeen ?? null }));
  const { tv } = state;
  // Une TV éteinte ne répond plus au réseau : ce n'est pas une panne.
  if (tv.paired) {
    const etat = tv.available ? 'En ligne' : 'Éteinte';
    lus.push({ id: 'tv', nom: 'TV Philips', ok: true, vu: null, etat });
  }
  return lus;
}

/** Interroge à nouveau tous les services. @returns {Promise<*>} */
export function toutVerifier() {
  const state = useOrionStore.getState();
  return Promise.allSettled([
    ...SERVICES.map((s) => state[s.relire]?.()),
    state.syncTvStatus({ force: true }),
  ]);
}
