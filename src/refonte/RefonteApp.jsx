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
import PageMaison from './maison/PageMaison';
import Telephone from './telephone/Telephone';
import useMoment from './useMoment';

/**
 * Nouvelle interface : une application pour la tablette, une autre pour le téléphone.
 * @param {{ onSleep: () => void }} props
 */
export default function RefonteApp({ onSleep }) {
  const page = useLayoutStore((s) => s.page);
  const telephone = useIsPhone();
  const { moment } = useMoment();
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
    </div>
  );
}
