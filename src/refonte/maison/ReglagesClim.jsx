import useOrionStore from '../../store/useOrionStore';
import { Icone, Segments } from '../elements';
import { MODES, SOUFFLES, choisirMode, choisirSouffle, etatClim } from './clim';

/** Mode et souffle de la clim. */
export default function ReglagesClim() {
  const clim = useOrionStore((s) => s.devices['clim-mobile']);
  const c = etatClim(clim);
  const bloque = !c.joignable;

  return (
    <>
      <div role="group" aria-label="Mode" className="r-modes">
        {Object.entries(MODES).map(([id, m]) => (
          <button
            key={id}
            type="button"
            className="r-bouton"
            disabled={bloque}
            aria-pressed={c.on && clim.mode === id}
            onClick={() => choisirMode(id)}
          >
            <Icone trace={m.trace} />
            {m.nom}
          </button>
        ))}
      </div>

      <div className="r-souffle">
        <span>Souffle</span>
        <Segments
          nom="Souffle"
          choix={SOUFFLES}
          valeur={bloque ? null : clim.fanSpeed}
          onChoix={choisirSouffle}
          disabled={bloque}
        />
      </div>
    </>
  );
}
