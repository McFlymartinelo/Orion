import useOrionStore from '../../store/useOrionStore';
import { roomClimate } from '../../utils/roomClimate';

const CLIM = 'clim-mobile';

/** Modes de la clim : `verbe` pour l'état, `trace` pour l'icône. */
export const MODES = {
  heat: {
    nom: 'Chauffer',
    verbe: 'Chauffe',
    consigne: true,
    couleur: '#ffb35c',
    trace: 'M12 3c1 4 6 5.5 6 11a6 6 0 01-12 0c0-2 1-3.500 2-4.500.3 1.800 1.200 2.700 2.200 3C9.500 8.500 10.500 5 12 3z',
  },
  cool: {
    nom: 'Rafraîchir',
    verbe: 'Rafraîchit',
    consigne: true,
    couleur: '#8fc4ff',
    trace: 'M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.500L12 7l2.500-2.500M9.500 19.500L12 17l2.500 2.500',
  },
  dry: {
    nom: 'Sécher',
    verbe: 'Sèche l’air',
    couleur: '#9fe0c8',
    trace: 'M12 3.500c3.500 4 6 7 6 10.500a6 6 0 01-12 0c0-3.500 2.500-6.500 6-10.500z',
  },
  fan: {
    nom: 'Ventiler',
    verbe: 'Brasse l’air',
    couleur: '#c9b8ff',
    trace: 'M3 9h11a3 3 0 10-3-3M3 14h15a3 3 0 11-3 3',
  },
};

export const ICONE_MARCHE = 'M12 3v9M6.3 7a8 8 0 1011.4 0';

/** Mode réglé depuis la télécommande de la clim : affiché, pas proposé. */
const AUTO = {
  nom: 'Automatique',
  verbe: 'Mode automatique',
  consigne: true,
  couleur: '#ffdca8',
  trace: ICONE_MARCHE,
};

export const SOUFFLES = [
  { valeur: 1, nom: 'Faible' },
  { valeur: 2, nom: 'Moyenne' },
  { valeur: 3, nom: 'Forte' },
];

/** 20,5 → « 20,5° », 21 → « 21° ». */
export const degres = (v) => `${v.toFixed(v % 1 ? 1 : 0).replace('.', ',')}°`;

/**
 * Température et humidité réellement mesurées dans une pièce, sinon `null` :
 * les valeurs de démonstration du store ne sont jamais montrées.
 * @param {Object} state État du store Orion.
 * @param {string} piece
 * @returns {{temperature: number, humidity: number|null}|null}
 */
export function mesureDe(state, piece) {
  const m = roomClimate(state, piece);
  if (m.temperature == null) return null;
  const clim = state.devices[CLIM];
  const fiable =
    m.source === 'zigbee' ||
    (m.source === 'netatmo' && state.netatmo.connected) ||
    (m.source === 'clim' && !clim.offline && !clim.pending);
  if (fiable) return { temperature: m.temperature, humidity: m.humidity };
  // Netatmo en panne : la sonde de la clim prend le relais.
  if (m.source === 'netatmo' && clim?.room === piece && !clim.offline && !clim.pending) {
    return Number.isFinite(clim.currentTemp) ? { temperature: clim.currentTemp, humidity: null } : null;
  }
  return null;
}

/**
 * Tout ce que la pastille, le panneau et la page affichent de la clim.
 * @param {Object} d Appareil `clim-mobile`.
 * @param {number|null} [temperature] Température mesurée au séjour.
 */
export function etatClim(d, temperature = null) {
  const joignable = !d.offline && !d.pending;
  const on = joignable && Boolean(d.on);
  const mode = MODES[d.mode] ?? AUTO;
  const consigne = d.targetTemp ?? 21;
  const verbe = mode.consigne ? `${mode.verbe} à ${degres(consigne)}` : mode.verbe;
  let etat = on ? verbe : 'Éteinte';
  if (!joignable) etat = d.pending ? 'Connexion…' : 'Ne répond pas';

  let sous = 'Consigne';
  const reste = d.mode === 'heat' ? consigne - temperature : temperature - consigne;
  if (!joignable) sous = 'Consigne inconnue';
  else if (!mode.consigne) sous = 'Sans consigne dans ce mode';
  else if (!on) sous = 'Consigne, clim éteinte';
  else if (temperature != null && (d.mode === 'heat' || d.mode === 'cool')) {
    sous =
      reste > 0.15
        ? `Encore ${reste.toFixed(1).replace('.', ',')}° à ${d.mode === 'heat' ? 'monter' : 'baisser'}`
        : 'Consigne atteinte';
  }
  return { joignable, on, mode, consigne, etat, sous, reglable: Boolean(mode.consigne) && joignable };
}

/** Allume ou éteint la clim. */
export const basculerClim = () => useOrionStore.getState().toggleDevice(CLIM);

/**
 * Degré entier suivant : la clim ne connaît que des pas de 1°.
 * Une demie héritée du programme rejoint l'entier voisin (20,5 donne 21 ou 20).
 * @param {number} consigne
 * @param {1|-1} sens
 */
export const degreSuivant = (consigne, sens) =>
  sens > 0 ? Math.floor(consigne) + 1 : Math.ceil(consigne) - 1;

/** Monte ou baisse la consigne de 1° et met la clim en marche au besoin. @param {1|-1} sens */
export function ajusterConsigne(sens) {
  const { devices, setClimateState } = useOrionStore.getState();
  const d = devices[CLIM];
  const patch = { targetTemp: degreSuivant(d.targetTemp ?? 21, sens) };
  if (!d.on) patch.on = true;
  setClimateState(CLIM, patch);
}

/** Choisit un mode et met la clim en marche. @param {string} mode */
export const choisirMode = (mode) =>
  useOrionStore.getState().setClimateState(CLIM, { on: true, mode });

/** @param {number} vitesse 1 à 3. */
export const choisirSouffle = (vitesse) => useOrionStore.getState().setFanSpeed(CLIM, vitesse);
