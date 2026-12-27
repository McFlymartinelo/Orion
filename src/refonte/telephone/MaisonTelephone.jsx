import { useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import useOrionStore from '../../store/useOrionStore';
import useLayoutStore from '../../store/useLayoutStore';
import { revenir } from '../maison/depart';
import { tvPowerLabel } from '../../utils/tvFormat';
import Appart3D from '../appart3d/Appart3D';
import { Icone, Interrupteur } from '../elements';
import PastilleClim from '../maison/PastilleClim';
import { PrisesBureau } from '../maison/PanneauPiece';
import ScenesHue from '../maison/ScenesHue';
import { basculerClim, degres, etatClim, mesureDe } from '../maison/clim';
import {
  CHAUD,
  LAMPES,
  PIECES,
  basculerLampe,
  basculerPiece,
  ciblesDe,
  etatLampe,
  lampesDe,
  lumieres,
  niveauPiece,
  pieceAllumee,
  reglerNiveau,
  titreMaison,
  toutEteindre,
  uneAllumee,
} from '../maison/lampes';
import { AMBIANCES, enPlace, jouer } from '../maison/scenes';
import useSousTitre from '../maison/useSousTitre';
import Cloche from '../notifications/Cloche';
import { TRACES } from '../traces';
import useMoment from '../useMoment';
import useRefonteStore from '../useRefonteStore';
import Curseur from './Curseur';
import PiloteTelephone from './pilote';

/** Ordre des pièces sous le pouce ; `null` : tout l'appartement. */
const ORDRE = [null, 'sejour', 'cuisine', 'chambre2', 'chambre1', 'sdb', 'entree', 'degagement', 'wc'];
/** Hauteur de glissement, en pixels, pour aller de 0 à 100 %. */
const COURSE = 260;
const NOTES = {
  'salon-sam': 'Lustre et rubans',
  cinema: 'TV, lumières rouges',
  nuit: 'Tout s’éteint',
};

/** Règle toute la pièce en gardant les mêmes lampes pendant un même geste. */
function useNiveauPiece(piece) {
  const geste = useRef({ cles: null, fin: 0 });
  useEffect(() => {
    const g = geste.current;
    return () => {
      g.cles = null;
      clearTimeout(g.fin);
    };
  }, [piece]);
  return (niveau) => {
    const g = geste.current;
    g.cles ??= ciblesDe(piece);
    clearTimeout(g.fin);
    g.fin = setTimeout(() => {
      g.cles = null;
    }, 1200);
    g.cles.forEach((cle) => reglerNiveau(cle, niveau));
  };
}

/** Pièces, en rangée que l'on fait défiler. */
function Pieces({ piece, onPiece }) {
  const devices = useOrionStore((s) => s.devices);
  const rangee = useRef(null);

  useEffect(() => {
    const el = rangee.current;
    const choisie = el?.querySelector('[aria-pressed="true"]');
    if (choisie) el.scrollLeft = choisie.offsetLeft + choisie.offsetWidth / 2 - el.offsetWidth / 2;
  }, [piece]);

  return (
    <div role="group" aria-label="Pièces" className="r-puces" ref={rangee}>
      {ORDRE.map((id) => (
        <button key={id} type="button" aria-pressed={id === piece} onClick={() => onPiece(id)}>
          {id && <i data-on={pieceAllumee(devices, id)} />}
          {id ? PIECES.find((p) => p.id === id).nom : 'Tout'}
        </button>
      ))}
    </div>
  );
}

function VueGenerale() {
  const absent = useLayoutStore((s) => s.awayMode);
  const active = useOrionStore((s) => AMBIANCES.find((a) => enPlace(s, a.id))?.id);
  const allumee = useOrionStore((s) => uneAllumee(s.devices));
  const setDepart = useRefonteStore((s) => s.setDepart);

  if (absent) {
    return (
      <>
        <p>
          Les lumières, la TV et la clim ont été coupées au départ. Le PC et la cave à vin restent
          allumés.
        </p>
        <button
          type="button"
          className="r-bouton r-principal r-grand"
          onClick={revenir}
        >
          Je suis à la maison
        </button>
      </>
    );
  }
  return (
    <>
      <div role="group" aria-label="Ambiances" className="r-scenes">
        {AMBIANCES.map((a) => (
          <button
            key={a.id}
            type="button"
            aria-pressed={active === a.id}
            onClick={() => jouer(a.id)}
          >
            <span aria-hidden="true">
              {a.points.map((c) => (
                <i key={c} style={{ background: c }} />
              ))}
            </span>
            <span>
              <strong>{a.nom}</strong>
              <small>{NOTES[a.id]}</small>
            </span>
          </button>
        ))}
      </div>
      <div className="r-deux">
        {allumee && (
          <button type="button" className="r-bouton r-grand" onClick={toutEteindre}>
            Tout éteindre
          </button>
        )}
        <button
          type="button"
          className="r-bouton r-principal r-grand"
          onClick={() => setDepart(true)}
        >
          Je pars
        </button>
      </div>
      <p className="r-aide">Faites tourner l’appartement du doigt.</p>
    </>
  );
}

function Lampe({ cle }) {
  const devices = useOrionStore((s) => s.devices);
  const ouvrirFeuille = useRefonteStore((s) => s.ouvrirFeuille);
  const e = etatLampe(devices, cle);
  const { nom } = LAMPES[cle];
  const teinte = (e.on && e.hex) || CHAUD;
  let valeur = e.on ? `${e.niveau} %` : 'Éteint';
  if (!e.joignable) valeur = e.attente ? 'Connexion…' : 'Injoignable';
  if (!e.reliee) valeur = 'Pas reliée à Orion';

  return (
    <li>
      <button
        type="button"
        className="r-voyant"
        disabled={!e.joignable}
        aria-pressed={e.on}
        aria-label={`${e.on ? 'Éteindre' : 'Allumer'} : ${nom}`}
        onClick={() => basculerLampe(cle)}
      >
        <span style={e.on ? { background: teinte, borderColor: teinte } : undefined} />
      </button>
      <button
        type="button"
        className="r-vers"
        disabled={!e.joignable}
        aria-label={`Régler : ${nom}`}
        onClick={() => ouvrirFeuille('lampe', cle)}
      >
        <strong>{nom}</strong>
        <span>{valeur}</span>
        {e.joignable && <Icone trace={TRACES.droite} taille={20} epaisseur={2.4} />}
      </button>
    </li>
  );
}

function AppareilsSejour() {
  const tv = useOrionStore((s) => s.tv);
  const clim = useOrionStore((s) => s.devices['clim-mobile']);
  const setPage = useLayoutStore((s) => s.setPage);
  const { fermer, ouvrirFeuille } = useRefonteStore.getState();
  const c = etatClim(clim);
  return (
    <>
      <li>
        <button
          type="button"
          className="r-vers r-haute"
          onClick={() => {
            fermer();
            setPage('tv');
          }}
        >
          <span>
            <strong>TV Philips</strong>
            <small>{tvPowerLabel(tv)}</small>
          </span>
          <Icone trace={TRACES.droite} taille={20} epaisseur={2.4} />
        </button>
      </li>
      <li>
        <button type="button" className="r-vers r-haute" onClick={() => ouvrirFeuille('clim')}>
          <span>
            <strong>Climatisation</strong>
            <small>{c.etat}</small>
          </span>
        </button>
        <Interrupteur
          nom="Climatisation"
          on={c.on}
          disabled={!c.joignable}
          onClick={basculerClim}
        />
      </li>
    </>
  );
}

function Piece({ piece, onNiveau }) {
  const devices = useOrionStore((s) => s.devices);
  const niveau = niveauPiece(devices, piece.id);
  const joignable = lampesDe(piece.id).some((cle) => etatLampe(devices, cle).joignable);
  return (
    <>
      <Curseur
        nom={`Lumière : ${piece.nom}`}
        valeur={niveau}
        couleur={CHAUD}
        disabled={!joignable}
        onChange={onNiveau}
      >
        <span>
          Lumière <b>{niveau ? `${niveau} %` : 'éteinte'}</b>
        </span>
        <button type="button" disabled={!joignable} onClick={() => basculerPiece(piece.id)}>
          {pieceAllumee(devices, piece.id) ? 'Éteindre' : 'Allumer'}
        </button>
      </Curseur>
      {(piece.id === 'sejour' || piece.id === 'chambre2') && <ScenesHue piece={piece.id} />}
      <ul className="r-liste">
        {lampesDe(piece.id).map((cle) => (
          <Lampe key={cle} cle={cle} />
        ))}
        {piece.id === 'sejour' && <AppareilsSejour />}
      </ul>
      {piece.id === 'chambre2' && <PrisesBureau />}
      {joignable && (
        <p className="r-aide">Glissez l’image vers le haut pour plus de lumière.</p>
      )}
    </>
  );
}

/** Accueil du téléphone : l'appartement en haut, les commandes sous le pouce. */
export default function MaisonTelephone() {
  const devices = useOrionStore((s) => s.devices);
  const absent = useLayoutStore((s) => s.awayMode);
  const idPiece = useRefonteStore((s) => s.piece);
  const { fermer, ouvrirPiece, ouvrirFeuille } = useRefonteStore.getState();
  const mesure = useOrionStore(useShallow((s) => (idPiece ? mesureDe(s, idPiece) : null)));
  const sousTitre = useSousTitre();
  const { moment } = useMoment();
  const [pilote] = useState(() => new PiloteTelephone(PIECES));
  const [vue, setVue] = useState({ cote: false, toile: 0 });
  const doigt = useRef(null);
  const reglerPiece = useNiveauPiece(idPiece);
  const piece = PIECES.find((p) => p.id === idPiece);

  useEffect(() => {
    pilote.monter((patch) => setVue((v) => ({ ...v, ...patch })));
    return () => pilote.demonter();
  }, [pilote]);
  useEffect(() => pilote.ouvrir(idPiece), [pilote, idPiece]);

  const cleLampes = JSON.stringify(lumieres(devices));
  const lampes = useMemo(
    () => ({ ...JSON.parse(cleLampes), jour: moment === 'jour' }),
    [cleLampes, moment]
  );
  const aller = (id) => (id ? ouvrirPiece(id) : fermer());

  // Vue générale : le doigt tourne l'appartement. Dans une pièce : vers le haut
  // ou le bas pour la lumière, de côté pour changer de pièce.
  const poser = (e) => {
    if (!piece) pilote.saisir(e);
    else doigt.current = { x: e.clientX, y: e.clientY, niveau: niveauPiece(devices, piece.id) };
  };
  const bouger = (e) => {
    if (!piece) {
      pilote.glisser(e);
      return;
    }
    const d = doigt.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.axe && Math.abs(dx) + Math.abs(dy) > 14) {
      d.axe = Math.abs(dy) > Math.abs(dx) ? 'y' : 'x';
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    if (d.axe !== 'y') return;
    const niveau = Math.round(Math.max(0, Math.min(100, d.niveau - (dy / COURSE) * 100)));
    if (niveau === d.dernier) return;
    d.dernier = niveau;
    reglerPiece(niveau);
  };
  const lever = (e) => {
    if (!piece) {
      pilote.lacher(e);
      return;
    }
    const d = doigt.current;
    doigt.current = null;
    const dx = d?.axe === 'x' ? e.clientX - d.x : 0;
    if (Math.abs(dx) < 40) return;
    const i = ORDRE.indexOf(idPiece) + (dx < 0 ? 1 : -1);
    if (i < ORDRE.length) aller(ORDRE[i]);
  };

  let detail = sousTitre;
  if (piece) {
    detail = mesure
      ? `${degres(Math.round(mesure.temperature * 10) / 10)}${
          mesure.humidity != null ? `, ${Math.round(mesure.humidity)} % d’humidité` : ''
        }`
      : 'Pas de mesure de température';
  }

  return (
    <main className="r-tel-maison">
      <div className="r-tel-haut">
        <div
          ref={pilote.noeud('scene')}
          className="r-scene"
          onPointerDown={poser}
          onPointerMove={bouger}
          onPointerUp={lever}
          onPointerCancel={() => {
            doigt.current = null;
            pilote.abandonner();
          }}
        >
          <div
            ref={pilote.noeud('zoom')}
            className="r-zoom"
            onTransitionEnd={(e) => e.target === e.currentTarget && pilote.peindre()}
          >
            <Appart3D pilote={pilote} lampes={lampes} toile={vue.toile} />
          </div>
          <div ref={pilote.noeud('mot')} role="status" className="r-mot" />
          <PastilleClim pilote={pilote} onRegler={() => ouvrirFeuille('clim')} />
        </div>
        <div ref={pilote.noeud('titre')} className="r-tel-titre">
          <h1 className="r-titre">{piece ? piece.nom : titreMaison(devices, absent)}</h1>
          <p>{detail}</p>
        </div>
        <Cloche />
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
      </div>
      <div ref={pilote.noeud('bas')} className="r-tel-bas">
        <Pieces piece={idPiece} onPiece={aller} />
        <div className="r-tel-contenu">
          {piece ? <Piece key={piece.id} piece={piece} onNiveau={reglerPiece} /> : <VueGenerale />}
        </div>
      </div>
    </main>
  );
}
