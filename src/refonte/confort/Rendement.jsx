import { useMemo, useState } from 'react';
import useClimateProgramStore from '../../store/useClimateProgramStore';
import useComfortStore from '../../store/useComfortStore';
import useWeatherStore from '../../store/useWeatherStore';
import { dayLabel, formatClock } from '../../utils/comfortPlan';
import { Segments } from '../elements';
import { graduer, heure, nombre } from '../format';
import { degres } from '../maison/clim';
import { ECART_UTILE, comparerDeparts, prochainPret } from './departs';
import { deplacerEtape } from './etapes';

// Un nombre et son unité restent sur la même ligne.
const wh = (v) => `${nombre(v)}\u00A0Wh`;
const aHeure = (ts) => {
  const at = formatClock(ts);
  return at === '00:00' ? 'minuit' : heure(at).replaceAll(' ', '\u00A0');
};
const signe = (v) => (v ? `${v > 0 ? '+' : '−'}${nombre(Math.abs(v))}` : '0');

/** « Ce soir », « Demain matin », « Lundi soir ». */
function nomMoment(quand, pretTs, maintenant) {
  const jour = dayLabel(pretTs, maintenant);
  if (jour === "aujourd'hui") return `Ce ${quand}`;
  return `${jour[0].toUpperCase()}${jour.slice(1)} ${quand}`;
}

/** Phrases sur un départ : ce qu'il économise, puis ce qu'il consomme. */
function decrire(d, { cible, pretTs, coupureTs, enCours, reference }) {
  const depart = `Partir à ${aHeure(d.ts)}`;
  const pret = `${degres(cible)} à ${aHeure(pretTs)}`;
  if (!d.atteint) {
    const temp = degres(Math.round(d.temp * 10) / 10);
    return { titre: `${depart}, c’est trop tard`, detail: `Il ferait ${temp} au lieu de ${pret}.` };
  }
  const effet =
    Math.abs(d.gain) < ECART_UTILE
      ? 'ne change presque rien'
      : d.gain > 0
        ? `économise environ ${wh(d.gain)}`
        : `coûte environ ${wh(-d.gain)} de plus`;
  const autre = enCours
    ? 'en la lançant maintenant'
    : `en laissant la clim allumée depuis ${aHeure(coupureTs)}`;
  const cop = d.cop ? ` COP\u00A0moyen\u00A0: ${nombre(d.cop, 1)}.` : '';
  return {
    titre: `${depart} ${effet}`,
    detail: `${wh(d.wh)} pour avoir ${pret}, contre ${wh(reference.wh)} ${autre}.${cop}`,
  };
}

/**
 * Wh économisés selon l'heure de départ du prochain préchauffage. Toucher une
 * barre donne le détail ; le bouton reporte l'heure dans le programme.
 * @param {{dedans: number|null, maintenant: number}} props
 */
export default function Rendement({ dedans, maintenant }) {
  const programme = useClimateProgramStore((s) => s.program);
  const erreur = useClimateProgramStore((s) => s.error);
  const profil = useComfortStore((s) => s.profile);
  const previsions = useWeatherStore((s) => s.data?.hourlyTemps);
  const meteo = useWeatherStore((s) => s.status);
  const [choix, setChoix] = useState(null);
  const [vise, setVise] = useState(null);

  const moments = ['matin', 'soir']
    .map((valeur) => ({
      valeur,
      pretTs: prochainPret(valeur, profil, programme?.days ?? profil.days, maintenant),
    }))
    .sort((a, b) => a.pretTs - b.pretTs)
    .map((m) => ({ ...m, nom: nomMoment(m.valeur, m.pretTs, maintenant) }));
  const quand = choix ?? moments[0].valeur;
  const r = useMemo(
    () => comparerDeparts({ quand, programme, profil, previsions, dedans, maintenant }),
    [quand, programme, profil, previsions, dedans, maintenant]
  );

  const choisir = (valeur) => {
    setChoix(valeur);
    setVise(null);
  };
  const tete = (legende) => (
    <div className="r-courbes-tete">
      <span>{legende}</span>
      <Segments nom="Préchauffage" choix={moments} valeur={quand} onChoix={choisir} />
    </div>
  );
  const d = r && (r.departs.find((x) => x.ts === vise) ?? r.conseil);
  if (!d) {
    const attente = !previsions && (meteo === 'loading' || meteo === 'idle');
    return (
      <div className="r-rendement">
        {tete('')}
        <p className="r-courbes-vide">
          {attente
            ? 'Lecture des prévisions…'
            : r
              ? 'Il est trop tard pour changer ce départ.'
              : 'Pas de prévisions météo pour ce moment-là.'}
        </p>
      </div>
    );
  }

  const { titre, detail } = decrire(d, r);
  const gains = r.departs.filter((x) => x.atteint).map((x) => x.gain);
  const g = graduer(Math.min(0, ...gains), Math.max(60, ...gains) * 1.2, 3);
  const Y = (v) => ((g.max - v) / (g.max - g.min)) * 100;

  return (
    <div className="r-rendement">
      <div className="r-rendement-tete">
        <div role="status">
          <h2 className="r-titre">{titre}</h2>
          <p>{erreur ? `Modification non enregistrée : ${erreur}` : detail}</p>
        </div>
        {r.etape && programme.enabled && d.atteint && !d.prevu && (
          <button
            type="button"
            className="r-bouton r-principal"
            onClick={() => {
              setVise(d.ts);
              deplacerEtape(r.etape.id, formatClock(d.ts));
            }}
          >
            Partir à {aHeure(d.ts)}
          </button>
        )}
      </div>
      {tete(`Wh économisés selon l’heure de départ${gains.length < r.departs.length ? '. × : trop tard' : ''}`)}
      <div className="r-departs">
        {g.valeurs.map((v) => (
          <div key={v} className="r-grille" data-zero={v === 0} style={{ top: `${Y(v)}%` }}>
            <span>{signe(v)}</span>
          </div>
        ))}
        <div role="group" aria-label="Heure de départ">
          {r.departs.map((x) => {
            const haut = Y(Math.max(0, x.atteint ? x.gain : 0));
            const montre = x === d && x.atteint && x.gain !== 0;
            const effet = x.atteint ? `${signe(x.gain)} Wh` : 'trop tard';
            const at = formatClock(x.ts);
            return (
              <button
                key={x.ts}
                type="button"
                aria-pressed={x === d}
                aria-label={`${aHeure(x.ts)} : ${effet}${x.prevu ? ', départ prévu' : ''}`}
                onClick={() => setVise(x.ts)}
              >
                {x.atteint ? (
                  <i
                    data-perte={x.gain < 0}
                    style={{ top: `${haut}%`, height: `${Math.abs(Y(x.gain) - Y(0))}%` }}
                  />
                ) : (
                  <span style={{ top: `${Y(0)}%` }}>×</span>
                )}
                {montre && <b style={{ top: `calc(${haut}% - 2px)` }}>{signe(x.gain)}</b>}
                {x.prevu && (
                  <span style={{ top: `calc(${haut}% - ${montre || !x.atteint ? 20 : 2}px)` }}>Prévu</span>
                )}
                {at.endsWith(':00') && <small>{Number(at.slice(0, 2))} h</small>}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
