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

// Sur Titan OS, le port Cast met 11 s à fermer après la veille et 15–30 s à
// ouvrir après le réveil : on garde l'état demandé pendant cette fenêtre.
const TV_SETTLE_ON_MS = 35000;
const TV_SETTLE_OFF_MS = 15000;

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
  // Horodatage de la dernière commande d'alimentation : pendant la fenêtre de
  // stabilisation, un poll ne doit pas contredire l'état demandé.
  powerChangedAt: 0,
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
let powerVerifyTimers = [];

function clearPowerVerification() {
  powerVerifyTimers.forEach((timer) => clearTimeout(timer));
  powerVerifyTimers = [];
}

const WOL_HINT =
  'La TV ne s’est pas allumée après 30 s. Active « Switch On with Wi-Fi (WoWLAN) » (ou « Switch On with LAN ») dans Réglages → Sans fil et réseaux → Wired or Wi-Fi, et renseigne PHILIPS_TV_MAC dans .env.';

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
      const verifyPower = options?.verifyPower === true;
      // Pendant un allumage, ne jamais repasser à « off » avant la fin de la
      // fenêtre : Cast peut mettre 15–30 s à ouvrir.
      const confirmOnOnly = options?.confirmOnOnly === true;
      const state = get();
      const device = state.devices[TV_DEVICE_ID];
      if (!device?.tvId) return { skipped: true };

      // Une seule requête à la fois + anti-rebond : un échec ne renseigne pas
      // `lastSeen`, donc c'est `lastAttempt` qui protège de la boucle.
      if (state.tv.syncing) return { skipped: true };
      const now = Date.now();
      if (!force && state.tv.lastAttempt && now - state.tv.lastAttempt < TV_SYNC_DEBOUNCE_MS) {
        return { skipped: true };
      }

      set((current) => ({
        tv: { ...current.tv, syncing: true, lastAttempt: now },
      }));

      try {
        const status = await fetchTvStatus();
        // Le serveur renvoie 200 avec `available: false` quand la TV est
        // appairée mais injoignable : c'est un état « éteinte », pas une panne.
        const reachable = status.available !== false;
        const statusPowerState = powerStateFromStatus(status);
        set((current) => {
          const at = Date.now();
          const settleMs =
            current.tv.powerState === 'on' ? TV_SETTLE_ON_MS : TV_SETTLE_OFF_MS;
          const settling =
            !verifyPower &&
            current.tv.powerChangedAt > 0 &&
            at - current.tv.powerChangedAt < settleMs;
          // Pendant la fenêtre de stabilisation, on ne contredit pas l'état
          // demandé (le Cast met 11–30 s à suivre).
          const keepRequested =
            (settling && statusPowerState !== current.tv.powerState) ||
            (confirmOnOnly && statusPowerState !== 'on');
          const nextPowerState = keepRequested ? current.tv.powerState : statusPowerState;
          const nextOn = keepRequested
            ? Boolean(current.devices[TV_DEVICE_ID]?.on)
            : status.available
              ? Boolean(status.power)
              : false;
          return {
            tv: {
              ...current.tv,
              ...status,
              reachable,
              powerState: nextPowerState,
              powerChangedAt: keepRequested ? current.tv.powerChangedAt : 0,
              syncing: false,
              error: status.available ? status.error ?? null : status.error ?? 'TV injoignable',
              lastSeen: status.available ? at : current.tv.lastSeen,
            },
            devices: {
              ...current.devices,
              [TV_DEVICE_ID]: {
                ...current.devices[TV_DEVICE_ID],
                on: nextOn,
                pending: false,
                offline: keepRequested
                  ? Boolean(current.devices[TV_DEVICE_ID]?.offline)
                  : !status.available,
              },
            },
          };
        });
        return status;
      } catch (err) {
        set((current) => {
          const at = Date.now();
          const settleMs = current.tv.powerState === 'on' ? TV_SETTLE_ON_MS : TV_SETTLE_OFF_MS;
          const settling =
            !verifyPower &&
            current.tv.powerChangedAt > 0 &&
            at - current.tv.powerChangedAt < settleMs;
          const keepRequested = settling || (confirmOnOnly && current.tv.powerState === 'on');
          return {
            tv: {
              ...current.tv,
              available: false,
              reachable: false,
              syncing: false,
              error: err.message ?? 'TV injoignable',
              // TV appairée mais serveur/réseau en erreur → on considère la TV
              // éteinte ; jamais synchronisée → état inconnu.
              powerState: keepRequested
                ? current.tv.powerState
                : current.tv.paired
                  ? 'off'
                  : 'unknown',
              powerChangedAt: keepRequested ? current.tv.powerChangedAt : 0,
            },
            devices: {
              ...current.devices,
              [TV_DEVICE_ID]: {
                ...current.devices[TV_DEVICE_ID],
                on: keepRequested ? Boolean(current.devices[TV_DEVICE_ID]?.on) : false,
                pending: false,
                offline: true,
              },
            },
          };
        });
        return null;
      }
    },

    /**
     * Allume (API puis WoL) ou met en veille.
     * @param {boolean} on
     */
    setTvPower: (on) => {
      clearPowerVerification();
      const requestedAt = Date.now();
      logActivity(`TV Philips · ${on ? 'allumée' : 'en veille'}`);
      patchDevice({ on, offline: false });
      set((state) => ({
        tv: {
          ...state.tv,
          power: on,
          powerState: on ? 'on' : 'standby',
          powerChangedAt: requestedAt,
          error: null,
        },
      }));
      apiSetPower(on)
        .then((result) => {
          const already = Boolean(result?.alreadyInState);
          if (!on) {
            // Le Cast ferme ~11 s après la veille.
            powerVerifyTimers.push(
              setTimeout(async () => {
                const status = await get().syncTvStatus({ force: true, verifyPower: true });
                if (status?.skipped) return;
                if (status?.power === true) {
                  set((state) => ({
                    tv: { ...state.tv, error: 'La TV n’a pas confirmé la mise en veille.' },
                  }));
                }
              }, already ? 1500 : TV_SETTLE_OFF_MS)
            );
            return;
          }

          // Allumage : le Cast peut mettre 15–30 s à ouvrir. On garde l'état
          // optimiste « on » et on vérifie plusieurs fois, sans jamais repasser
          // à « off » avant la dernière tentative.
          const delays = already ? [1200] : [10000, 20000, 30000, TV_SETTLE_ON_MS];
          delays.forEach((delay, index) => {
            const last = index === delays.length - 1;
            powerVerifyTimers.push(
              setTimeout(async () => {
                const status = await get().syncTvStatus({
                  force: true,
                  verifyPower: true,
                  confirmOnOnly: true,
                });
                if (status?.skipped) return;
                if (status?.power === true) {
                  clearPowerVerification();
                  return;
                }
                if (last) {
                  clearPowerVerification();
                  patchDevice({ on: false, offline: true });
                  set((state) => ({
                    tv: {
                      ...state.tv,
                      powerState: 'off',
                      powerChangedAt: 0,
                      error: WOL_HINT,
                    },
                  }));
                }
              }, delay)
            );
          });
        })
        .catch((err) => {
          console.warn('[tv] power', err);
          clearPowerVerification();
          set((state) => ({
            tv: {
              ...state.tv,
              powerChangedAt: 0,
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
