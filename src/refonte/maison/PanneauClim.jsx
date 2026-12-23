import useOrionStore from '../../store/useOrionStore';
import useLayoutStore from '../../store/useLayoutStore';
import useRefonteStore from '../useRefonteStore';
import { Icone, Interrupteur, Segments } from '../elements';
import { TRACES } from '../traces';
import {
  MODES,
  SOUFFLES,
  ajusterConsigne,
  basculerClim,
  choisirMode,
  choisirSouffle,
  degres,
  etatClim,
} from './clim';

/** Panneau de commande de la clim. @param {{temperature: number|null}} props */
export default function PanneauClim({ temperature }) {
  const clim = useOrionStore((s) => s.devices['clim-mobile']);
  const actualiser = useOrionStore((s) => s.syncMideaStatus);
  const setPage = useLayoutStore((s) => s.setPage);
  const fermer = useRefonteStore((s) => s.fermerPanneau);
  const versProgramme = () => {
    useRefonteStore.getState().fermer();
    useRefonteStore.getState().setDetail('programme');
    setPage('air');
  };
  const c = etatClim(clim, temperature);
  const bloque = !c.joignable;

  return (
    <section aria-label="Climatisation" className="r-panneau r-entre">
      <div className="r-panneau-tete">
        <div>
          <h1 className="r-titre">Clim</h1>
          <p>
            {temperature != null && `Séjour, ${degres(temperature)}. `}
            {c.etat}.
          </p>
        </div>
        <Interrupteur nom="Climatisation" on={c.on} disabled={bloque} onClick={basculerClim} />
        <button type="button" className="r-bouton r-rond" onClick={fermer} aria-label="Fermer">
          <Icone trace={TRACES.fermer} taille={20} />
        </button>
      </div>

      {(clim.offline || clim.controlError) && (
        <div role="alert" className="r-alerte">
          <span>
            {clim.offline
              ? 'La clim ne répond pas.'
              : 'La dernière commande n’est pas passée.'}
          </span>
          <button type="button" className="r-bouton" onClick={() => actualiser()}>
            Réessayer
          </button>
        </div>
      )}

      <div className="r-consigne" data-eteinte={!c.on}>
        <button
          type="button"
          className="r-bouton r-rond"
          disabled={!c.reglable}
          onClick={() => ajusterConsigne(-0.5)}
          aria-label="Baisser la consigne"
        >
          −
        </button>
        <div role="status">
          <strong>{c.reglable ? degres(c.consigne) : '–'}</strong>
          <span>{c.sous}</span>
        </div>
        <button
          type="button"
          className="r-bouton r-rond"
          disabled={!c.reglable}
          onClick={() => ajusterConsigne(0.5)}
          aria-label="Monter la consigne"
        >
          +
        </button>
      </div>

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

      <button type="button" className="r-bouton" onClick={versProgramme}>
        Voir le programme
      </button>
    </section>
  );
}
