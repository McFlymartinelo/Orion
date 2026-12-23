import { ChevronRight } from 'lucide-react';
import useLayoutStore from '../store/useLayoutStore';
import { toggleAwayMode } from '../utils/awayMode';
import StandbySettings from '../components/standby/StandbySettings';
import ComfortSettings from '../components/comfort/ComfortSettings';
import ConfigBackupSettings from '../components/settings/ConfigBackupSettings';

/**
 * Sections des réglages, partagées par la tablette et le téléphone.
 * @param {{telephone?: boolean}} props
 */
export function Reglages({ telephone = false }) {
  const setNewInterface = useLayoutStore((s) => s.setNewInterface);
  const setPage = useLayoutStore((s) => s.setPage);
  const absent = useLayoutStore((s) => s.awayMode);

  return (
    <div className="r-reglages">
      <section>
        <h2 className="r-titre">La maison</h2>
        <button
          type="button"
          role="switch"
          aria-checked={absent}
          onClick={toggleAwayMode}
          className="r-ligne"
        >
          <span>
            <strong>Mode absent</strong>
            <small>Coupe les lumières, la TV, les prises et la clim</small>
          </span>
          <span className="r-inter" aria-hidden="true" />
        </button>
        {!telephone && (
          <button type="button" className="r-ligne" onClick={() => setPage('rooms')}>
            <span>
              <strong>Toutes les pièces</strong>
              <small>Lampes, prises et enceintes, pièce par pièce</small>
            </span>
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        )}
      </section>

      <section>
        <h2 className="r-titre">Interface</h2>
        <button
          type="button"
          role="switch"
          aria-checked="true"
          onClick={() => setNewInterface(false)}
          className="r-ligne"
        >
          <span>
            <strong>Nouvelle interface</strong>
            <small>En travaux. Désactivez-la pour retrouver l’ancienne.</small>
          </span>
          <span className="r-inter" aria-hidden="true" />
        </button>
        <StandbySettings />
      </section>

      <section>
        <h2 className="r-titre">Confort et sauvegarde</h2>
        <ComfortSettings />
        <ConfigBackupSettings />
      </section>
    </div>
  );
}

/** Réglages de la tablette. */
export default function PageReglages() {
  return (
    <main className="r-page orion-scroll">
      <h1 className="r-titre">Réglages</h1>
      <Reglages />
    </main>
  );
}
