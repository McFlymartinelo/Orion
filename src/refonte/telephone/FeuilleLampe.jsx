import useOrionStore from '../../store/useOrionStore';
import {
  BLANCS,
  CHAUD,
  LAMPES,
  PIECES,
  TEINTES,
  basculerLampe,
  choisirBlanc,
  choisirTeinte,
  etatLampe,
  reglerNiveau,
} from '../maison/lampes';
import Curseur from './Curseur';
import Feuille from './Feuille';

const NIVEAUX = [10, 40, 70, 100];

/** Réglage d'un luminaire. @param {{cle: string, onFermer: Function}} props */
export default function FeuilleLampe({ cle, onFermer }) {
  const devices = useOrionStore((s) => s.devices);
  const lampe = LAMPES[cle];
  const piece = PIECES.find((p) => p.id === lampe.piece);
  const e = etatLampe(devices, cle);
  const premiere = lampe.ids.map((id) => devices[id]).find((d) => d?.on);
  const choix = lampe.couleur
    ? TEINTES.map((t) => ({
        ...t,
        actif: Boolean(t.hex) && e.hex === t.hex,
        choisir: () => choisirTeinte(cle, t.hex),
      }))
    : BLANCS.map((b) => ({
        ...b,
        actif:
          e.on &&
          (premiere?.hueId
            ? !premiere.color && Math.abs((premiere.kelvin ?? 0) - b.kelvin) < 300
            : premiere?.color === b.vue),
        choisir: () => choisirBlanc(cle, b.kelvin),
      }));

  return (
    <Feuille nom={`Réglage : ${lampe.nom}`} onFermer={onFermer}>
      <header>
        <div>
          <h2 className="r-titre">{lampe.nom}</h2>
          <p>
            {piece.nom}, {e.joignable ? (e.on ? `${e.niveau} %` : 'éteint') : 'injoignable'}
          </p>
        </div>
        <button
          type="button"
          className="r-bouton"
          disabled={!e.joignable}
          onClick={() => basculerLampe(cle)}
        >
          {e.on ? 'Éteindre' : 'Allumer'}
        </button>
      </header>
      <Curseur
        nom="Luminosité"
        valeur={e.niveau}
        couleur={(e.on && e.hex) || CHAUD}
        disabled={!e.joignable}
        onChange={(v) => reglerNiveau(cle, v)}
      />
      <div role="group" aria-label="Niveaux" className="r-quatre">
        {NIVEAUX.map((n) => (
          <button
            key={n}
            type="button"
            className="r-bouton"
            disabled={!e.joignable}
            aria-pressed={e.on && e.niveau === n}
            onClick={() => reglerNiveau(cle, n)}
          >
            {n} %
          </button>
        ))}
      </div>
      <div role="group" aria-label={lampe.couleur ? 'Couleur' : 'Blanc'} className="r-teintes">
        {choix.map((c) => (
          <button
            key={c.nom}
            type="button"
            disabled={!e.joignable}
            aria-pressed={c.actif}
            onClick={c.choisir}
          >
            <i style={{ background: c.vue }} />
            {c.nom}
          </button>
        ))}
      </div>
      <button type="button" className="r-bouton r-principal r-grand" onClick={onFermer}>
        Terminé
      </button>
    </Feuille>
  );
}
