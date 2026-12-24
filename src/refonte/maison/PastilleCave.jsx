import { Icone } from '../elements';
import useRefonteStore from '../useRefonteStore';

const ICONE_VERRE = 'M8 3h8l.6 5a4.6 4.6 0 01-9.2 0zM12 12.8V21M8.5 21h7';

/** Pastille posée sur la cave à vin. Orion ne la pilote pas : toute la pastille ouvre sa fiche. */
export default function PastilleCave({ pilote }) {
  const ouverte = useRefonteStore((s) => s.panneau === 'cave');
  const ouvrirPanneau = useRefonteStore((s) => s.ouvrirPanneau);
  return (
    <div ref={pilote.etiquette('cave')} className="r-pastille r-lecture" data-ouverte={ouverte}>
      <button type="button" aria-label="Voir la cave à vin" onClick={() => ouvrirPanneau('cave')}>
        <Icone trace={ICONE_VERRE} taille={20} couleur="#ffdca8" />
        Cave
      </button>
    </div>
  );
}
