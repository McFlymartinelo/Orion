import { useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import useOrionStore from '../../store/useOrionStore';
import useLayoutStore from '../../store/useLayoutStore';
import { estimateConsumption } from '../../data/energy';
import Appart3D from '../appart3d/Appart3D';
import Pilote from '../appart3d/pilote';
import { Icone } from '../elements';
import { TRACES } from '../traces';
import useMoment from '../useMoment';
import useRefonteStore from '../useRefonteStore';
import Ambiances from './Ambiances';
import PanneauCave from './PanneauCave';
import PanneauClim from './PanneauClim';
import PanneauPiece from './PanneauPiece';
import PanneauTele from './PanneauTele';
import PastilleCave from './PastilleCave';
import PastilleClim from './PastilleClim';
import { ajusterConsigne, degres, etatClim, mesureDe } from './clim';
import useSousTitre from './useSousTitre';
import { PIECES, basculerPiece, etatLampe, lampesDe, lumieres, pieceAllumee, sansLampesMuettes, titreMaison } from './lampes';

const ETIQUETTES = [...PIECES, { id: 'clim', nom: 'Clim 20,5°' }, { id: 'cave', nom: 'Cave' }];
const auDixieme = (v) => degres(Math.round(v * 10) / 10);

function PastillePiece({ piece, pilote }) {
  const on = useOrionStore((s) => pieceAllumee(s.devices, piece.id));
  const joignable = useOrionStore((s) =>
    lampesDe(piece.id).some((cle) => etatLampe(s.devices, cle).joignable)
  );
  const ouvrirPiece = useRefonteStore((s) => s.ouvrirPiece);
  return (
    <div ref={pilote.etiquette(piece.id)} className="r-pastille">
      <button
        type="button"
        className="r-voyant"
        disabled={!joignable}
        aria-pressed={on}
        aria-label={`${on ? 'Éteindre' : 'Allumer'} : ${piece.nom}`}
        onClick={() => basculerPiece(piece.id)}
      >
        <span />
      </button>
      <button type="button" onClick={() => ouvrirPiece(piece.id)}>
        {piece.nom}
      </button>
    </div>
  );
}

/** Température, consigne et puissance : grands à droite, ou petits en bas quand on tourne. */
function Mesures({ temperature, petit }) {
  const devices = useOrionStore((s) => s.devices);
  const setPage = useLayoutStore((s) => s.setPage);
  const { totalW } = useMemo(() => estimateConsumption(sansLampesMuettes(devices)), [devices]);
  const c = etatClim(devices['clim-mobile'], temperature);
  let consigne = c.on ? `Consigne ${degres(c.consigne)}` : 'Clim éteinte';
  if (c.on && !c.mode.consigne) consigne = c.mode.verbe;
  if (!c.joignable) consigne = c.etat === 'Connexion…' ? 'Clim…' : 'Clim injoignable';

  return (
    <div className={petit ? 'r-mesures r-petit' : 'r-mesures'}>
      <button type="button" onClick={() => setPage('air')}>
        <strong>{temperature != null ? auDixieme(temperature) : '–'}</strong>
        <span>{temperature != null ? 'au séjour' : 'pas de mesure'}</span>
      </button>
      <div className="r-mesures-consigne">
        <button
          type="button"
          className="r-bouton r-rond"
          disabled={!c.reglable}
          onClick={() => ajusterConsigne(-0.5)}
          aria-label="Baisser la consigne"
        >
          −
        </button>
        <span>{consigne}</span>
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
      <button type="button" onClick={() => setPage('energy')}>
        <strong>{Math.round(totalW)} W</strong>
        <span>{petit ? 'estimés en ce moment' : 'estimés'}</span>
      </button>
    </div>
  );
}

/** Page Maison de la tablette : l'appartement en 3D et ses commandes. */
export default function PageMaison() {
  const devices = useOrionStore((s) => s.devices);
  const absent = useLayoutStore((s) => s.awayMode);
  const { piece: idPiece, panneau, depart, fermer, fermerPanneau } = useRefonteStore(
    useShallow((s) => ({
      piece: s.piece,
      panneau: s.panneau,
      depart: s.depart,
      fermer: s.fermer,
      fermerPanneau: s.fermerPanneau,
    }))
  );
  const { moment } = useMoment();
  const temperature = useOrionStore((s) => mesureDe(s, 'sejour')?.temperature ?? null);
  const sousTitre = useSousTitre();
  const [pilote] = useState(() => new Pilote(ETIQUETTES));
  const [vue, setVue] = useState({ cote: false, toile: 0 });

  useEffect(() => {
    pilote.monter((patch) => setVue((v) => ({ ...v, ...patch })));
    return () => pilote.demonter();
  }, [pilote]);

  const vise = panneau === 'cave' ? 'cave' : idPiece;
  useEffect(() => pilote.ouvrir(vise), [pilote, vise]);

  // La 3D ne se redessine que si une lumière change vraiment.
  const cleLampes = JSON.stringify(lumieres(devices));
  const lampes = useMemo(
    () => ({ ...JSON.parse(cleLampes), jour: moment === 'jour' }),
    [cleLampes, moment]
  );

  useEffect(() => {
    if (!idPiece || depart) return undefined;
    const surTouche = (e) => {
      if (e.key !== 'Escape' || document.querySelector('[role="dialog"]')) return;
      if (panneau) fermerPanneau();
      else fermer();
    };
    document.addEventListener('keydown', surTouche);
    return () => document.removeEventListener('keydown', surTouche);
  }, [idPiece, panneau, depart, fermer, fermerPanneau]);

  const piece = PIECES.find((p) => p.id === idPiece);

  return (
    <>
      <main className="r-maison">
        <div
          ref={pilote.noeud('scene')}
          className="r-scene"
          onPointerDown={(e) => pilote.saisir(e)}
          onPointerMove={(e) => pilote.glisser(e)}
          onPointerUp={(e) => pilote.lacher(e)}
          onPointerCancel={() => pilote.abandonner()}
        >
          <div className="r-ciel" />
          <div
            ref={pilote.noeud('zoom')}
            className="r-zoom"
            onTransitionEnd={(e) => e.target === e.currentTarget && pilote.peindre()}
          >
            <Appart3D pilote={pilote} lampes={lampes} toile={vue.toile} />
          </div>
          <div ref={pilote.noeud('mot')} role="status" className="r-mot" />
          {PIECES.map((p) => (
            <PastillePiece key={p.id} piece={p} pilote={pilote} />
          ))}
          <PastilleClim pilote={pilote} />
          <PastilleCave pilote={pilote} />
        </div>

        {!piece && (
          <>
            <div className="r-accueil">
              <h1 className="r-titre">{titreMaison(devices, absent)}</h1>
              {!vue.cote && <p>{sousTitre}</p>}
            </div>
            <div role="group" aria-label="Tourner l’appartement" className="r-rotation">
              {vue.cote && (
                <button type="button" className="r-bouton" onClick={() => pilote.revenirDeFace()}>
                  De face
                </button>
              )}
              <button
                type="button"
                className="r-bouton r-rond"
                onClick={() => pilote.pivoter(4.5)}
                aria-label="Tourner vers la gauche"
              >
                <Icone trace={TRACES.tournerGauche} epaisseur={2.2} />
              </button>
              <button
                type="button"
                className="r-bouton r-rond"
                onClick={() => pilote.pivoter(-4.5)}
                aria-label="Tourner vers la droite"
              >
                <Icone trace={TRACES.tournerDroite} epaisseur={2.2} />
              </button>
            </div>
            {!vue.cote && <Mesures temperature={temperature} />}
          </>
        )}
        {piece && !panneau && <PanneauPiece key={piece.id} piece={piece} />}
        {panneau === 'clim' && <PanneauClim temperature={temperature} />}
        {panneau === 'cave' && <PanneauCave />}
        {panneau === 'tele' && <PanneauTele />}
      </main>
      <footer className="r-pied" aria-label="Ambiances" data-sur-image={Boolean(piece)}>
        <Ambiances />
        {!piece && vue.cote && <Mesures temperature={temperature} petit />}
      </footer>
    </>
  );
}
