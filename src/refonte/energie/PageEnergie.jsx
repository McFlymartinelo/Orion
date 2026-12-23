import { useMemo, useState } from 'react';
import useEnergyStore from '../../store/useEnergyStore';
import useOrionStore from '../../store/useOrionStore';
import { useIsPhone } from '../../hooks/useMediaQuery';
import { useNow } from '../../components/energy/energyUtils';
import Appart3D from '../appart3d/Appart3D';
import Pilote from '../appart3d/pilote';
import { Interrupteur } from '../elements';
import { cleJour, euros, kwhTexte, nombre, watts } from '../format';
import { lumieres } from '../maison/lampes';
import useMoment from '../useMoment';
import useRefonteStore from '../useRefonteStore';
import CourbeJour from './CourbeJour';
import Historique from './Historique';
import Sources from './Sources';
import { SOURCES, courbeDuJour, moyennes, rangs, totalDe } from './calculs';
import { lirePostes } from './postes';
import useHistorique from './useHistorique';

/** Une bulle grossit avec la puissance ; le doigt a toujours 44 px. */
function Bulle({ bulle, choisie, onClick }) {
  const taille = Math.max(20, Math.round(Math.sqrt(bulle.w) * 6.2));
  return (
    <button
      type="button"
      className="r-conso"
      data-cote={bulle.cote}
      aria-pressed={choisie}
      aria-label={`${bulle.nom}, ${watts(bulle.w)}`}
      style={{ left: `${bulle.x}%`, top: `${bulle.y}%`, '--d': `${taille}px` }}
      onClick={onClick}
    >
      <i style={{ fontSize: taille > 80 ? 19 : taille > 56 ? 16 : 14 }}>
        {taille >= 46 ? watts(bulle.w) : ''}
      </i>
      <span>{taille < 46 ? `${bulle.nom} ${watts(bulle.w)}` : bulle.nom}</span>
    </button>
  );
}

/**
 * Point posé sur l'image du téléphone ; seul l'endroit choisi porte son nom.
 * Les boutons de la grille disent la même chose.
 */
function Repere({ bulle, choisi, onClick }) {
  const taille = Math.max(12, Math.min(30, Math.round(Math.sqrt(bulle.w) * 1.6)));
  return (
    <button
      type="button"
      className="r-conso r-repere"
      tabIndex={-1}
      aria-hidden="true"
      data-choisi={choisi}
      style={{ left: `${bulle.x}%`, top: `${bulle.y}%`, '--d': `${taille}px` }}
      onClick={onClick}
    >
      <i />
      {choisi && <span>{`${bulle.nom} ${watts(bulle.w)}`}</span>}
    </button>
  );
}

function Poste({ poste, max, ouvert, pale, onClick }) {
  const valeur = () => {
    if (poste.w == null) return 'Injoignable';
    if (poste.w === 0) return poste.zero ?? 'Éteint';
    return `${poste.estime ? '≈ ' : ''}${watts(poste.w)}`;
  };
  return (
    <li data-pale={pale}>
      <div>
        <button type="button" aria-expanded={ouvert} onClick={onClick}>
          <span>
            {poste.nom}
            <strong>{valeur()}</strong>
          </span>
          <span className="r-jauge">
            <i style={{ width: `${((poste.w ?? 0) / max) * 100}%`, background: poste.couleur }} />
          </span>
        </button>
        {poste.inter ? <Interrupteur nom={poste.nom} {...poste.inter} /> : <span />}
      </div>
      {ouvert && <p>{poste.detail}</p>}
    </li>
  );
}

/** Page Énergie : en direct, puis l'historique. */
export default function PageEnergie() {
  const devices = useOrionStore((s) => s.devices);
  const tv = useOrionStore((s) => s.tv);
  const releves = useEnergyStore((s) => s.samples);
  const now = useNow(30_000);
  const telephone = useIsPhone();
  const { moment } = useMoment();
  const historiqueOuvert = useRefonteStore((s) => s.detail === 'historique');
  const setDetail = useRefonteStore((s) => s.setDetail);
  const [pilote] = useState(() => new Pilote([]));
  const [source, setSource] = useState(null);
  const [groupe, setGroupe] = useState(null);
  const [ouvert, setOuvert] = useState(null);
  const [mois, setMois] = useState(() => cleJour(new Date()).slice(0, 7));
  const historique = useHistorique(mois);

  const auj = cleJour(new Date(now));
  // Le reste dépend des appareils, les moyennes de l'historique.
  const base = lirePostes(devices, tv, { moyennes: {}, climJour: null });
  const options = { periode: 'mois', mois: auj.slice(0, 7), resteW: base.resteW, now };
  const duMois = rangs(historique, options);
  const { postes, bulles, resteW, totalW, mesureW } = lirePostes(devices, tv, {
    moyennes: moyennes(historique, duMois, options),
    climJour: historique.jours.clim?.[auj] ?? null,
  });
  const cleLampes = JSON.stringify(lumieres(devices));
  const lampes = useMemo(
    () => ({ ...JSON.parse(cleLampes), jour: moment === 'jour' }),
    [cleLampes, moment]
  );
  const courbe = useMemo(() => courbeDuJour(releves, resteW, now), [releves, resteW, now]);

  if (historiqueOuvert) {
    return (
      <Historique
        historique={historique}
        mois={mois}
        onMois={setMois}
        resteW={resteW}
        now={now}
        onRetour={() => {
          setMois(auj.slice(0, 7));
          setDetail(null);
        }}
      />
    );
  }

  const kwhJour = totalDe(duMois.at(-1), source);
  const nomSource = source ? `${SOURCES.find((s) => s.id === source).nom}, ` : '';
  const max = Math.max(1, ...postes.map((p) => p.w ?? 0));
  const bulle = bulles.find((b) => b.id === groupe);
  const choisir = (id) => {
    setGroupe(groupe === id ? null : id);
    setOuvert(null);
  };
  let sousTitre = `${nomSource}${kwhTexte(kwhJour)} depuis minuit`;
  if (kwhJour == null) {
    sousTitre = {
      attente: 'Lecture des compteurs…',
      panne: 'Les compteurs des prises ne répondent pas.',
      pret: `${nomSource}rien de compté aujourd’hui`,
    }[historique.statut];
  } else if (!source && historique.muettes.length) {
    sousTitre += `, sans ${historique.muettes.join(' ni ')} (injoignable)`;
  }

  return (
    <main className="r-energie">
      <div className="r-energie-image">
        <div className="r-ciel" />
        <Appart3D pilote={pilote} lampes={lampes} toile={0} />
        {bulles.map((b) =>
          telephone ? (
            <Repere
              key={b.id}
              bulle={b}
              choisi={groupe === b.id}
              onClick={() => choisir(b.id)}
            />
          ) : (
            <Bulle
              key={b.id}
              bulle={b}
              choisie={groupe === b.id}
              onClick={() => choisir(b.id)}
            />
          )
        )}
      </div>
      {telephone && (
        <div role="group" aria-label="Consommation par endroit" className="r-endroits">
          {bulles.map((b) => (
            <button
              key={b.id}
              type="button"
              aria-pressed={groupe === b.id}
              onClick={() => choisir(b.id)}
            >
              {b.nom}
              <strong>{watts(b.w)}</strong>
            </button>
          ))}
        </div>
      )}
      <div className="r-energie-titre">
        <h1 className="r-titre">{nombre(totalW)} W en ce moment</h1>
        <p>
          {bulle && !telephone ? (
            `${bulle.nom} : ${watts(bulle.w)}`
          ) : (
            <>
              {mesureW > 0 ? `${watts(mesureW)} mesurés` : 'Aucune puissance mesurée'}
              <br />
              par les prises, le reste estimé
            </>
          )}
        </p>
      </div>

      <div className="r-energie-jour">
        <CourbeJour
          courbe={courbe}
          source={source}
          titre={kwhJour == null ? 'Aujourd’hui' : `${euros(kwhJour)} aujourd’hui`}
          sousTitre={sousTitre}
          action={
            <button
              type="button"
              className="r-bouton r-principal"
              onClick={() => setDetail('historique')}
            >
              Historique et moyennes
            </button>
          }
        />
        <Sources source={source} onSource={setSource} />
      </div>

      <section className="r-postes orion-scroll">
        <h2 className="r-titre">Où part le courant</h2>
        <p>
          Environ {watts(resteW)} tournent jour et nuit, {euros(resteW * 0.73)} par mois
        </p>
        <ul>
          {postes.map((p) => (
            <Poste
              key={p.id}
              poste={p}
              max={max}
              ouvert={ouvert === p.id}
              pale={Boolean(groupe) && !p.groupe.split(' ').includes(groupe)}
              onClick={() => {
                setOuvert(ouvert === p.id ? null : p.id);
                setGroupe(null);
              }}
            />
          ))}
        </ul>
      </section>
    </main>
  );
}
