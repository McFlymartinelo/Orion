import { useEffect, useRef } from 'react';
import useLayoutStore from '../../store/useLayoutStore';
import useRefonteStore from '../useRefonteStore';

/** Combien d'écrans sont ouverts au-dessus de l'accueil. */
const NOTIFS = { liste: 1, reglages: 2 };
const profondeur = ({ page }, { piece, detail, feuille, depart, notifs }) =>
  (page === 'home' ? 0 : 1) +
  (piece || detail ? 1 : 0) +
  (feuille || depart ? 1 : 0) +
  (NOTIFS[notifs] ?? 0);

/** Referme l'écran le plus haut. */
function reculer() {
  const s = useRefonteStore.getState();
  if (s.depart) s.setDepart(false);
  else if (s.feuille) s.fermerFeuille();
  else if (s.notifs === 'reglages') s.ouvrirNotifs('liste');
  else if (s.notifs) s.fermerNotifs();
  else if (s.piece || s.detail) s.fermer();
  else useLayoutStore.getState().setPage('home');
}

/**
 * Geste ou bouton retour d'Android : ferme ce qui est ouvert, écran par écran,
 * au lieu de quitter Orion.
 * @param {boolean} actif
 */
export default function useRetour(actif) {
  const page = useLayoutStore((s) => s.page);
  const niveau = useRefonteStore((s) => profondeur({ page }, s));
  const pousses = useRef(0);
  const ignorer = useRef(false);

  useEffect(() => {
    if (!actif) return undefined;
    const surRetour = () => {
      if (ignorer.current) {
        ignorer.current = false;
        return;
      }
      if (!pousses.current) return;
      pousses.current -= 1;
      reculer();
    };
    window.addEventListener('popstate', surRetour);
    return () => window.removeEventListener('popstate', surRetour);
  }, [actif]);

  useEffect(() => {
    if (!actif) return;
    while (pousses.current < niveau) {
      pousses.current += 1;
      window.history.pushState({ orion: pousses.current }, '');
    }
    if (pousses.current > niveau) {
      // Fermé depuis l'écran : on retire les étapes devenues inutiles.
      ignorer.current = true;
      window.history.go(niveau - pousses.current);
      pousses.current = niveau;
    }
  }, [actif, niveau]);
}
