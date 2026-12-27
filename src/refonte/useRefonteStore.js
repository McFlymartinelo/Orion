import { create } from 'zustand';

/**
 * État d'affichage de la nouvelle interface (non conservé).
 * `detail` : vue ouverte dans une page, 'programme' (Confort) ou 'historique' (Énergie).
 * `notifs` : notifications ouvertes, `null`, 'liste' ou 'reglages' (téléphone).
 * `feuille` : feuille du bas du téléphone, `{ type, cle? }`.
 * `panneau` : `null` = fiche de la pièce ouverte, sinon 'clim', 'cave' ou 'tele'.
 */
const useRefonteStore = create((set) => ({
  /** `null` : suit l'heure ; 'jour' ou 'soir' : choisi à la main. */
  moment: null,
  piece: null,
  panneau: null,
  depart: false,
  detail: null,
  feuille: null,
  notifs: null,
  setMoment: (moment) => set({ moment }),
  ouvrirPiece: (piece) => set({ piece, panneau: null }),
  /** Clim, cave et télécommande sont au séjour : fermer y ramène, sauf depuis la vue générale. */
  ouvrirPanneau: (panneau) =>
    set((s) => ({
      panneau,
      piece: 'sejour',
      // D'un panneau à l'autre, on garde le point de départ.
      retour: s.panneau ? s.retour : s.piece === 'sejour' ? 'sejour' : null,
    })),
  fermerPanneau: () => set((s) => ({ panneau: null, piece: s.retour ?? null })),
  fermer: () => set({ piece: null, panneau: null, detail: null, feuille: null, notifs: null }),
  setDepart: (depart) => set({ depart }),
  ouvrirNotifs: (notifs) => set({ notifs, feuille: null }),
  fermerNotifs: () => set({ notifs: null }),
  ouvrirFeuille: (type, cle) => set({ feuille: { type, cle } }),
  fermerFeuille: () => set({ feuille: null }),
  setDetail: (detail) => set({ detail }),
}));

export default useRefonteStore;
