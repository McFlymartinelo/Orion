import { useEffect } from 'react';
import useClimateProgramStore from '../../store/useClimateProgramStore';
import { activateAwayMode } from '../../utils/awayMode';
import useRefonteStore from '../useRefonteStore';

/** Confirmation avant de tout couper. */
export default function DialogueDepart() {
  const setDepart = useRefonteStore((s) => s.setDepart);
  const ouvrirPiece = useRefonteStore((s) => s.ouvrirPiece);
  const chauffage = useClimateProgramStore((s) => Boolean(s.program?.enabled));
  const annuler = () => setDepart(false);

  useEffect(() => {
    const surTouche = (e) => e.key === 'Escape' && setDepart(false);
    document.addEventListener('keydown', surTouche);
    return () => document.removeEventListener('keydown', surTouche);
  }, [setDepart]);

  const partir = () => {
    activateAwayMode();
    ouvrirPiece(null);
    annuler();
  };

  return (
    <div className="r-voile" onClick={(e) => e.target === e.currentTarget && annuler()}>
      <section role="dialog" aria-modal="true" aria-labelledby="r-depart">
        <h1 id="r-depart" className="r-titre">
          Vous partez ?
        </h1>
        <p>
          Orion coupe les lumières, la TV, la prise des verres et la clim. Le PC et la cave à vin
          restent allumés.
        </p>
        {chauffage && (
          <p>
            La prise de la clim est coupée aussi : le chauffage programmé attend votre retour.
          </p>
        )}
        <div>
          <button type="button" className="r-bouton r-principal" onClick={partir} autoFocus>
            Tout couper
          </button>
          <button type="button" className="r-bouton" onClick={annuler}>
            Annuler
          </button>
        </div>
      </section>
    </div>
  );
}
