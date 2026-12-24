import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import useOrionStore from '../../store/useOrionStore';
import { tvPowerLabel } from '../../utils/tvFormat';
import useRefonteStore from '../useRefonteStore';
import { Icone, Interrupteur } from '../elements';
import { TRACES } from '../traces';
import { basculerClim, degres, etatClim, mesureDe } from './clim';
import ScenesHue from './ScenesHue';
import {
  CHAUD,
  LAMPES,
  TEINTES,
  basculerLampe,
  basculerPiece,
  blancsDe,
  choisirBlanc,
  choisirTeinte,
  etatLampe,
  lampesDe,
  pieceAllumee,
  reglerNiveau,
} from './lampes';

const watts = (w) => `${Math.round(w)} W`;

/** Une lampe : marche, luminosité et, si elle est colorée, sa teinte. */
function LigneLampe({ cle }) {
  const devices = useOrionStore((s) => s.devices);
  const [ouverte, setOuverte] = useState(false);
  const lampe = LAMPES[cle];
  const e = etatLampe(devices, cle);
  const teinte = (e.on && e.hex) || CHAUD;
  const choix = lampe.couleur
    ? TEINTES.map((t) => ({
        ...t,
        actif: Boolean(t.hex) && e.hex === t.hex,
        choisir: () => choisirTeinte(cle, t.hex),
      }))
    : blancsDe(devices, cle).map((b) => ({
        ...b,
        nom: `Blanc ${b.nom.toLowerCase()}`,
        choisir: () => choisirBlanc(cle, b.kelvin),
      }));

  let detail = '';
  if (e.total > 2) {
    detail = e.on && e.allumees < e.total ? `${e.allumees} sur ${e.total}` : `${e.total} ampoules`;
  }
  let valeur = e.on ? `${e.niveau} %` : 'Éteint';
  if (!e.joignable) valeur = e.attente ? 'Connexion…' : 'Injoignable';
  if (!e.reliee) valeur = 'Pas reliée à Orion';

  return (
    <div className="r-lampe">
      <button
        type="button"
        className="r-voyant"
        disabled={!e.joignable}
        aria-pressed={e.on}
        aria-label={`${e.on ? 'Éteindre' : 'Allumer'} : ${lampe.nom}`}
        onClick={() => basculerLampe(cle)}
      >
        <span style={e.on ? { background: teinte, borderColor: teinte } : undefined} />
      </button>
      <div>
        <div className="r-ligne-info">
          <span>
            <strong>{lampe.nom}</strong> {detail}
          </span>
          <span>{valeur}</span>
        </div>
        <div className="r-reglage">
          <input
            type="range"
            min="0"
            max="100"
            value={e.niveau}
            disabled={!e.joignable}
            onChange={(ev) => reglerNiveau(cle, Number(ev.target.value))}
            aria-label={`Luminosité : ${lampe.nom}`}
            style={{ '--v': `${e.niveau}%`, '--c': teinte }}
          />
          {choix.length > 0 && (
            <button
              type="button"
              disabled={!e.joignable}
              aria-expanded={ouverte}
              onClick={() => setOuverte(!ouverte)}
            >
              {lampe.couleur ? 'Couleur' : 'Blanc'}
            </button>
          )}
        </div>
        {ouverte && choix.length > 0 && (
          <div className="r-pastilles">
            {choix.map((t) => (
              <button
                key={t.nom}
                type="button"
                aria-label={`${t.nom} : ${lampe.nom}`}
                aria-pressed={t.actif}
                onClick={t.choisir}
              >
                <span style={{ background: t.vue }} />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Appareil({ nom, detail, on, disabled, onClick }) {
  return (
    <div className="r-appareil">
      <div>
        <strong>{nom}</strong>
        <span>{detail}</span>
      </div>
      <Interrupteur nom={nom} on={on} disabled={disabled} onClick={onClick} />
    </div>
  );
}

function AppareilsSejour() {
  const tv = useOrionStore((s) => s.tv);
  const clim = useOrionStore((s) => s.devices['clim-mobile']);
  const priseClim = useOrionStore((s) => s.devices['tplink-clim']);
  const cave = useOrionStore((s) => s.devices['cave-a-vin']);
  const basculerTv = useOrionStore((s) => s.toggleTvPower);
  const ouvrirPanneau = useRefonteStore((s) => s.ouvrirPanneau);
  const c = etatClim(clim);
  const mesuree = c.on && priseClim && !priseClim.offline && !priseClim.pending;

  return (
    <div className="r-appareils">
      <Appareil
        nom="TV Philips 65″"
        detail={tvPowerLabel(tv)}
        on={tv.powerState === 'on'}
        disabled={!tv.paired}
        onClick={basculerTv}
      />
      <Appareil
        nom="Climatisation"
        detail={mesuree ? `${c.etat}, ${watts(priseClim.watts || 0)}` : c.etat}
        on={c.on}
        disabled={!c.joignable}
        onClick={basculerClim}
      />
      <div className="r-appareil">
        <button type="button" className="r-bouton" onClick={() => ouvrirPanneau('tele')}>
          Télécommande
        </button>
        <div className="r-ligne-info">
          <strong>Cave à vin</strong>
          <span>≈ {cave.watts.toFixed(1).replace('.', ',')} W</span>
        </div>
      </div>
    </div>
  );
}

/** État d'une prise en toutes lettres. */
function etatPrise(prise) {
  if (prise.offline) return 'Injoignable';
  if (prise.pending) return 'Connexion…';
  return prise.on ? `Allumée, ${watts(prise.watts || 0)}` : 'Coupée';
}

/** Prises du bureau : celle du PC ne se coupe pas d'ici, celle des accessoires si. */
export function PrisesBureau() {
  const pc = useOrionStore((s) => s.devices['matter-prise-pc']);
  const accessoires = useOrionStore((s) => s.devices['matter-prise-pc-accessoires']);
  const basculer = useOrionStore((s) => s.toggleDevice);
  const joignable = !accessoires.offline && !accessoires.pending;
  return (
    <div className="r-appareils">
      <Appareil
        nom="PC Accessoires"
        detail={etatPrise(accessoires)}
        on={joignable && accessoires.on}
        disabled={!joignable}
        onClick={() => basculer(accessoires.id)}
      />
      <div className="r-ligne-info">
        <strong>Prise du PC</strong>
        <span>{etatPrise(pc)}</span>
      </div>
    </div>
  );
}

/** Fiche d'une pièce. @param {{piece: {id: string, nom: string}}} props */
export default function PanneauPiece({ piece }) {
  const fermer = useRefonteStore((s) => s.fermer);
  const allumee = useOrionStore((s) => pieceAllumee(s.devices, piece.id));
  const joignable = useOrionStore((s) =>
    lampesDe(piece.id).some((cle) => etatLampe(s.devices, cle).joignable)
  );
  const mesure = useOrionStore(useShallow((s) => mesureDe(s, piece.id)));

  return (
    <section aria-label={piece.nom} className="r-panneau">
      <div className="r-panneau-tete">
        <div>
          <h1 className="r-titre">{piece.nom}</h1>
          <p>
            {mesure
              ? `${degres(Math.round(mesure.temperature * 10) / 10)}${
                  mesure.humidity != null ? `, ${Math.round(mesure.humidity)} % d’humidité` : ''
                }`
              : 'Pas de mesure de température'}
          </p>
        </div>
        <button
          type="button"
          className="r-bouton r-rond"
          onClick={fermer}
          aria-label="Revenir à l’appartement"
        >
          <Icone trace={TRACES.fermer} taille={20} epaisseur={2.4} />
        </button>
      </div>
      <button
        type="button"
        className="r-bouton r-principal"
        disabled={!joignable}
        onClick={() => basculerPiece(piece.id)}
      >
        {allumee ? 'Tout éteindre' : 'Tout allumer'}
      </button>
      <div className="r-lampes">
        {lampesDe(piece.id).map((cle) => (
          <LigneLampe key={cle} cle={cle} />
        ))}
      </div>
      {(piece.id === 'sejour' || piece.id === 'chambre2') && <ScenesHue piece={piece.id} />}
      {piece.id === 'sejour' && <AppareilsSejour />}
      {piece.id === 'chambre2' && <PrisesBureau />}
    </section>
  );
}
