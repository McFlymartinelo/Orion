import { useEffect } from 'react';
import useLayoutStore from '../../store/useLayoutStore';
import useOrionStore from '../../store/useOrionStore';
import PageConfort from '../confort/PageConfort';
import PageEnergie from '../energie/PageEnergie';
import PanneauClim from '../maison/PanneauClim';
import PanneauTele from '../maison/PanneauTele';
import { mesureDe } from '../maison/clim';
import { PIECES } from '../maison/lampes';
import { PageNotifications } from '../notifications/Notifications';
import useRefonteStore from '../useRefonteStore';
import { FeuilleAnnonce } from './Enceintes';
import Feuille from './Feuille';
import FeuilleLampe from './FeuilleLampe';
import MaisonTelephone from './MaisonTelephone';
import Plus from './Plus';
import { FeuilleDeProgrammation } from './Programmations';
import useRetour from './useRetour';
import './telephone.css';

function Feuilles() {
  const feuille = useRefonteStore((s) => s.feuille);
  const fermer = useRefonteStore((s) => s.fermerFeuille);
  const temperature = useOrionStore((s) => mesureDe(s, 'sejour')?.temperature ?? null);
  switch (feuille?.type) {
    case 'lampe':
      return <FeuilleLampe cle={feuille.cle} onFermer={fermer} />;
    case 'clim':
      return (
        <Feuille nom="Réglages de la clim" onFermer={fermer}>
          <PanneauClim temperature={temperature} onFermer={fermer} />
        </Feuille>
      );
    case 'annonce':
      return <FeuilleAnnonce onFermer={fermer} />;
    case 'programmation':
      return <FeuilleDeProgrammation cle={feuille.cle} onFermer={fermer} />;
    default:
      return null;
  }
}

/** Écrans du téléphone. */
export default function Telephone() {
  const page = useLayoutStore((s) => s.page);
  const setPage = useLayoutStore((s) => s.setPage);
  const notifs = useRefonteStore((s) => s.notifs);
  useRetour(page !== 'rooms');

  // Un lien « ?piece=sejour » ouvre la pièce sur l'accueil.
  useEffect(() => {
    if (page !== 'rooms') return;
    const id = new URLSearchParams(window.location.search).get('piece');
    window.history.replaceState(null, '', window.location.pathname);
    if (PIECES.some((p) => p.id === id)) useRefonteStore.getState().ouvrirPiece(id);
    setPage('home');
  }, [page, setPage]);

  return (
    <>
      {notifs ? (
        <PageNotifications />
      ) : page === 'tv' ? (
        <main className="r-tel-page">
          <PanneauTele page />
        </main>
      ) : page === 'air' ? (
        <PageConfort />
      ) : page === 'energy' ? (
        <PageEnergie />
      ) : page === 'settings' ? (
        <Plus />
      ) : (
        <MaisonTelephone />
      )}
      <Feuilles />
    </>
  );
}
