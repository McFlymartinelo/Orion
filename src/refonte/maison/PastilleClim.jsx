import useOrionStore from '../../store/useOrionStore';
import { Icone } from '../elements';
import useRefonteStore from '../useRefonteStore';
import { ICONE_MARCHE, basculerClim, degres, etatClim } from './clim';

/** Pastille posée sur la clim : l’icône allume ou éteint, le texte ouvre les réglages. */
export default function PastilleClim({ pilote, onRegler }) {
  const clim = useOrionStore((s) => s.devices['clim-mobile']);
  const ouverte = useRefonteStore((s) => s.panneau === 'clim');
  const ouvrirPanneau = useRefonteStore((s) => s.ouvrirPanneau);
  const regler = onRegler ?? (() => ouvrirPanneau('clim'));
  const c = etatClim(clim);
  return (
    <div ref={pilote.etiquette('clim')} className="r-pastille" data-ouverte={ouverte}>
      <button
        type="button"
        className="r-voyant"
        disabled={!c.joignable}
        aria-pressed={c.on}
        aria-label={`${c.on ? 'Éteindre' : 'Allumer'} la clim`}
        onClick={basculerClim}
      >
        <Icone
          trace={c.on ? c.mode.trace : ICONE_MARCHE}
          couleur={c.on ? c.mode.couleur : '#c3bdd2'}
        />
      </button>
      <button type="button" aria-label="Régler la clim" onClick={regler}>
        {c.on && c.mode.consigne ? `Clim ${degres(c.consigne)}` : 'Clim'}
      </button>
    </div>
  );
}
