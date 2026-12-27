import { initialDevices } from '../../data/mockData';
import useLayoutStore from '../../store/useLayoutStore';
import { PIECES } from '../maison/lampes';
import useRefonteStore from '../useRefonteStore';

/**
 * Endroit qui aide à régler l'alerte ; `liste` quand aucun ne s'impose.
 * @param {Object} alerte
 * @returns {{page?: string, piece?: string, clim?: boolean, liste?: boolean}}
 */
export function destinationDe({ type, sujet = '' }) {
  if (type === 'climate') return { page: 'air' };
  if (type === 'energy') return { page: 'energy' };
  if (type === 'heating' || sujet === 'panne-midea') return { page: 'home', clim: true };
  const piece = initialDevices[sujet.replace(/^panne-/, '')]?.room;
  if (PIECES.some((p) => p.id === piece)) return { page: 'home', piece };
  return { liste: true };
}

/**
 * Ouvre l'écran utile.
 * @param {Object} alerte
 * @param {boolean} telephone
 * @returns {boolean} `false` : c'est la liste qui s'est ouverte.
 */
export function allerVoir(alerte, telephone) {
  const { page, piece, clim, liste } = destinationDe(alerte);
  const refonte = useRefonteStore.getState();
  if (liste) {
    refonte.ouvrirNotifs('liste');
    return false;
  }
  refonte.fermer();
  useLayoutStore.getState().setPage(page);
  if (piece) refonte.ouvrirPiece(piece);
  if (clim && telephone) refonte.ouvrirFeuille('clim');
  else if (clim) refonte.ouvrirPanneau('clim');
  return true;
}
