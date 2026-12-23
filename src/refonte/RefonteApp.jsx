import '@fontsource-variable/bricolage-grotesque/wght.css';
import '@fontsource-variable/instrument-sans/wght.css';
import './refonte.css';
import HomeScreen from '../components/home/HomeScreen';
import RoomsPage from '../components/RoomsPage';
import AirPage from '../components/AirPage';
import EnergyPage from '../components/EnergyPage';
import TvControlWidget from '../components/TvControlWidget';
import useLayoutStore from '../store/useLayoutStore';
import { useIsPhone } from '../hooks/useMediaQuery';
import { BarreTelephone, EnTete } from './Navigation';
import PageReglages from './PageReglages';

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
 * Nouvelle interface : habillage et navigation. Les pages Maison, Confort,
 * Énergie et TV affichent encore les écrans actuels, remplacés étape par étape.
 * @param {{ onSleep: () => void }} props
 */
export default function RefonteApp({ onSleep }) {
  const page = useLayoutStore((s) => s.page);
  const telephone = useIsPhone();

  return (
    <div className="refonte flex h-full w-full flex-col">
      {!telephone && <EnTete onSleep={onSleep} />}
      <div className="flex min-h-0 flex-1 flex-col">
        {page === 'settings' ? (
          <PageReglages titre={telephone ? 'Plus' : undefined} />
        ) : page === 'tv' ? (
          <PageTv />
        ) : page === 'rooms' ? (
          <RoomsPage />
        ) : page === 'air' ? (
          <AirPage />
        ) : page === 'energy' ? (
          <EnergyPage />
        ) : (
          <HomeScreen />
        )}
      </div>
      {telephone && <BarreTelephone />}
    </div>
  );
}
