import {
  browseTv as apiBrowseTv,
  cancelTvPairing as apiCancelTvPairing,
  fetchTvStatus,
  grantTvPairing as apiGrantTvPairing,
  requestTvPairing as apiRequestTvPairing,
  sendTvKey as apiSendKey,
  sendTvText as apiSendText,
  setTvAmbilight as apiSetAmbilight,
  setTvPower as apiSetPower,
  setTvSource as apiSetSource,
  setTvVolume as apiSetVolume,
} from '../../services/tvApi';
import { logActivity } from './helpers';

const TV_DEVICE_ID = 'tv';

// Une synchro au montage + le polling 60 s : inutile de marteler une TV
// éteinte. Les actions explicites (boutons Réessayer / Rafraîchir, resynchro
// après commande) passent `{ force: true }`.
const TV_SYNC_DEBOUNCE_MS = 5000;

const INITIAL_TV = {
  available: false,
  paired: false,
  reachable: false,
  syncing: false,
  error: null,
  lastSeen: null,
  lastAttempt: null,
  // 'on' | 'standby' | 'off' | 'unknown' — ne jamais déduire l'état du seul
  // `devices.tv.on` (il reste périmé quand la TV ne répond plus).
  powerState: 'unknown',
  model: null,
  power: null,
  volume: null,
  activity: null,
  ambilight: null,
  capabilities: {},
};

const INITIAL_PAIRING = {
  phase: 'idle', // idle | pin | submitting | done
  error: null,
};

// Le curseur de volume met à jour l'UI à chaque déplacement mais n'envoie que
// la dernière valeur (une requête HTTP par mouvement serait inutile).
let volumeTimer = null;
let pendingVolume = null;

function flushVolume() {
  const level = pendingVolume;
  volumeTimer = null;
  pendingVolume = null;
  if (level != null) apiSetVolume({ level }).catch(console.warn);
}

// Après une commande, l'état réel de la TV met un instant à se stabiliser.
let resyncTimer = null;
let powerOnTimer = null;

const WOL_HINT =
  'La TV ne s’est pas allumée. Active « Switch On with Wi-Fi (WoWLAN) » (ou « Switch On with LAN ») dans Réglages → Sans fil et réseaux → Wired or Wi-Fi.';

function scheduleResync(get, delay = 1200) {
  if (resyncTimer) clearTimeout(resyncTimer);
  resyncTimer = setTimeout(() => {
    resyncTimer = null;
    // Resynchro volontaire après une commande : elle doit contourner
    // l'anti-rebond (mais il n'y a qu'un timer, donc pas de boucle).
    get().syncTvStatus({ force: true });
  }, delay);
}

function powerStateFromStatus(status) {
  // Une TV non appairée n'a jamais livré d'état : on ne prétend pas qu'elle
  // est éteinte. Une TV appairée mais injoignable est bien « off ».
  if (status?.paired === false && !status?.available) return 'unknown';
  if (!status?.available) return 'off';
  if (status.power === true) return 'on';
  if (status.power === false) return 'standby';
  return 'unknown';
}

/**
 * TV Philips 65OLED760 (jointSPACE local).
 * @param {Function} set  Setter Zustand.
 * @param {Function} get  Getter Zustand.
 * @returns {Object}
 */
export function createTvSlice(set, get) {
  const patchDevice = (patch) =>
    set((state) => {
      const device = state.devices[TV_DEVICE_ID];
      if (!device) return {};
      return {
        devices: {
          ...state.devices,
          [TV_DEVICE_ID]: { ...device, ...patch },
        },
      };
    });

  return {
    /** État de connexion et de lecture de la TV. */
    tv: { ...INITIAL_TV },

    /** Appairage en cours (PIN affiché sur la TV). */
    tvPairing: { ...INITIAL_PAIRING },

    /** Demande l'affichage du PIN sur la TV. */
    requestTvPairing: async () => {
      set((state) => ({ tvPairing: { ...state.tvPairing, phase: 'submitting', error: null } }));
      try {
        await apiRequestTvPairing();
        set({ tvPairing: { phase: 'pin', error: null } });
      } catch (err) {
        set({ tvPairing: { phase: 'idle', error: err.message ?? 'Appairage impossible' } });
      }
    },

    /**
     * Valide le PIN affiché sur la TV.
     * @param {string} pin
     */
    submitTvPin: async (pin) => {
      set((state) => ({ tvPairing: { ...state.tvPairing, phase: 'submitting', error: null } }));
      try {
        await apiGrantTvPairing(pin);
        set({ tvPairing: { phase: 'done', error: null } });
        logActivity('TV Philips · appairée');
        await get().syncTvStatus();
      } catch (err) {
        const message = err.message ?? 'Code PIN refusé';
        // 409/410 : la demande en mémoire a disparu (serveur redémarré) ou a
        // expiré. Le PIN affiché n'est plus valable : on revient à l'étape 1.
        const lost = /aucune demande|expir|perdue|409|410/i.test(message);
        set({
          tvPairing: {
            phase: lost ? 'idle' : 'pin',
            error: message,
          },
        });
      }
    },

    /** Annule la demande d'appairage en cours. */
    cancelTvPairing: () => {
      apiCancelTvPairing().catch(() => {});
      set({ tvPairing: { ...INITIAL_PAIRING } });
    },

    /**
     * Récupère l'état de la TV si elle est marquée `tvId` dans les devices.
     * @param {{force?: boolean}} [options] `force` ignore l'anti-rebond de 5 s.
     */
    syncTvStatus: async (options = {}) => {
      const force = options?.force === true;
      const state = get();
      const device = state.devices[TV_DEVICE_ID];
      if (!device?.tvId) return;

      // Une seule requête à la fois + anti-rebond : un échec ne renseigne pas
      // `lastSeen`, donc c'est `lastAttempt` qui protège de la boucle.
      if (state.tv.syncing) return;
      const now = Date.now();
      if (!force && state.tv.lastAttempt && now - state.tv.lastAttempt < TV_SYNC_DEBOUNCE_MS) {
        return;
      }

      set((current) => ({
        tv: { ...current.tv, syncing: true, lastAttempt: now },
      }));

      try {
        const status = await fetchTvStatus();
        // Le serveur renvoie 200 avec `available: false` quand la TV est
        // appairée mais injoignable : c'est un état « éteinte », pas une panne.
        const reachable = status.available !== false;
        const nextPowerState = powerStateFromStatus(status);
        set((current) => ({
          tv: {
            ...current.tv,
            ...status,
            reachable,
            powerState: nextPowerState,
            syncing: false,
            error: status.available ? status.error ?? null : status.error ?? 'TV injoignable',
            lastSeen: status.available ? Date.now() : current.tv.lastSeen,
          },
          devices: {
            ...current.devices,
            [TV_DEVICE_ID]: {
              ...current.devices[TV_DEVICE_ID],
              on: status.available ? Boolean(status.power) : false,
              pending: false,
              offline: !status.available,
            },
          },
        }));
      } catch (err) {
        set((current) => ({
          tv: {
            ...current.tv,
            available: false,
            reachable: false,
            syncing: false,
            error: err.message ?? 'TV injoignable',
            // TV appairée mais serveur/réseau en erreur → on considère la TV
            // éteinte ; jamais synchronisée → état inconnu.
            powerState: current.tv.paired ? 'off' : 'unknown',
          },
          devices: {
            ...current.devices,
            [TV_DEVICE_ID]: {
              ...current.devices[TV_DEVICE_ID],
              on: false,
              pending: false,
              offline: true,
            },
          },
        }));
      }
    },

    /**
     * Allume (API puis WoL) ou met en veille.
     * @param {boolean} on
     */
    setTvPower: (on) => {
      logActivity(`TV Philips · ${on ? 'allumée' : 'en veille'}`);
      patchDevice({ on, offline: false });
      set((state) => ({
        tv: {
          ...state.tv,
          power: on,
          powerState: on ? 'on' : 'standby',
        },
      }));
      apiSetPower(on)
        .then((result) => {
          if (!on) {
            scheduleResync(get, 900);
            return;
          }
          // La TV s'est peut-être déjà allumée via l'API (sans MAC) : on
          // resynchronise pour confirmer l'état réel.
          if (powerOnTimer) clearTimeout(powerOnTimer);
          powerOnTimer = setTimeout(async () => {
            powerOnTimer = null;
            await get().syncTvStatus({ force: true });
            if (get().tv.powerState !== 'on') {
              set((state) => ({ tv: { ...state.tv, error: WOL_HINT } }));
            }
          }, result?.alreadyInState ? 600 : 7000);
        })
        .catch((err) => {
          console.warn('[tv] power', err);
          set((state) => ({
            tv: {
              ...state.tv,
              error: err.message ?? WOL_HINT,
            },
          }));
        });
    },

    /** Bascule veille / allumé à partir de l'état réel (`powerState`). */
    toggleTvPower: () => {
      const powerState = get().tv.powerState;
      get().setTvPower(powerState === 'on' ? false : true);
    },

    /**
     * Envoie une touche (D-pad, Back, Home…).
     * @param {string} key
     */
    sendTvKey: (key) => {
      apiSendKey(key)
        .then(() => scheduleResync(get, 800))
        .catch((err) => console.warn('[tv] key', err));
    },

    /**
     * Envoie du texte au champ actif de la TV.
     * @param {string} text
     */
    sendTvText: (text) => {
      if (!text) return;
      // Le texte peut être un mot de passe : jamais dans le journal d'activité.
      logActivity('TV Philips · texte envoyé');
      apiSendText(text).catch((err) => console.warn('[tv] text', err));
    },

    /**
     * Règle le volume (0-100 %).
     * @param {number} percent
     */
    setTvVolumePercent: (percent) => {
      const volume = get().tv.volume;
      if (!volume) return;
      const pct = Math.max(0, Math.min(100, Math.round(percent)));
      const level = Math.round(volume.min + ((volume.max - volume.min) * pct) / 100);

      set((state) => ({
        tv: {
          ...state.tv,
          volume: { ...state.tv.volume, current: level, percent: pct, muted: false },
        },
      }));

      pendingVolume = level;
      if (volumeTimer) clearTimeout(volumeTimer);
      volumeTimer = setTimeout(flushVolume, 200);
    },

    /**
     * Active / coupe le son.
     * @param {boolean} [muted]
     */
    setTvMuted: (muted) => {
      const next = muted == null ? !get().tv.volume?.muted : Boolean(muted);
      set((state) => ({
        tv: { ...state.tv, volume: { ...state.tv.volume, muted: next } },
      }));
      apiSetVolume({ muted: next }).catch((err) => console.warn('[tv] mute', err));
    },

    /**
     * Change la source ("tv", "hdmi-1"…).
     * @param {string} source
     */
    setTvSource: (source) => {
      apiSetSource(source).catch((err) => console.warn('[tv] source', err));
      scheduleResync(get, 1500);
    },

    /**
     * Contrôle l'Ambilight.
     * @param {{power?: 'On'|'Off', mode?: string, color?: {r:number,g:number,b:number}}} patch
     */
    setTvAmbilight: (patch) => {
      set((state) => ({
        tv: {
          ...state.tv,
          ambilight: { ...state.tv.ambilight, ...patch },
        },
      }));
      apiSetAmbilight(patch)
        .then(() => scheduleResync(get, 1200))
        .catch((err) => console.warn('[tv] ambilight', err));
    },

    /** Ouvre une URL dans le navigateur de la TV. */
    browseTv: (url) => {
      apiBrowseTv(url).catch((err) => console.warn('[tv] browse', err));
    },
  };
}
