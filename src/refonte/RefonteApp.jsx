import '@fontsource-variable/bricolage-grotesque/wght.css';
import '@fontsource-variable/instrument-sans/wght.css';
import './refonte.css';
import './maison/maison.css';
import './pages.css';
import HomeScreen from '../components/home/HomeScreen';
import RoomsPage from '../components/RoomsPage';
import AirPage from '../components/AirPage';
import EnergyPage from '../components/EnergyPage';
import TvControlWidget from '../components/TvControlWidget';
import useLayoutStore from '../store/useLayoutStore';
import { useIsPhone } from '../hooks/useMediaQuery';
import { BarreTelephone, EnTete } from './Navigation';
import PageReglages from './PageReglages';
import PageConfort from './confort/PageConfort';
import PageEnergie from './energie/PageEnergie';
import PageMaison from './maison/PageMaison';
import useMoment from './useMoment';

function PageTv() {
  return (
    <main className="r-page orion-scroll">
      <h1 className="r-titre">TV</h1>
      <div style={{ marginTop: 20 }}>
        <TvControlWidget deviceId="tv" />
      </div>
    </main>
  );
}

/**
 * Nouvelle interface : habillage et navigation. Le téléphone affiche encore les
 * écrans actuels, remplacés étape par étape.
 * @param {{ onSleep: () => void }} props
 */
export default function RefonteApp({ onSleep }) {
  const page = useLayoutStore((s) => s.page);
  const telephone = useIsPhone();
  const { moment } = useMoment();
  const maison = !telephone && page === 'home';

  return (
    <div
      className="refonte relative flex h-full w-full flex-col"
      data-moment={telephone ? 'soir' : moment}
      data-page={maison ? 'maison' : page}
    >
      {!telephone && <EnTete onSleep={onSleep} />}
      <div className="flex min-h-0 flex-1 flex-col">
        {page === 'settings' ? (
          <PageReglages titre={telephone ? 'Plus' : undefined} />
        ) : page === 'tv' ? (
          <PageTv />
        ) : page === 'rooms' ? (
          <RoomsPage />
        ) : page === 'air' ? (
          telephone ? <AirPage /> : <PageConfort />
        ) : page === 'energy' ? (
          telephone ? <EnergyPage /> : <PageEnergie />
        ) : maison ? (
          <PageMaison />
        ) : (
          <HomeScreen />
        )}
      </div>
      {telephone && <BarreTelephone />}
    </div>
  );
}
