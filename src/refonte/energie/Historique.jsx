import { useState } from 'react';
import { ELECTRICITY_PRICE_PER_KWH } from '../../data/energy';
import { useIsPhone } from '../../hooks/useMediaQuery';
import LignesHistorique from '../telephone/LignesHistorique';
import { Icone, Segments } from '../elements';
import { TRACES } from '../traces';
import { cleJour, decimalesDe, euros, graduer, kwhTexte, nombre } from '../format';
import Sources from './Sources';
import { SOURCES, moisVoisin, moyennes, premierMois, prevision, rangs, totalDe } from './calculs';

const PERIODES = [
  { valeur: 'sem', nom: '7 jours' },
  { valeur: 'mois', nom: 'Mois' },
  { valeur: 'an', nom: '12 mois' },
];
const UNITES = [
  { valeur: 'kwh', nom: 'kWh' },
  { valeur: 'eur', nom: '€' },
];

const dateDe = (cle) => new Date(`${cle.length === 7 ? `${cle}-01` : cle}T12:00:00`);
const ecrire = (cle, options) => dateDe(cle).toLocaleDateString('fr-FR', options);
const majuscule = (t) => t[0].toUpperCase() + t.slice(1);
const nomMois = (cle) => majuscule(ecrire(cle, { month: 'long', year: 'numeric' }));

/**
 * Historique des prises : barres, moyennes par jour et tableau.
 * @param {{historique: Object, mois: string, onMois: Function, resteW: number, now: number, onRetour: Function}} props
 */
export default function Historique({ historique, mois, onMois, resteW, now, onRetour }) {
  const telephone = useIsPhone();
  const [periode, setPeriode] = useState('mois');
  const [unite, setUnite] = useState('kwh');
  const [source, setSource] = useState(null);
  const [vu, setVu] = useState(null);

  const auj = cleJour(new Date(now));
  const ceMois = auj.slice(0, 7);
  const enEuros = unite === 'eur';
  const liste = rangs(historique, { periode, mois, resteW, now });
  const moy = moyennes(historique, liste, { periode, resteW, now });
  const total = liste.reduce((t, r) => t + (totalDe(r, source) ?? 0), 0);
  const choisi = liste.find((r) => r.cle === vu);
  const fin =
    periode === 'mois' && mois === ceMois
      ? prevision(liste, source ? moy[source] : moy.total, source, now)
      : null;

  const convertir = (kwh) => (enEuros ? kwh * ELECTRICITY_PRICE_PER_KWH : kwh);
  const g = graduer(0, Math.max(enEuros ? 0.1 : 0.4, ...liste.map((r) => convertir(totalDe(r, source) ?? 0))));
  const cellule = (kwh) => (kwh == null ? '–' : nombre(convertir(kwh), 2));

  const nomRang = (cle) => {
    if (cle.length === 7) return nomMois(cle) + (cle === ceMois ? ', en cours' : '');
    return cle === auj ? 'Aujourd’hui' : majuscule(ecrire(cle, { weekday: 'long', day: 'numeric' }));
  };
  const repere = (cle) => {
    if (periode === 'an') return ecrire(cle, { month: 'short' });
    if (periode === 'sem') return cle === auj ? 'auj.' : ecrire(cle, { weekday: 'short' });
    const j = Number(cle.slice(8));
    return j === 1 || j % 5 === 0 ? j : '';
  };
  const changer = (action) => (valeur) => {
    setVu(null);
    action(valeur);
  };
  let etat = null;
  if (historique.statut === 'panne') etat = 'Les compteurs des prises ne répondent pas.';
  else if (!historique.charge && periode === 'mois') etat = 'Lecture des compteurs…';
  const debut = premierMois(historique, now);
  const nomSource = source && SOURCES.find((s) => s.id === source).nom;
  const contexte =
    periode === 'sem' ? '7 derniers jours' : periode === 'an' ? 'depuis ' + ecrire(liste[0].cle, { month: 'long', year: 'numeric' }) : ecrire(mois, { month: 'long' });

  // Prises dont on n'a pas toute la période : dit clairement plutôt que montré à zéro.
  const tardives = SOURCES.filter((s) => s.prise && (!source || s.id === source)).flatMap((s) => {
    const premier = periode !== 'an' && liste.find((r) => r[s.id] != null)?.cle;
    return premier && premier !== liste[0].cle ? [`${s.nom} depuis le ${ecrire(premier, { day: 'numeric' })}`] : [];
  });

  return (
    <main className="r-historique">
      <header>
        <button type="button" className="r-bouton r-rond" aria-label="Revenir à Énergie" onClick={onRetour}>
          <Icone trace={TRACES.gauche} epaisseur={2.4} />
        </button>
        <h1 className="r-titre">Historique</h1>
        <Segments nom="Période" choix={PERIODES} valeur={periode} onChoix={changer(setPeriode)} />
        {periode === 'mois' && (
          <div className="r-mois">
            <button
              type="button"
              className="r-bouton r-rond"
              aria-label="Mois précédent"
              disabled={mois <= debut}
              onClick={() => changer(onMois)(moisVoisin(mois, -1))}
            >
              ‹
            </button>
            <span>{nomMois(mois)}</span>
            <button
              type="button"
              className="r-bouton r-rond"
              aria-label="Mois suivant"
              disabled={mois >= ceMois}
              onClick={() => changer(onMois)(moisVoisin(mois, 1))}
            >
              ›
            </button>
          </div>
        )}
        <Segments nom="Unité" choix={UNITES} valeur={unite} onChoix={setUnite} />
      </header>

      <div className="r-hist-haut">
        <section>
          <div className="r-hist-titre">
            <h2 className="r-titre">{etat ? '–' : euros(choisi ? totalDe(choisi, source) : total)}</h2>
            <p role="status">
              {etat ??
                `${nomSource ? `${nomSource}, ` : ''}${choisi ? nomRang(choisi.cle) : contexte}, ${kwhTexte(
                  choisi ? totalDe(choisi, source) : total
                )}`}
            </p>
          </div>
          <div className="r-barres" onPointerLeave={(e) => e.pointerType === 'mouse' && setVu(null)}>
            {g.valeurs.map((v) => (
              <div key={v} className="r-grille" style={{ top: `${100 - (v / g.max) * 100}%` }}>
                <span>
                  {nombre(v, decimalesDe(g.pas))}
                  {v === g.valeurs.at(-1) && (enEuros ? ' €' : ' kWh')}
                </span>
              </div>
            ))}
            <div>
              {liste.map((r) => (
                <button
                  key={r.cle}
                  type="button"
                  aria-label={`${nomRang(r.cle)}, ${kwhTexte(totalDe(r, source))}, ${euros(totalDe(r, source))}`}
                  aria-pressed={vu === r.cle}
                  data-pale={vu != null && vu !== r.cle}
                  onPointerEnter={(e) => e.pointerType === 'mouse' && setVu(r.cle)}
                  onClick={(e) => setVu(vu === r.cle && e.detail === 0 ? null : r.cle)}
                >
                  {SOURCES.filter((s) => (!source || s.id === source) && r[s.id] > 0).map((s) => (
                    <i
                      key={s.id}
                      style={{
                        height: `${(convertir(r[s.id]) / g.max) * 100}%`,
                        background: s.couleur,
                      }}
                    />
                  ))}
                  <span>{repere(r.cle)}</span>
                </button>
              ))}
            </div>
          </div>
          <Sources source={source} onSource={setSource} />
        </section>

        <section className="r-moyennes">
          <h2 className="r-titre">Moyenne par jour</h2>
          <p>{tardives.length ? `Mesurés : ${tardives.join(', ')}` : 'Sur les jours complets mesurés'}</p>
          <ul>
            {SOURCES.map((s) => (
              <li key={s.id} data-pale={Boolean(source) && source !== s.id}>
                <i style={{ background: s.couleur }} />
                <span>{s.nom}</span>
                <span>{kwhTexte(moy[s.id])}</span>
                <strong>{euros(moy[s.id])}</strong>
              </li>
            ))}
            <li className="r-total">
              <span>Toute la maison</span>
              <span>{kwhTexte(moy.total)}</span>
              <strong>{euros(moy.total)}</strong>
            </li>
          </ul>
          {fin != null && (
            <p className="r-prevision">
              Prévu à la fin du mois : {kwhTexte(fin)}, {euros(fin)}
            </p>
          )}
        </section>
      </div>

      <div className="r-tableau orion-scroll">
        {telephone ? (
          <LignesHistorique
            titre={periode === 'an' ? 'Mois par mois' : 'Jour par jour'}
            liste={liste}
            vu={vu}
            onVu={setVu}
            nommer={nomRang}
          />
        ) : (
          <table aria-label="Consommation selon les prises">
            <thead>
              <tr>
                <th>{periode === 'an' ? 'Mois' : 'Jour'}</th>
                {SOURCES.map((s) => (
                  <th key={s.id}>
                    <i style={{ background: s.couleur }} />
                    {s.nom}
                  </th>
                ))}
                <th>Total</th>
                <th>Coût</th>
              </tr>
            </thead>
            <tbody>
              {[...liste].reverse().map((r) => (
                <tr key={r.cle} data-vu={vu === r.cle} onClick={() => setVu(vu === r.cle ? null : r.cle)}>
                  <th scope="row">{nomRang(r.cle)}</th>
                  {SOURCES.map((s) => (
                    <td key={s.id}>{cellule(r[s.id])}</td>
                  ))}
                  <td>{kwhTexte(totalDe(r))}</td>
                  <td>{euros(totalDe(r))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p>
          {telephone ? 'Coût calculé' : `Détail en ${enEuros ? 'euros' : 'kWh'},`} à {nombre(ELECTRICITY_PRICE_PER_KWH, 4)} € le kWh. Le
          reste est estimé (serveur, box, frigo, veilles, cave), sans les lumières.
        </p>
      </div>
    </main>
  );
}
