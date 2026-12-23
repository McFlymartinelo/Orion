import useOrionStore from '../../store/useOrionStore';
import useLayoutStore from '../../store/useLayoutStore';
import useRefonteStore from '../useRefonteStore';
import { Icone, Interrupteur } from '../elements';
import { TRACES } from '../traces';
import ReglagesClim from './ReglagesClim';
import { ajusterConsigne, basculerClim, degres, etatClim } from './clim';

/**
 * Panneau de commande de la clim.
 * @param {{temperature: number|null, onFermer?: Function}} props `onFermer` : feuille du téléphone.
 */
export default function PanneauClim({ temperature, onFermer }) {
  const clim = useOrionStore((s) => s.devices['clim-mobile']);
  const actualiser = useOrionStore((s) => s.syncMideaStatus);
  const setPage = useLayoutStore((s) => s.setPage);
  const fermerPanneau = useRefonteStore((s) => s.fermerPanneau);
  const fermer = onFermer ?? fermerPanneau;
  const versProgramme = () => {
    useRefonteStore.getState().fermer();
    // Sur le téléphone, le programme est rangé avec les autres programmations.
    useRefonteStore.getState().setDetail(onFermer ? 'programmes' : 'programme');
    setPage(onFermer ? 'settings' : 'air');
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

      <ReglagesClim />

      <button type="button" className="r-bouton" onClick={versProgramme}>
        Voir le programme
      </button>
    </section>
  );
}
