import '@fontsource-variable/bricolage-grotesque/wght.css';
import '@fontsource-variable/instrument-sans/wght.css';
import './refonte.css';
import './maison/maison.css';
import './pages.css';
import RoomsPage from '../components/RoomsPage';
import useLayoutStore from '../store/useLayoutStore';
import { useIsPhone } from '../hooks/useMediaQuery';
import { BarreTelephone, EnTete } from './Navigation';
import PageReglages from './PageReglages';
import PageConfort from './confort/PageConfort';
import PageEnergie from './energie/PageEnergie';
import DialogueDepart from './maison/DialogueDepart';
import PageMaison from './maison/PageMaison';
import Bandeau from './notifications/Bandeau';
import { PanneauNotifications } from './notifications/Notifications';
import { FeuilleDeProgrammation } from './telephone/Programmations';
import Telephone from './telephone/Telephone';
import useMoment from './useMoment';
import useRefonteStore from './useRefonteStore';

/**
 * Nouvelle interface : une application pour la tablette, une autre pour le téléphone.
 * @param {{ onSleep: () => void, veille?: boolean }} props
 */
export default function RefonteApp({ onSleep, veille = false }) {
  const page = useLayoutStore((s) => s.page);
  const telephone = useIsPhone();
  const { moment } = useMoment();
  const depart = useRefonteStore((s) => s.depart);
  const feuille = useRefonteStore((s) => s.feuille);
  const notifs = useRefonteStore((s) => s.notifs);
  const { fermerFeuille } = useRefonteStore.getState();
  // La page TV n'existe que sur le téléphone.
  const accueil = page === 'home' || page === 'tv';

  return (
    <div
      className="refonte relative flex h-full w-full flex-col"
      data-appareil={telephone ? 'telephone' : 'tablette'}
      data-moment={moment}
      data-page={accueil && !telephone ? 'maison' : page}
    >
      {!telephone && <EnTete onSleep={onSleep} />}
      <div className="flex min-h-0 flex-1 flex-col">
        {telephone ? (
          <Telephone />
        ) : page === 'settings' ? (
          <PageReglages />
        ) : page === 'rooms' ? (
          <RoomsPage />
        ) : page === 'air' ? (
          <PageConfort />
        ) : page === 'energy' ? (
          <PageEnergie />
        ) : (
          <PageMaison />
        )}
      </div>
      {telephone && <BarreTelephone />}
      {!telephone && feuille?.type === 'programmation' && (
        <FeuilleDeProgrammation cle={feuille.cle} onFermer={fermerFeuille} />
      )}
      {!telephone && notifs && <PanneauNotifications />}
      {!veille && <Bandeau />}
      {depart && <DialogueDepart />}
    </div>
  );
}
