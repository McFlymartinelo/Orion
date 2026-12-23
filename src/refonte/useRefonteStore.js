import { create } from 'zustand';

/**
 * État d'affichage de la nouvelle interface (non conservé).
 * `panneau` : `null` = fiche de la pièce ouverte, sinon 'clim' ou 'tele'.
 */
const useRefonteStore = create((set) => ({
  /** `null` : suit l'heure ; 'jour' ou 'soir' : choisi à la main. */
  moment: null,
  piece: null,
  panneau: null,
  depart: false,
  setMoment: (moment) => set({ moment }),
  ouvrirPiece: (piece) => set({ piece, panneau: null }),
  /** Clim et télécommande sont au séjour : fermer y ramène, sauf depuis la vue générale. */
  ouvrirPanneau: (panneau) =>
    set((s) => ({ panneau, piece: 'sejour', retour: s.piece === 'sejour' ? 'sejour' : null })),
  fermerPanneau: () => set((s) => ({ panneau: null, piece: s.retour ?? null })),
  fermer: () => set({ piece: null, panneau: null }),
  setDepart: (depart) => set({ depart }),
}));

export default useRefonteStore;
