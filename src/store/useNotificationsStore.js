import { create } from 'zustand';
import { lireJournal } from '../services/alertesApi';

const CLE = 'orion-bandeaux-fermes-v1';
const MAX_FERMES = 60;

function lireFermes() {
  try {
    const liste = JSON.parse(localStorage.getItem(CLE));
    return Array.isArray(liste) ? liste : [];
  } catch {
    return [];
  }
}

/** Une même alerte rappelée ou aggravée a droit à un nouveau bandeau. */
export const cleBandeau = (alerte) => `${alerte.id}/${alerte.alerteA}`;

/**
 * Alertes du serveur et bandeaux déjà fermés sur cet appareil.
 * `test` : alerte de test à montrer, reçue du serveur.
 */
const useNotificationsStore = create((set) => ({
  journal: [],
  calme: false,
  test: null,
  fermes: lireFermes(),

  appliquer: (etat) => {
    if (!Array.isArray(etat?.journal)) return;
    set({ journal: etat.journal, calme: Boolean(etat.calme) });
  },
  sync: async () => {
    try {
      useNotificationsStore.getState().appliquer(await lireJournal());
    } catch {
      /* serveur injoignable : on garde ce qui est affiché */
    }
  },
  montrerTest: (item) =>
    set({ test: { ...item, id: item.id ?? 'test', severity: 'info', alerteA: Date.now(), fin: null } }),

  fermer: (alertes) =>
    set((s) => {
      const fermes = [...new Set([...s.fermes, ...alertes.map(cleBandeau)])].slice(-MAX_FERMES);
      try {
        localStorage.setItem(CLE, JSON.stringify(fermes));
      } catch {
        /* stockage indisponible : le choix vaut jusqu'au rechargement */
      }
      return { fermes, test: null };
    }),
}));

export default useNotificationsStore;
